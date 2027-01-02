// Las pantallas del PC en la web y el celular. Estilos, grupos, idiomas y voces salen del catálogo que mandó el PC (se ven con él
// apagado); lo demás se le pregunta a él, que tiene la lista cerrada de lo que se puede hacer desde fuera. Cada persona, solo con su PC.
import { Hono } from 'hono';
import { borrarSolicitud } from './almacen';
import type { Usuario } from './identidad';
import { mirar, pedir } from './publisher';
import { ahora, Fallo, type Entorno } from './tipos';

type Ctx = { Bindings: Entorno; Variables: { usuario: Usuario } };
export const pantallas = new Hono<Ctx>();

/** Los estilos del PC de quien pregunta; si aún no tiene, los del dueño. */
const FILA = 'FROM equipos WHERE catalogo IS NOT NULL AND correo IN (?1, ?2) ORDER BY correo = ?1 DESC LIMIT 1';
const dueno = (env: Entorno) => env.ADMIN_CORREO!.trim().toLowerCase();
export const catalogoDe = (env: Entorno, u: Usuario) => env.DB.prepare(`SELECT CASE WHEN correo = ?1 THEN catalogo ELSE json_remove(catalogo, '$.pc.clones') END AS catalogo ${FILA}`).bind(u.correo, dueno(env)).first<string>('catalogo');

