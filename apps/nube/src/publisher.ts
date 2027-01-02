// Publisher desde el celular. Las mismas rutas que en el PC, pero aquí solo se guarda lo último que contó y se le pasan
// órdenes concretas; las hace él, con el permiso de YouTube que nunca sale de allí. Cada persona, solo lo suyo: tampoco el dueño ve lo de otros.
import { Hono } from 'hono';
import type { Aviso } from './avisos';
import type { Usuario } from './identidad';
import { ahora, encendido, Fallo, type Entorno } from './tipos';

interface Publicacion { id: string; proyecto: string; canal: string; estado: string; mensaje: string | null; titulo: string; modo: string; privacidad: string | null; creado: string; fecha: string | null }
export interface Foto { publicaciones: Publicacion[]; listos: { proyecto: string; formato: string }[]; canales: { id: string; nombre: string; estado: string }[]; listo: boolean }
const JPG = /^\/9j\/[\w+/]+=*$/, FORMATO = /^(largo|short)$/;
const bytes = (b64: string) => Uint8Array.from(atob(b64), (x) => x.charCodeAt(0));
/** Lo que se guarda de cada persona: entradas de cada lista, órdenes ya atendidas y tamaño de una respuesta (la base admite 2 MB por fila). */
const MAX_LISTA = 200, MAX_GUARDADAS = 20, MAX_RESPUESTA = 1_900_000;
const claves = (f: Foto) => [...f.publicaciones.map((x) => x.id), ...f.listos.map((l) => `${l.proyecto}-${l.formato}`)];

// ---- Lo que habla el PC, dentro de /sync
export interface DePc { sinApp?: boolean; estado?: Foto; respuestas?: { id: string; ok: boolean; datos?: unknown; mensaje?: string }[] }
export async function sincronizar(env: Entorno, yo: string, b: DePc | undefined): Promise<{ salida: object; avisos: Aviso[] }> {
  const db = env.DB, lote: D1PreparedStatement[] = [], avisos: Aviso[] = [];
  const antes = await db.prepare('SELECT publisher, mirando FROM equipos WHERE correo = ?').bind(yo).first<{ publisher: string | null; mirando: string | null }>();
  for (const r of (b?.respuestas ?? []).slice(0, 20)) {
    const texto = JSON.stringify(r.ok ? r.datos ?? {} : { mensaje: String(r.mensaje ?? 'No se pudo hacer').slice(0, 1000) }), cabe = texto.length <= MAX_RESPUESTA;
    // La miniatura que se mandó ya está en el PC: aquí no hace falta guardarla.
    lote.push(db.prepare("UPDATE pedidos_pc SET estado = ?, respuesta = ?, datos = CASE WHEN tipo IN ('miniatura', 'umbra') THEN '{}' ELSE datos END WHERE id = ? AND correo = ? AND estado = 'entregado'").bind(r.ok && cabe ? 'hecho' : 'error', cabe ? texto : '{"mensaje":"Es demasiado grande para verlo desde aquí"}', r.id, yo));
  }
  let tiene = !!antes?.publisher;
  const e = b?.estado;
  if (e && Array.isArray(e.publicaciones) && Array.isArray(e.listos) && Array.isArray(e.canales)) {
    e.publicaciones = e.publicaciones.slice(0, MAX_LISTA); e.listos = e.listos.slice(0, MAX_LISTA); e.canales = e.canales.slice(0, MAX_LISTA);
    const texto = JSON.stringify(e);
    if (texto.length > 900_000) throw new Fallo(413, 'La lista de publicaciones es demasiado grande');
    if (antes?.publisher) avisos.push(...avisosDe(JSON.parse(antes.publisher) as Foto, e));
    lote.push(db.prepare('UPDATE equipos SET publisher = ? WHERE correo = ?').bind(texto, yo),
      db.prepare('DELETE FROM fotos WHERE correo = ?1 AND clave NOT IN (SELECT value FROM json_each(?2))').bind(yo, JSON.stringify(claves(e))));
    tiene = true;
  }
  if (lote.length) await db.batch(lote);
  // Solo lo recién pedido: una orden vieja nunca se ejecuta días después, al encender el PC. Si se repite, él sabe cuáles hizo.
  const { results } = await db.prepare("UPDATE pedidos_pc SET estado = 'entregado' WHERE correo = ? AND estado IN ('pendiente', 'entregado') AND creado > ? RETURNING id, tipo, datos, creado")
    .bind(yo, new Date(Date.now() - 120_000).toISOString()).all<{ id: string; tipo: string; datos: string; creado: string }>();
  return { avisos, salida: { ordenes: results.sort((x, z) => x.creado.localeCompare(z.creado)).map(({ id, tipo, datos }) => ({ id, tipo, datos: JSON.parse(datos) })), falta: !tiene, nueva: !antes?.publisher, prisa: !!antes?.mirando && Date.now() - Date.parse(antes.mirando) < 60_000 } };
}
export async function guardarFoto(env: Entorno, yo: string, b: { clave?: unknown; datos?: unknown }) {
  if (typeof b.clave !== 'string' || !b.clave || b.clave.length > 200 || typeof b.datos !== 'string' || b.datos.length > 80_000 || !JPG.test(b.datos)) throw new Fallo(400, 'Imagen no válida');
  const f = await fotoDe(env, yo).catch(() => null);
  if (f && claves(f).includes(b.clave)) await env.DB.prepare('INSERT OR REPLACE INTO fotos (correo, clave, datos) VALUES (?, ?, ?)').bind(yo, b.clave, b.datos).run();
}

