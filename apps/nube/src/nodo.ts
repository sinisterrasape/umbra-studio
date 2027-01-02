// Lo que habla el PC. Él llama siempre (cada pocos segundos): la nube nunca se conecta al PC.
import { Hono } from 'hono';
import { avisar, avisosDe } from './avisos';
import { archivosDe, borrarArchivo, borrarSolicitud, delEditor, empezarSubida, espacio, subirParte, terminarSubida } from './almacen';
import { enviar } from './envio';
import { exigirNodo, huellaClave } from './identidad';
import { firmarPermiso, limpiarCuentas } from './permiso';
import { guardarFoto, sincronizar, type DePc } from './publisher';
import { ahora, encendido, Fallo, type Archivo, type Entorno, type Orden, type Solicitud } from './tipos';
import { listaDe } from './usuarios';
import ultima from '../../../version.json';
import { servirPaquete } from './paquete';
import { alDia, atendida, limpiarVersion } from './version';

export const nodo = new Hono<{ Bindings: Entorno; Variables: { correo: string } }>();
nodo.use('*', async (c, next) => { c.set('correo', await exigirNodo(c.env, c.req.raw)); await next(); });

// La barrera: cada PC solo ve y cambia lo que pidió su propio dueño. Nada de una persona llega a la IA de otra.
const MIAS = 'SELECT id FROM solicitudes WHERE propia = 1 AND correo = ?';
const esDueno = (env: Entorno, correo: string) => correo === env.ADMIN_CORREO?.trim().toLowerCase();
async function subidaMia(env: Entorno, correo: string, id: string) {
  const a = await env.DB.prepare(`SELECT * FROM archivos WHERE id = ? AND estado = 'subiendo' AND solicitud IN (${MIAS})`).bind(id, correo).first<Archivo>();
  if (!a) throw new Fallo(404, 'Esa subida ya no existe');
  return a;
}

interface Estado { solicitud: string; titulo: string; estado: 'en_marcha' | 'terminada' | 'borrada'; detalle: unknown; documento: unknown }
const texto = (x: unknown, n: number) => String(x ?? '').slice(0, n);
const lista = (x: unknown) => (Array.isArray(x) ? x.slice(0, 200).filter((y) => y && typeof y === 'object') : []) as Record<string, unknown>[];
/** Lo que cuenta un PC se vuelve a escribir campo a campo: uno roto o modificado no puede estropear la lista del dueño ni llenar la base. */
function detalleLimpio(x: unknown): string | null {
  if (!x || typeof x !== 'object') return null;
  const d = x as Record<string, unknown>;
  const t = JSON.stringify({
    fase: texto(d.fase, 60), estado: texto(d.estado, 40), mensaje: typeof d.mensaje === 'string' ? d.mensaje.slice(0, 4000) : null, trabajando: d.trabajando === true, videos: d.videos === true,
    enPc: lista(d.enPc).map((a) => ({ ruta: texto(a.ruta, 300), tam: Number(a.tam) || 0, pedido: a.pedido === true })),
    fases: lista(d.fases).slice(0, 30).map((f) => ({ nombre: texto(f.nombre, 60), titulo: texto(f.titulo, 120), estado: texto(f.estado, 40) })),
  });
  return t.length <= 60_000 ? t : null;
}
function documentoLimpio(x: unknown): string | null {
  if (!x || typeof x !== 'object') return null;
  const d = x as Record<string, unknown>;
  return JSON.stringify({ fase: texto(d.fase, 60), titulo: texto(d.titulo, 120), texto: texto(d.texto, 200_000) });
}
interface Resultado { orden: number; ok: boolean; mensaje: string | null }

/**
 * La web es una extensión del PC: un vídeo que ya no está en él tampoco se enseña aquí. «enlazadas» son todos los que el PC
 * sigue; las versiones anteriores a la 1.14 no lo mandan. Lo recién abierto o pedido tiene dos minutos para llegar al PC.
 */
