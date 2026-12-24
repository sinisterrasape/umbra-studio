// Lo que habla el PC. Él llama siempre (cada pocos segundos): la nube nunca se conecta al PC.
import { Hono } from 'hono';
import { avisar, avisosDe } from './avisos';
import { archivosDe, borrarArchivo, empezarSubida, espacio, subirParte, terminarSubida } from './almacen';
import { enviar } from './envio';
import { exigirNodo } from './identidad';
import { ahora, Fallo, type Archivo, type Entorno, type Orden, type Solicitud } from './tipos';

export const nodo = new Hono<{ Bindings: Entorno; Variables: { correo: string } }>();
nodo.use('*', async (c, next) => { c.set('correo', await exigirNodo(c.env, c.req.raw)); await next(); });

// La barrera: cada PC solo ve y cambia lo que pidió su propio dueño. Nada de una persona llega al Claude de otra.
const MIAS = 'SELECT id FROM solicitudes WHERE propia = 1 AND correo = ?';
async function subidaMia(env: Entorno, correo: string, id: string) {
  const a = await env.DB.prepare(`SELECT * FROM archivos WHERE id = ? AND estado = 'subiendo' AND solicitud IN (${MIAS})`).bind(id, correo).first<Archivo>();
  if (!a) throw new Fallo(404, 'Esa subida ya no existe');
  return a;
}

interface Estado { solicitud: string; titulo: string; estado: 'en_marcha' | 'terminada' | 'borrada'; detalle: unknown; documento: unknown }
interface Resultado { orden: number; ok: boolean; mensaje: string | null }

nodo.post('/sync', async (c) => {
  const db = c.env.DB, t = ahora(), yo = c.get('correo');
  const b = await c.req.json<{ huella: string; estados: Estado[]; resultados: Resultado[] }>();
  const lote: D1PreparedStatement[] = [db.prepare('INSERT INTO equipos (correo, visto, creado) VALUES (?1, ?2, ?2) ON CONFLICT (correo) DO UPDATE SET visto = ?2').bind(yo, t)];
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
      if (e.estado === 'terminada') lote.push(db.prepare(`UPDATE usuarios SET terminados = terminados + 1 WHERE correo = ?1 AND EXISTS (SELECT 1 FROM solicitudes WHERE id = ?2 AND propia = 1 AND correo = ?1 AND estado NOT IN ('terminada', 'anulada'))`).bind(yo, e.solicitud));
      lote.push(db.prepare("UPDATE solicitudes SET estado = ?, titulo = ?, detalle = ?, documento = ?, actualizado = ? WHERE id = ? AND propia = 1 AND correo = ? AND estado != 'anulada'")
        .bind(e.estado === 'terminada' ? 'terminada' : 'en_marcha', String(e.titulo).slice(0, 200), JSON.stringify(e.detalle), e.documento ? JSON.stringify(e.documento) : null, t, e.solicitud, yo));
    }
  }
  // Se compara con lo que había antes de guardar: cada cambio avisa una sola vez.
  const avisos = await avisosDe(c.env, yo, b.estados ?? []);
  await db.batch(lote);
  if (avisos.length) c.executionCtx.waitUntil(avisar(c.env, yo, avisos));
  // Lo que se pidió antes de que esta persona conectara su PC sale ahora.
  const espera = await db.prepare("SELECT * FROM solicitudes WHERE correo = ? AND estado = 'en_espera' ORDER BY creado LIMIT 10").bind(yo).all<Solicitud>();
  for (const s of espera.results) await enviar(c.env, s).catch((e) => { if (!(e instanceof Fallo)) throw e; });
  // Se entregan también las ya entregadas sin respuesta (el PC pudo apagarse): él sabe cuáles hizo y no las repite.
  const { results } = await db.prepare(`UPDATE ordenes SET estado = 'entregada' WHERE estado IN ('pendiente', 'entregada')
    AND solicitud IN (${MIAS}) RETURNING id, solicitud, tipo, datos`).bind(yo).all<Orden>();
  const huella = await db.prepare('SELECT huella FROM equipos WHERE correo = ?').bind(yo).first('huella');
  return c.json({ ordenes: results.sort((a, z) => a.id - z.id).map((o) => ({ ...o, datos: JSON.parse(o.datos) })), pedirCatalogo: huella !== b.huella, libre: (await espacio(c.env)).libre });
});

nodo.put('/catalogo', async (c) => {
  const b = await c.req.json<{ huella: string; catalogo: unknown }>();
  const texto = JSON.stringify(b.catalogo);
  if (texto.length > 1_500_000) throw new Fallo(413, 'El catálogo es demasiado grande');
  await c.env.DB.prepare('UPDATE equipos SET catalogo = ?, huella = ? WHERE correo = ?').bind(texto, b.huella, c.get('correo')).run();
  return c.json({ ok: true });
});

nodo.post('/archivos', async (c) => c.json(await empezarSubida(c.env, c.get('correo'), await c.req.json())));
nodo.put('/archivos/:id/:parte', async (c) => c.json(await subirParte(c.env, await subidaMia(c.env, c.get('correo'), c.req.param('id')), Number(c.req.param('parte')), c.req.raw)));
nodo.post('/archivos/:id/fin', async (c) => {
  const a = await subidaMia(c.env, c.get('correo'), c.req.param('id'));
  await terminarSubida(c.env, a, (await c.req.json<{ partes: R2UploadedPart[] }>()).partes);
  // Una copia pedida desde el celular tarda en llegar: se avisa al terminar.
  if (Date.parse(a.caduca) - Date.parse(a.creado) <= 864e5 + 1000) {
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