/** Qué merece un aviso: programado, publicado, con problemas o canal sin permiso. Cada cambio, una vez. */
export function avisosDe(antes: Foto, ahora_: Foto): Aviso[] {
  const r: Aviso[] = [], ruta = '#/publisher', nombre = (id: string) => ahora_.canales.find((c) => c.id === id)?.nombre ?? 'YouTube';
  for (const c of ahora_.canales) if (c.estado === 'caducado' && antes.canales.find((x) => x.id === c.id)?.estado === 'conectado') r.push({ ruta: '#/publisher/canales', marca: c.id, titulo: `Vuelve a conectar «${c.nombre}»`, texto: 'YouTube ya no acepta el permiso de este canal. Conéctalo otra vez en tu ordenador.' });
  const quedan = ahora_.publicaciones.some((x) => ['cola', 'subiendo', 'procesando'].includes(x.estado));
  for (const p of ahora_.publicaciones) {
    const a = antes.publicaciones.find((x) => x.id === p.id), marca = p.id;
    if (!a && Date.now() - Date.parse(p.creado) > 864e5) continue; // vuelve a la lista, pero no es nueva
    if (p.privacidad === 'public') { if (a && a.privacidad !== 'public') r.push({ ruta, marca, titulo: p.titulo, texto: `Ya está publicado en «${nombre(p.canal)}».` }); continue; }
    if (p.estado === a?.estado) continue;
    if (p.estado === 'error') r.push({ ruta, marca, titulo: p.titulo, texto: p.mensaje ?? 'No se pudo subir a YouTube. Ábrelo para verlo.' });
    else if (p.estado === 'lista') r.push({ ruta, marca, titulo: p.titulo, texto: `${p.modo === 'fecha' && p.fecha ? `Programado en «${nombre(p.canal)}»: ${p.fecha}.` : `Ya está en «${nombre(p.canal)}», en ${p.modo === 'oculto' ? 'oculto' : 'privado'}.`}${quedan ? '' : ' Ya puedes apagar el ordenador.'}` });
  }
  return r;
}