async function quitarBorrados(env: Entorno, yo: string, enlazadas: unknown, borradas: string[]) {
  if (!Array.isArray(enlazadas) || enlazadas.length > 5000) return;
  const { results } = await env.DB.prepare(`SELECT id FROM solicitudes WHERE correo = ?1 AND propia = 1 AND (id IN (SELECT value FROM json_each(?3))
    OR (estado = 'anulada' AND aviso = 'El proyecto se borró en el PC')
    OR (estado IN ('en_marcha', 'terminada') AND creado < ?4 AND actualizado < ?4 AND id NOT IN (SELECT value FROM json_each(?2)))) LIMIT 10`)
    .bind(yo, JSON.stringify(enlazadas), JSON.stringify(borradas), new Date(Date.now() - 120_000).toISOString()).all<{ id: string }>();
  for (const { id } of results) await borrarSolicitud(env, id);
}

nodo.post('/sync', async (c) => {
  const db = c.env.DB, t = ahora(), yo = c.get('correo');
  const b = await c.req.json<{ huella: string; estados: Estado[]; resultados: Resultado[]; version?: unknown; cuentas?: unknown; enlazadas?: unknown; proyectos?: unknown; publisher?: DePc }>();
  const version = limpiarVersion(b.version);
  // Se mira antes de guardar: tras un fallo, la orden de reintentar se entrega y se da por recibida en la misma vuelta.
  const pedida = await db.prepare('SELECT actualizar FROM equipos WHERE correo = ?').bind(yo).first('actualizar');
  const lote: D1PreparedStatement[] = [db.prepare(`INSERT INTO equipos (correo, visto, creado, version, cuentas) VALUES (?1, ?2, ?2, ?3, ?5)
    ON CONFLICT (correo) DO UPDATE SET visto = ?2, version = ?3, cuentas = COALESCE(?5, cuentas), actualizar = CASE WHEN ?4 THEN NULL ELSE actualizar END`).bind(yo, t, version && JSON.stringify(version), atendida(version) ? 1 : 0, limpiarCuentas(b.cuentas))];
  for (const r of (b.resultados ?? []).slice(0, 50)) {
    lote.push(
      db.prepare(`UPDATE ordenes SET estado = ?, mensaje = ? WHERE id = ? AND estado = 'entregada' AND solicitud IN (${MIAS})`).bind(r.ok ? 'hecha' : 'error', r.mensaje?.slice(0, 2000) ?? null, r.orden, yo),
      db.prepare('UPDATE solicitudes SET aviso = ?, actualizado = ? WHERE id = (SELECT solicitud FROM ordenes WHERE id = ?) AND correo = ?').bind(r.ok ? null : r.mensaje?.slice(0, 2000) ?? 'No se pudo hacer', t, r.orden, yo),
      db.prepare("UPDATE solicitudes SET estado = ? WHERE estado = 'enviada' AND id = (SELECT solicitud FROM ordenes WHERE id = ? AND tipo = 'crear') AND correo = ?").bind(r.ok ? 'en_marcha' : 'error', r.orden, yo),
    );
  }
  for (const e of (b.estados ?? []).slice(0, 50)) {
    if (e.estado === 'borrada') {
      lote.push(db.prepare("UPDATE solicitudes SET estado = 'anulada', aviso = 'El proyecto se borró en el PC', actualizado = ? WHERE id = ? AND propia = 1 AND correo = ?").bind(t, e.solicitud, yo));
    } else {
      if (e.estado === 'terminada') lote.push(db.prepare(`UPDATE usuarios SET terminados = terminados + 1 WHERE correo = ?1 AND EXISTS (SELECT 1 FROM solicitudes WHERE id = ?2 AND propia = 1 AND privada = 0 AND correo = ?1 AND estado NOT IN ('terminada', 'anulada'))`).bind(yo, e.solicitud));
      lote.push(db.prepare("UPDATE solicitudes SET estado = ?, titulo = ?, detalle = ?, documento = ?, actualizado = ? WHERE id = ? AND propia = 1 AND correo = ? AND estado != 'anulada'")
        .bind(e.estado === 'terminada' ? 'terminada' : 'en_marcha', String(e.titulo).slice(0, 200), detalleLimpio(e.detalle), documentoLimpio(e.documento), t, e.solicitud, yo));
    }
  }
  if (Array.isArray(b.proyectos)) {
    const t100 = JSON.stringify(b.proyectos.slice(0, 100));
    if (t100.length < 200_000) lote.push(db.prepare('UPDATE equipos SET proyectos = ? WHERE correo = ?').bind(t100, yo));
  }
  // Se compara con lo que había antes de guardar: cada cambio avisa una sola vez.
  const avisos = await avisosDe(c.env, yo, b.estados ?? []);
  await db.batch(lote);
  await quitarBorrados(c.env, yo, b.enlazadas, (b.estados ?? []).filter((e) => e.estado === 'borrada').map((e) => String(e.solicitud)));
  // Las versiones anteriores de Umbra no hablan de Publisher.
  const pub = b.publisher ? await sincronizar(c.env, yo, b.publisher) : null;
  if (pub) avisos.push(...pub.avisos);
  if (avisos.length) c.executionCtx.waitUntil(avisar(c.env, yo, avisos));
  // Lo que se pidió antes de que esta persona conectara su PC sale ahora.
  const espera = await db.prepare("SELECT * FROM solicitudes WHERE correo = ? AND estado = 'en_espera' ORDER BY creado LIMIT 10").bind(yo).all<Solicitud>();
  for (const s of espera.results) await enviar(c.env, s).catch((e) => { if (!(e instanceof Fallo)) throw e; });
  // Se entregan también las ya entregadas sin respuesta (el PC pudo apagarse): él sabe cuáles hizo y no las repite.
  const { results } = await db.prepare(`UPDATE ordenes SET estado = 'entregada' WHERE estado IN ('pendiente', 'entregada')
    AND solicitud IN (${MIAS}) RETURNING id, solicitud, tipo, datos`).bind(yo).all<Orden>();
  const mio = await db.prepare('SELECT huella, proyectos IS NULL AS faltan FROM equipos WHERE correo = ?').bind(yo).first<{ huella: string | null; faltan: number }>();
  // Solo el PC del dueño sabe que lo es y cuánta gente espera respuesta.
  const esperan = esDueno(c.env, yo) ? Number(await db.prepare("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'pendiente'").first('n')) : undefined;
  // Solo a un PC con la cuenta activa, y solo si dice que le falta. Al navegador y al celular no llega nunca.
  const youtubeApp = b.publisher?.sinApp === true ? c.env.YOUTUBE_APP : undefined;
  const permiso = await firmarPermiso(c.env, yo, await huellaClave(c.req.header('authorization')!.replace(/^Bearer /, '')));
  return c.json({ permiso, esperan, youtubeApp, publisher: pub?.salida, ordenes: results.sort((a, z) => a.id - z.id).map((o) => ({ ...o, datos: JSON.parse(o.datos) })), pedirCatalogo: mio?.huella !== b.huella, faltanProyectos: !!mio?.faltan, actualizar: !!pedida && !!version && !alDia(version), libre: (await espacio(c.env)).libre });
});