interface Viejo {
  estilos: { id: string; nombre: string; descripcion: string; grupo?: string; entrada: string; formatos: string[]; narrador: boolean; campos: unknown[] }[];
  grupos: { id: string; nombre: string }[]; idiomas: { codigo: string; nombre: string; voces: { id: string; nombre: string; acento: string }[] }[];
}
/** Un PC sin actualizar manda menos cosas: se completa para que las pantallas funcionen igual. */
function deViejo(v: Viejo, parte: string): unknown {
  if (parte === 'estilos') return v.estilos.map(({ formatos, campos, ...e }) => ({ ...e, errores: [], entrega: { formatos }, opciones: campos, fases: [] }));
  if (parte === 'grupos') return v.grupos.map((g) => ({ ...g, descripcion: '', categoria: true }));
  if (parte === 'idiomas') return { idiomas: v.idiomas.map((i) => ({ ...i, voces: i.voces.map((x) => ({ genero: '', ...x })) })), porDefecto: { idioma: 'es', voz: v.idiomas.find((i) => i.codigo === 'es')?.voces[0]?.id ?? '', horizontal: true, vertical: false, extras: {} } };
  return v.idiomas.flatMap((i) => i.voces.map((x) => ({ genero: '', ...x, idiomas: [i.codigo], tono: '', ritmo: '', entonacion: '', rasgos: [], hz: 0 })));
}
/** La base de datos corta el trozo: el catálogo entero no pasa por aquí. */
async function trozo(env: Entorno, u: Usuario, parte: 'estilos' | 'grupos' | 'idiomas' | 'voces') {
  const r = await env.DB.prepare(`SELECT correo, json_extract(catalogo, '$.pc.${parte}') AS t, CASE WHEN correo = ?1 THEN json_extract(catalogo, '$.pc.clones') END AS clones ${FILA}`)
    .bind(u.correo, dueno(env)).first<{ t: string | null; clones: string | null }>();
  if (r?.t) return { texto: r.t, clones: r.clones ?? '[]' };
  const v = JSON.parse((await catalogoDe(env, u)) ?? '{"estilos":[],"grupos":[],"idiomas":[]}') as Viejo;
  return { texto: JSON.stringify(deViejo(v, parte)), clones: '[]' };
}
const json = (texto: string) => new Response(texto, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-cache' } });
for (const parte of ['estilos', 'grupos', 'idiomas'] as const) pantallas.get(`/${parte}`, async (c) => json((await trozo(c.env, c.get('usuario'), parte)).texto));
pantallas.get('/voces', async (c) => {
  // Las voces clonadas de una persona no se le enseñan a nadie más.
  const { texto, clones } = await trozo(c.env, c.get('usuario'), 'voces');
  return json(`{"voces":${texto},"clones":${clones},"clonacion":{"instalada":false,"comando":""}}`);
});

/**
 * El vídeo, el sonido y las imágenes del editor. Si esa versión ya está en el almacén se da su dirección; si no, se le pide al PC
 * y se contesta «subiendo» hasta que llega.
 */
pantallas.post('/proyectos/:id/edicion/medio', async (c) => {
  const u = c.get('usuario'), id = c.req.param('id'), { ruta, v } = await c.req.json<{ ruta?: unknown; v?: unknown }>();
  if (typeof ruta !== 'string' || ruta.length > 200 || !Number.isSafeInteger(v)) throw new Fallo(400, 'Archivo no válido');
  const busca = c.env.DB.prepare("SELECT id FROM archivos WHERE ruta = ?1 AND estado = 'listo' AND solicitud IN (SELECT id FROM solicitudes WHERE correo = ?2 AND propia = 1)").bind(`editor/${id}/${v as number}/${ruta}`, u.correo);
  let a = await busca.first<string>('id');
  if (!a) {
    const r = await pedir<{ estado: number; texto?: string }>(c.env, u.correo, 'umbra', { metodo: 'POST', ruta: `/api/proyectos/${encodeURIComponent(id)}/edicion/medio`, cuerpo: { ruta, v } });
    if (r.estado !== 200) throw new Fallo(400, 'Tu ordenador no pudo mandar el vídeo');
    a = await busca.first<string>('id');
  }
  return c.json(a ? { url: `/api/archivos/${a}` } : { subiendo: true });
});

/** Por aquí viajan archivos a trozos. */
const GRANDE = /^\/api\/(proyectos\/[^/]+\/edicion(\/|$)|clones\/trozo$|subir$)/;
/** La página que pinta los subtítulos llega del PC, pero solo puede usar el código y las fuentes de esta web. */
const cabecerasCapa = (origen: string) => ({ 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store',
  'content-security-policy': `default-src 'none'; script-src ${origen}/capa/; style-src 'unsafe-inline'; font-src ${origen}/capa/; img-src 'self' blob: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'` });
const TIPOS = /^(application\/json|text\/markdown|text\/plain|audio\/(mpeg|wav)|image\/(svg\+xml|png|jpeg|webp))$/;
/** Una imagen puede llevar código (las dibuja la IA): se enseña sin ejecutar nada. */
const SIN_CODIGO = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";
pantallas.on(['GET', 'POST', 'PUT', 'DELETE'], ['/tendencias', '/tendencias/*', '/motores', '/voces/:id/muestra', '/clones', '/clones/*', '/tareas/:id', '/subir', '/bajar', '/casting', '/casting/*', '/productos', '/productos/*', '/dora/*', '/oficina', '/oficina/*', '/proyectos/:id', '/proyectos/:id/:que', '/proyectos/:id/edicion/*'], async (c) => {
  const u = c.get('usuario'), url = new URL(c.req.url), metodo = c.req.method;
  const texto = metodo === 'POST' || metodo === 'PUT' ? await c.req.text() : '';
  if (texto.length > (GRANDE.test(url.pathname) ? 1_200_000 : 60_000)) throw new Fallo(413, 'La petición es demasiado grande');
  c.executionCtx.waitUntil(mirar(c.env.DB, u.correo));
  const r = await pedir<{ estado: number; tipo: string; texto?: string; b64?: string }>(c.env, u.correo, 'umbra', { metodo, ruta: url.pathname + url.search, cuerpo: texto ? JSON.parse(texto) : undefined });
  // Borrado en el PC: fuera también de aquí, sin esperar a que lo cuente.
  if (metodo === 'DELETE' && r.estado === 200 && c.req.param('id') && /^\/api\/proyectos\/[^/]+$/.test(url.pathname)) await olvidarProyecto(c.env, u.correo, c.req.param('id')!);
  if (r.tipo === 'text/html' && r.estado === 200 && /\/edicion\/capa\/(horizontal|vertical)$/.test(url.pathname)) return new Response(r.texto ?? '', { headers: cabecerasCapa(url.origin) });
  if (!TIPOS.test(r.tipo)) throw new Fallo(409, 'Eso solo se puede ver en tu ordenador');
  const cuerpo = r.b64 === undefined ? r.texto ?? '' : Uint8Array.from(atob(r.b64), (x) => x.charCodeAt(0));
  return new Response(cuerpo, { status: r.estado >= 200 && r.estado < 600 ? r.estado : 502, headers: {
    'content-type': r.tipo === 'application/json' ? 'application/json; charset=utf-8' : r.b64 === undefined ? 'text/plain; charset=utf-8' : r.tipo, 'x-content-type-options': 'nosniff', ...(r.tipo.startsWith('image/') ? { 'content-security-policy': SIN_CODIGO } : {}),
    'cache-control': (r.b64 !== undefined || r.tipo === 'image/svg+xml') && r.estado === 200 ? 'private, max-age=86400' : 'no-store',
  } });
});

async function olvidarProyecto(env: Entorno, correo: string, id: string) {
  const todos = JSON.parse((await env.DB.prepare('SELECT proyectos FROM equipos WHERE correo = ?').bind(correo).first<string>('proyectos')) ?? '[]') as { id: string; solicitud: string | null }[];
  const s = todos.find((p) => p.id === id)?.solicitud;
  if (s && await env.DB.prepare('SELECT 1 FROM solicitudes WHERE id = ? AND correo = ? AND propia = 1').bind(s, correo).first()) await borrarSolicitud(env, s);
  await env.DB.prepare('UPDATE equipos SET proyectos = ? WHERE correo = ?').bind(JSON.stringify(todos.filter((p) => p.id !== id)), correo).run();
}

/** Proyectos del PC que una persona puede abrir por primera vez desde la web en un día. */
const MAX_ABIERTOS = 100;
/** Seguir desde aquí un proyecto empezado en el PC. Queda privado: el administrador no lo ve. */
export async function seguir(env: Entorno, u: Usuario, proyecto: string): Promise<string> {
  const db = env.DB, e = await db.prepare('SELECT proyectos FROM equipos WHERE correo = ?').bind(u.correo).first<string>('proyectos');
  const p = (JSON.parse(e ?? '[]') as { id: string; titulo: string; solicitud: string | null }[]).find((x) => x.id === proyecto);
  if (!p) throw new Fallo(404, 'No existe ese proyecto');
  if (p.solicitud && await db.prepare("SELECT 1 FROM solicitudes WHERE id = ? AND correo = ? AND estado != 'anulada'").bind(p.solicitud, u.correo).first()) return p.solicitud;
  // Primero la fila y después el PC: si él cuenta algo enseguida, ya hay dónde apuntarlo.
  const id = crypto.randomUUID(), t = ahora();
  const fila = await db.prepare(`INSERT INTO solicitudes (id, correo, propia, privada, estilo, estilo_nombre, titulo, origen, opciones, estado, creado, actualizado) SELECT ?1, ?2, 1, 1, '', '', ?3, '', '{}', 'en_marcha', ?4, ?4
    WHERE (SELECT COUNT(*) FROM solicitudes WHERE correo = ?2 AND privada = 1 AND creado > ?5) < ?6`).bind(id, u.correo, String(p.titulo).slice(0, 200), t, new Date(Date.now() - 864e5).toISOString(), MAX_ABIERTOS).run();
  if (!fila.meta.changes) throw new Fallo(409, 'Hoy ya has abierto muchos proyectos desde aquí: sigue mañana o ábrelos en tu ordenador');
  try {
    const r = await pedir<{ estilo: string; estiloNombre: string; origen: string; opciones: unknown }>(env, u.correo, 'adoptar', { proyecto, solicitud: id });
    const opciones = JSON.stringify(r.opciones ?? {});
    if (opciones.length > 60_000) throw new Fallo(400, 'Ese proyecto no se puede abrir desde aquí');
    await db.prepare('UPDATE solicitudes SET estilo = ?, estilo_nombre = ?, origen = ?, opciones = ? WHERE id = ?').bind(String(r.estilo).slice(0, 120), String(r.estiloNombre).slice(0, 120), String(r.origen).slice(0, 20_000), opciones, id).run();
  } catch (x) { await db.prepare('DELETE FROM solicitudes WHERE id = ?').bind(id).run(); throw x; }
  return id;
}