// ---- Lo que pide el celular
/** Su dueño tiene abierta la web: el PC se queda a la escucha. Se apunta como mucho cada 20 segundos. */
export const mirar = (db: D1Database, correo: string) => db.prepare('UPDATE equipos SET mirando = ?1 WHERE correo = ?2 AND (mirando IS NULL OR mirando < ?3)').bind(ahora(), correo, new Date(Date.now() - 20_000).toISOString()).run();
async function fotoDe(env: Entorno, correo: string) {
  const e = await env.DB.prepare('SELECT publisher FROM equipos WHERE correo = ?').bind(correo).first<{ publisher: string | null }>();
  if (!e) throw new Fallo(409, 'Conecta primero tu ordenador, en «Mi PC»');
  if (!e.publisher) throw new Fallo(409, 'Tu ordenador todavía no ha contado nada de Publisher. Abre Umbra allí y, si sigue igual, actualízala.');
  return JSON.parse(e.publisher) as Foto;
}
/** Deja una orden y espera a que el PC conteste (pregunta él, cada pocos segundos). */
export async function pedir<T = { ok: true }>(env: Entorno, correo: string, tipo: string, datos: object): Promise<T> {
  const db = env.DB, id = crypto.randomUUID();
  if (!encendido(await db.prepare('SELECT visto FROM equipos WHERE correo = ?').bind(correo).first<string>('visto'))) throw new Fallo(409, 'Tu ordenador está apagado o tiene Umbra cerrada. Enciéndelo para hacer esto.');
  const reciente = new Date(Date.now() - 120_000).toISOString();
  await db.prepare(`DELETE FROM pedidos_pc WHERE correo = ?1 AND (estado IN ('hecho', 'error', 'anulado') OR creado <= ?2)
    AND id NOT IN (SELECT id FROM pedidos_pc WHERE correo = ?1 ORDER BY creado DESC LIMIT ?3)`).bind(correo, reciente, MAX_GUARDADAS).run();
  const r = await db.prepare(`INSERT INTO pedidos_pc (id, correo, tipo, datos, creado) SELECT ?1, ?2, ?3, ?4, ?5
    WHERE (SELECT COUNT(*) FROM pedidos_pc WHERE correo = ?2 AND estado IN ('pendiente', 'entregado') AND creado > ?6) < ?7`).bind(id, correo, tipo, JSON.stringify(datos), ahora(), reciente, tipo === 'umbra' ? 60 : 20).run();
  if (!r.meta.changes) throw new Fallo(409, 'Tu ordenador tiene varias órdenes en camino. Espera un momento');
  // El plan gratuito permite 50 consultas por petición.
  for (let i = 0; i < 34; i++) {
    await new Promise((ok) => setTimeout(ok, i < 12 ? 500 : 1600));
    const x = await db.prepare("SELECT estado, respuesta FROM pedidos_pc WHERE id = ? AND estado IN ('hecho', 'error')").bind(id).first<{ estado: string; respuesta: string }>();
    // Lo que se consulta en las demás pantallas no se guarda aquí.
    if (x && tipo === 'umbra') await db.prepare('DELETE FROM pedidos_pc WHERE id = ?').bind(id).run();
    if (x?.estado === 'hecho') return JSON.parse(x.respuesta) as T;
    if (x) throw new Fallo(400, (JSON.parse(x.respuesta) as { mensaje: string }).mensaje);
  }
  const anulado = await db.prepare("UPDATE pedidos_pc SET estado = 'anulado' WHERE id = ? AND estado = 'pendiente'").bind(id).run();
  throw new Fallo(409, anulado.meta.changes ? 'Tu ordenador no ha respondido. No se ha hecho nada: inténtalo otra vez.' : 'Tu ordenador está tardando. Mira la lista en un momento antes de repetirlo.');
}
/** La última preparación de ese vídeo: de ahí salen sus miniaturas. */
const preparado = (env: Entorno, correo: string, proyecto: string, formato: string) => env.DB.prepare(`SELECT id, json_extract(respuesta, '$.fotos') AS fotos FROM pedidos_pc
  WHERE correo = ? AND tipo = 'material' AND estado = 'hecho' AND json_extract(datos, '$.proyecto') = ? AND json_extract(datos, '$.formato') = ? ORDER BY creado DESC LIMIT 1`).bind(correo, proyecto, formato).first<{ id: string; fotos: string }>();
const imagen = (b64: string, cache: string) => new Response(bytes(b64), { headers: { 'content-type': 'image/jpeg', 'cache-control': `private, max-age=${cache}`, 'x-content-type-options': 'nosniff' } });

export const publisher = new Hono<{ Bindings: Entorno; Variables: { usuario: Usuario } }>();
const yo = (c: { get: (k: 'usuario') => Usuario }) => c.get('usuario').correo;
async function cuerpo(c: { req: { text: () => Promise<string> } }) {
  const t = await c.req.text();
  if (t.length > 60_000) throw new Fallo(413, 'La petición es demasiado grande');
  const d = JSON.parse(t) as Record<string, unknown> | null;
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Fallo(400, 'Petición no válida');
  return d;
}

publisher.get('/publicaciones', async (c) => {
  const db = c.env.DB, correo = yo(c), f = await fotoDe(c.env, correo);
  const [e, hay] = await Promise.all([
    db.prepare('SELECT visto FROM equipos WHERE correo = ?').bind(correo).first<{ visto: string | null }>(),
    db.prepare('SELECT clave FROM fotos WHERE correo = ?').bind(correo).all<{ clave: string }>(),
  ]);
  // Mientras se mira, el PC pregunta más a menudo.
  c.executionCtx.waitUntil(mirar(db, correo));
  const con = new Set(hay.results.map((x) => x.clave));
  return c.json({ pc: encendido(e?.visto), publicaciones: f.publicaciones.map((p) => ({ ...p, miniatura: con.has(p.id) })), listos: f.listos.map((l) => ({ ...l, foto: con.has(`${l.proyecto}-${l.formato}`) })) });
});
publisher.get('/canales', async (c) => { const { listo, canales } = await fotoDe(c.env, yo(c)); return c.json({ listo, canales }); });
const deLista = async (env: Entorno, correo: string, clave: string) => {
  const d = await env.DB.prepare('SELECT datos FROM fotos WHERE correo = ? AND clave = ?').bind(correo, clave).first<string>('datos');
  if (!d) throw new Fallo(404, 'No existe');
  return imagen(d, '86400');
};
publisher.get('/publicaciones/:id/miniatura', (c) => deLista(c.env, yo(c), c.req.param('id')));
publisher.get('/listos/:proyecto/:formato/miniatura', (c) => deLista(c.env, yo(c), `${c.req.param('proyecto')}-${c.req.param('formato')}`));