/** El PC se queda a la escucha mientras su dueño tiene abierta la web: contesta en cuanto hay algo para él, o al acabar el tiempo. */
nodo.post('/espera', async (c) => {
  const yo = c.get('correo'), hasta = Math.min(20, Math.max(1, Number((await c.req.json<{ segundos?: number }>()).segundos) || 1));
  const mira = c.env.DB.prepare(`SELECT 1 FROM pedidos_pc WHERE correo = ?1 AND estado = 'pendiente' UNION ALL SELECT 1 FROM ordenes WHERE estado = 'pendiente' AND solicitud IN (SELECT id FROM solicitudes WHERE propia = 1 AND correo = ?1)
    UNION ALL SELECT 1 FROM usuarios WHERE correo = ?1 AND estado != 'activo' LIMIT 1`).bind(yo); // si lo bloquean mientras escucha, lo sabe ya
  // Dos veces por segundo: 40 consultas como mucho (el plan gratuito permite 50).
  for (let i = 0; i < hasta * 2; i++) {
    if (await mira.first()) return c.json({ hay: true });
    await new Promise((ok) => setTimeout(ok, 500));
  }
  return c.json({ hay: false });
});

/** Las versiones nuevas: «exigirNodo» ya ha comprobado que la cuenta sigue activa. */
nodo.get('/umbra/version', (c) => c.json(ultima));
nodo.get('/umbra/paquete', (c) => servirPaquete(c, 'tgz', 'umbra.tgz'));