publisher.get('/material/:proyecto/:formato', async (c) => {
  const { proyecto, formato } = c.req.param();
  if (!FORMATO.test(formato)) throw new Fallo(404, 'No existe ese vídeo');
  const { fotos, ...m } = await pedir<{ fotos: unknown }>(c.env, yo(c), 'material', { proyecto, formato });
  return c.json(m);
});
publisher.get('/material/:proyecto/:formato/miniatura/:cual', async (c) => {
  const { proyecto, formato, cual } = c.req.param(), p = await preparado(c.env, yo(c), proyecto, formato);
  const fotos = JSON.parse(p?.fotos ?? '{}') as Record<string, string>;
  if (!Object.hasOwn(fotos, cual)) throw new Fallo(404, 'No existe');
  return imagen(fotos[cual], '600');
});
publisher.put('/material/:proyecto/:formato/miniatura', async (c) => {
  const { proyecto, formato } = c.req.param(), b = new Uint8Array(await c.req.arrayBuffer());
  if (!FORMATO.test(formato) || b.length > 600_000 || b[0] !== 0xff || b[1] !== 0xd8) throw new Fallo(400, 'Usa una imagen más pequeña, en JPG');
  let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  const jpg = btoa(s), r = await pedir(c.env, yo(c), 'miniatura', { proyecto, formato, jpg }), p = await preparado(c.env, yo(c), proyecto, formato);
  if (p) await c.env.DB.prepare("UPDATE pedidos_pc SET respuesta = json_set(respuesta, '$.fotos.propia', ?) WHERE id = ?").bind(jpg, p.id).run();
  return c.json(r);
});
publisher.post('/publicaciones', async (c) => c.json(await pedir(c.env, yo(c), 'publicar', await cuerpo(c))));
publisher.put('/canales/:id/horario', async (c) => c.json(await pedir(c.env, yo(c), 'horario', { horario: (await cuerpo(c)).horario, id: c.req.param('id') })));
publisher.put('/publicaciones/:id/fecha', async (c) => c.json(await pedir(c.env, yo(c), 'fecha', { ...await cuerpo(c), id: c.req.param('id') })));
publisher.put('/publicaciones/:id/audios/:idioma', async (c) => c.json(await pedir(c.env, yo(c), 'audio', { id: c.req.param('id'), idioma: c.req.param('idioma'), hecho: (await cuerpo(c)).hecho === true })));
publisher.post('/publicaciones/:id/reintentar', async (c) => c.json(await pedir(c.env, yo(c), 'reintentar', { id: c.req.param('id') })));
publisher.delete('/publicaciones/:id', async (c) => c.json(await pedir(c.env, yo(c), 'quitar', { id: c.req.param('id') })));

/** Al desconectar un PC o eliminar una cuenta. */
export const olvidar = (db: D1Database, correo: string) => ['pedidos_pc', 'fotos'].map((t) => db.prepare(`DELETE FROM ${t} WHERE correo = ?`).bind(correo));
/** Cada hora. Los datos de YouTube no pueden pasar de 30 días sin ponerse al día: si el PC lleva tanto apagado, se borran (los manda otra vez al volver). */
export const limpiarPublisher = (db: D1Database) => db.batch([
  db.prepare('DELETE FROM pedidos_pc WHERE creado < ?').bind(new Date(Date.now() - 864e5).toISOString()),
  db.prepare('UPDATE equipos SET publisher = NULL WHERE publisher IS NOT NULL AND (visto IS NULL OR visto < ?)').bind(new Date(Date.now() - 28 * 864e5).toISOString()),
  db.prepare('DELETE FROM fotos WHERE correo NOT IN (SELECT correo FROM equipos WHERE publisher IS NOT NULL)'),
]);