nodo.put('/catalogo', async (c) => {
  const b = await c.req.json<{ huella: string; catalogo: unknown }>();
  const texto = JSON.stringify(b.catalogo);
  if (texto.length > 1_500_000) throw new Fallo(413, 'El catálogo es demasiado grande');
  await c.env.DB.prepare('UPDATE equipos SET catalogo = ?, huella = ? WHERE correo = ?').bind(texto, b.huella, c.get('correo')).run();
  return c.json({ ok: true });
});

nodo.put('/publisher/fotos', async (c) => { await guardarFoto(c.env, c.get('correo'), await c.req.json()); return c.json({ ok: true }); });

/**
 * El dueño ve a las personas en el Umbra de su PC y contesta las solicitudes. Ese PC no pide código, así que quitar el
 * acceso, eliminar cuentas o desconectar ordenadores solo se puede en la web, con su sesión.
 */
nodo.use('/personas/*', async (c, next) => { if (!esDueno(c.env, c.get('correo'))) throw new Fallo(404, 'No existe'); await next(); });
nodo.get('/personas', async (c) => c.json((await listaDe(c.env, c.get('correo'))).map((p) => ({ ...p, encendido: encendido(p.pc) }))));
nodo.put('/personas/:correo', async (c) => {
  const { estado } = await c.req.json<{ estado?: string }>();
  if (estado !== 'activo' && estado !== 'bloqueado') throw new Fallo(400, 'Estado no válido');
  const r = await c.env.DB.prepare("UPDATE usuarios SET estado = ?, decidido = ? WHERE correo = ? AND estado = 'pendiente'").bind(estado, ahora(), c.req.param('correo').toLowerCase()).run();
  if (!r.meta.changes) throw new Fallo(409, 'Esa solicitud ya estaba contestada');
  return c.json({ ok: true });
});

nodo.post('/archivos', async (c) => c.json(await empezarSubida(c.env, c.get('correo'), await c.req.json())));
nodo.put('/archivos/:id/:parte', async (c) => c.json(await subirParte(c.env, await subidaMia(c.env, c.get('correo'), c.req.param('id')), Number(c.req.param('parte')), c.req.raw)));
nodo.post('/archivos/:id/fin', async (c) => {
  const a = await subidaMia(c.env, c.get('correo'), c.req.param('id'));
  await terminarSubida(c.env, a, (await c.req.json<{ partes: R2UploadedPart[] }>()).partes);
  // Una copia pedida desde el celular tarda en llegar: se avisa al terminar.
  if (!delEditor(a.ruta) && Date.parse(a.caduca) - Date.parse(a.creado) <= 864e5 + 1000) {
    const titulo = await c.env.DB.prepare('SELECT titulo FROM solicitudes WHERE id = ?').bind(a.solicitud).first<string>('titulo');
    c.executionCtx.waitUntil(avisar(c.env, c.get('correo'), [{ id: a.solicitud, titulo: titulo ?? 'Umbra Studio', texto: `Ya puedes ver y descargar ${a.nombre}` }]));
  }
  return c.json({ ok: true });
});
nodo.delete('/archivos/:id', async (c) => { await borrarArchivo(c.env, await subidaMia(c.env, c.get('correo'), c.req.param('id'))); return c.json({ ok: true }); });
/** Al rehacer una fase, fuera las versiones que ya no valen. */
nodo.delete('/solicitudes/:id/archivos', async (c) => {
  const mia = await c.env.DB.prepare(`${MIAS} AND id = ?`).bind(c.get('correo'), c.req.param('id')).first();
  if (mia) for (const a of await archivosDe(c.env, c.req.param('id'))) await borrarArchivo(c.env, a);
  return c.json({ ok: true });
});
