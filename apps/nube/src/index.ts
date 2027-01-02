// Web de Umbra: cuentas (Cloudflare Access), cola de solicitudes, decisiones del dueño del PC y vídeos.
import { Hono } from 'hono';
import { avisar, clavePublica, servicioValido } from './avisos';
import { archivosDe, borrarArchivo, delEditor, espacio, limpiar, servir } from './almacen';
import { enviar } from './envio';
import { esLocal, huellaClave, usuarioDe, type Usuario } from './identidad';
import { nodo } from './nodo';
import { catalogoDe, pantallas, seguir } from './pantallas';
import { limpiarPublisher, mirar, olvidar, publisher } from './publisher';
import { cuenta, exigirActivo, usuarios } from './usuarios';
import ultima from '../../../version.json';
import { servirPaquete } from './paquete';
import { umbraDe } from './version';
import { ahora, encendido, Fallo, type Archivo, type Entorno, type Equipo, type Solicitud } from './tipos';

const MAX_PENDIENTES = 5;
/** Solicitudes que una persona puede crear en un día, contando las que anula. */
const MAX_DIA = 40;
const PLATAFORMAS = /(^|\.)(youtube\.com|youtu\.be|instagram\.com|facebook\.com|fb\.watch|tiktok\.com)$/;

const app = new Hono<{ Bindings: Entorno; Variables: { usuario: Usuario } }>().basePath('/api');

app.onError((e, c) => {
  if (e instanceof Fallo) return c.json({ error: e.message, motivo: e.motivo }, e.codigo);
  if (e instanceof SyntaxError) return c.json({ error: 'Petición no válida' }, 400);
  console.error(e.stack ?? String(e));
  return c.json({ error: 'Algo falló en la web. Inténtalo otra vez.' }, 500);
});
app.notFound((c) => c.json({ error: 'No existe' }, 404));

app.route('/nodo', nodo);

app.get('/local/entrar', (c) => {
  if (!esLocal(c.env, c.req.raw)) return c.notFound();
  c.header('set-cookie', `umbra_local=${encodeURIComponent(c.req.query('correo') ?? '')}; Path=/; HttpOnly; SameSite=Strict`);
  return c.redirect('/');
});

app.use('*', async (c, next) => {
  // Otra página no puede dar órdenes usando la sesión abierta.
  if (!['GET', 'HEAD'].includes(c.req.method) && c.req.header('origin') !== new URL(c.req.url).origin) throw new Fallo(403, 'Origen no permitido');
  c.set('usuario', await usuarioDe(c.env, c.req.raw));
  await next();
});

// Quien no tiene la cuenta activa solo llega a /cuenta. Todo lo que se registre debajo queda cerrado.
app.route('/cuenta', cuenta);
app.use('*', async (c, next) => { await exigirActivo(c); await next(); });
app.get('/umbra/windows', (c) => servirPaquete(c, 'zip', `Umbra-Studio-${ultima.version}.zip`));
app.get('/umbra/mac', (c) => servirPaquete(c, 'tgz', `Umbra-Studio-Mac-${ultima.version}.tgz`));
app.route('/usuarios', usuarios);
app.route('/publisher', publisher);
app.route('/', pantallas);

async function solicitudDe(env: Entorno, u: Usuario, id: string): Promise<Solicitud> {
  const s = await env.DB.prepare('SELECT * FROM solicitudes WHERE id = ?').bind(id).first<Solicitud>();
  // Lo de otra persona responde igual que lo que no existe.
  if (!s || (s.correo !== u.correo && (!u.admin || s.privada))) throw new Fallo(404, 'No existe ese vídeo');
  return s;
}
const publica = (s: Solicitud, u: Usuario) => {
  const { opciones, documento, origen, propia, plan, privada, ...r } = s;
  return { ...r, detalle: s.detalle ? JSON.parse(s.detalle) : null, mia: s.correo === u.correo, sin_espacio: !!s.sin_espacio };
};
const archivoPublico = ({ id, solicitud, ruta, nombre, tipo, tam, estado, creado, caduca }: Archivo) => ({ id, solicitud, ruta, nombre, tipo, tam, estado, creado, caduca });

app.get('/estado', async (c) => {
  const u = c.get('usuario'), db = c.env.DB;
  const filtro = u.admin ? '' : ' WHERE correo = ?1';
  c.executionCtx.waitUntil(mirar(db, u.correo));
  // El dueño ve los pedidos de todos, menos lo que cada uno empezó en su propio PC.
  const VISIBLES = `SELECT id FROM solicitudes WHERE correo = ?1${u.admin ? ' OR privada = 0' : ''}`;
  const con = (q: string) => (u.admin ? db.prepare(q) : db.prepare(q).bind(u.correo));
  const [equipos, lista, archivos, ordenes, proyectos] = await Promise.all([
    con(`SELECT correo, visto, creado, version, actualizar, (SELECT nombre FROM usuarios u WHERE u.correo = equipos.correo) AS nombre FROM equipos${filtro} ORDER BY creado`).all<Pick<Equipo, 'correo' | 'visto' | 'creado' | 'version' | 'actualizar'> & { nombre: string | null }>(),
    db.prepare(`SELECT id, correo, estilo, estilo_nombre, titulo, estado, detalle, aviso, sin_espacio, creado, actualizado, (SELECT nombre FROM usuarios u WHERE u.correo = solicitudes.correo) AS persona FROM solicitudes WHERE id IN (${VISIBLES}) ORDER BY estado = 'anulada', creado DESC LIMIT 200`).bind(u.correo).all<Solicitud>(),
    db.prepare(`SELECT * FROM archivos WHERE solicitud IN (${VISIBLES}) AND ruta NOT LIKE 'editor/%' ORDER BY creado`).bind(u.correo).all<Archivo>(),
    db.prepare(`SELECT DISTINCT solicitud FROM ordenes WHERE estado IN ('pendiente', 'entregada') AND solicitud IN (${VISIBLES})`).bind(u.correo).all<{ solicitud: string }>(),
    db.prepare('SELECT proyectos FROM equipos WHERE correo = ?').bind(u.correo).first<string>('proyectos'),
  ]);
  const pcs = new Map(equipos.results.map((e) => [e.correo, { correo: e.correo, nombre: e.nombre, visto: e.visto, encendido: encendido(e.visto), umbra: umbraDe(e) }]));
  return c.json({
    usuario: u, espacio: await espacio(c.env),
    // Cada uno ve su PC; el dueño, además, la lista de todos.
    pc: { conectado: pcs.has(u.correo), encendido: !!pcs.get(u.correo)?.encendido, visto: pcs.get(u.correo)?.visto ?? null, umbra: pcs.get(u.correo)?.umbra ?? null, proyectos: JSON.parse(proyectos ?? '[]') },
    equipos: u.admin ? [...pcs.values()].filter((e) => e.correo !== u.correo) : [],
    solicitudes: lista.results.map((s) => ({ ...publica(s, u), pc: !!pcs.get(s.correo)?.encendido })), archivos: archivos.results.map(archivoPublico), ordenes: ordenes.results.map((o) => o.solicitud),
  });
});

app.get('/catalogo', async (c) => {
  const t = await catalogoDe(c.env, c.get('usuario'));
  return t ? c.body(t, 200, { 'content-type': 'application/json; charset=utf-8' }) : c.json({ estilos: [], grupos: [], idiomas: [] });
});

/** El PC vuelve a comprobarlo antes de crear nada. */
function origenValido(origen: string, entrada: string) {
  if (/^https?:\/\//i.test(origen) && !/\s/.test(origen)) {
    let u: URL;
    try { u = new URL(origen); } catch { throw new Fallo(400, 'El link no es válido'); }
    if (u.protocol !== 'https:' || u.username || u.port || !PLATAFORMAS.test(u.hostname.toLowerCase())) throw new Fallo(400, 'Usa un link https de YouTube, Instagram, Facebook o TikTok');
  } else if (entrada !== 'idea') throw new Fallo(400, 'Este estilo necesita un link de YouTube, Instagram, Facebook o TikTok');
}

app.post('/solicitudes', async (c) => {
  const u = c.get('usuario'), db = c.env.DB;
  const texto = await c.req.text();
  if (texto.length > 60_000) throw new Fallo(413, 'La petición es demasiado grande');
  const b = JSON.parse(texto) as { estilo?: string; titulo?: string; origen?: string; plan?: unknown; opciones?: unknown };
  const catalogo = JSON.parse((await catalogoDe(c.env, u)) ?? '{"estilos":[]}') as { pc?: object; estilos: { id: string; nombre: string; entrada: string }[] };
  const e = catalogo.estilos.find((x) => x.id === b.estilo);
  if (!e) throw new Fallo(400, 'Elige un estilo');
  const origen = typeof b.origen === 'string' ? b.origen.trim() : '';
  if (!origen || origen.length > 20_000) throw new Fallo(400, 'Escribe la idea o pega un link (máximo 20.000 caracteres)');
  origenValido(origen, e.entrada);
  const plan = typeof b.plan === 'string' && /^https?:\/\/\S+$/i.test(origen) ? b.plan.trim() : '';
  if (plan.length > 20_000) throw new Fallo(400, 'El análisis es demasiado largo (máximo 20.000 caracteres)');
  if (plan && !catalogo.pc) throw new Fallo(409, 'Actualiza Umbra en tu ordenador para usar el análisis del vídeo');
  if (!b.opciones || typeof b.opciones !== 'object' || Array.isArray(b.opciones)) throw new Fallo(400, 'Faltan las opciones del vídeo');
  if ((await espacio(c.env)).lleno) throw new Fallo(507, 'El almacén está lleno: descarga y borra vídeos para continuar');
  const primera = origen.split('\n')[0].trim();
  const titulo = (typeof b.titulo === 'string' && b.titulo.trim()) || (/^https?:/i.test(primera) ? 'Vídeo nuevo' : primera);
  const id = crypto.randomUUID(), t = ahora(), opciones = JSON.stringify(b.opciones), corto = titulo.slice(0, 80);
  const r = await db.prepare(`INSERT INTO solicitudes (id, correo, propia, estilo, estilo_nombre, titulo, origen, opciones, plan, estado, creado, actualizado)
    SELECT ?1, ?2, 0, ?4, ?5, ?6, ?7, ?8, ?11, 'en_espera', ?9, ?9 WHERE ?3 = 1 OR ((SELECT COUNT(*) FROM solicitudes WHERE correo = ?2 AND estado IN ('en_espera', 'enviada')) < ?10
      AND (SELECT COUNT(*) FROM solicitudes WHERE correo = ?2 AND privada = 0 AND creado > ?12) < ?13)`)
    .bind(id, u.correo, u.admin ? 1 : 0, e.id, e.nombre, corto, origen, opciones, t, MAX_PENDIENTES, plan || null, new Date(Date.now() - 864e5).toISOString(), MAX_DIA).run();
  if (!r.meta.changes) throw new Fallo(409, `No se admiten más solicitudes ahora: como mucho, ${MAX_PENDIENTES} en cola y ${MAX_DIA} al día`);
  await db.prepare('UPDATE usuarios SET pedidos = pedidos + 1 WHERE correo = ?').bind(u.correo).run();
  // Va directo al PC de quien lo pide, con su cuenta de IA, nunca al de otra persona. Sin PC conectado, espera a que lo conecte.
  if (u.admin || await db.prepare('SELECT 1 FROM equipos WHERE correo = ?').bind(u.correo).first()) await enviar(c.env, { id, estilo: e.id, titulo: corto, origen, opciones, plan: plan || null });
  return c.json({ id }, 201);
});

/** Abrir un proyecto que se empezó en el PC. */
app.post('/seguir/:proyecto', async (c) => c.json({ id: await seguir(c.env, c.get('usuario'), c.req.param('proyecto')) }));

app.get('/solicitudes/:id', async (c) => {
  const u = c.get('usuario'), s = await solicitudDe(c.env, u, c.req.param('id'));
  const orden = await c.env.DB.prepare("SELECT tipo FROM ordenes WHERE solicitud = ? AND estado IN ('pendiente', 'entregada') ORDER BY id LIMIT 1").bind(s.id).first('tipo');
  return c.json({ ...publica(s, u), origen: s.origen, opciones: JSON.parse(s.opciones), documento: s.documento ? JSON.parse(s.documento) : null, propia: !!s.propia, orden, archivos: (await archivosDe(c.env, s.id)).filter((a) => !delEditor(a.ruta)).map(archivoPublico) });
});

/** Cambia el estado solo si sigue siendo uno de los esperados (dos pestañas no deciden dos veces). */
async function pasar(env: Entorno, id: string, de: string[], a: string) {
  const r = await env.DB.prepare(`UPDATE solicitudes SET estado = ?, actualizado = ? WHERE id = ? AND estado IN (${de.map(() => '?').join(', ')})`).bind(a, ahora(), id, ...de).run();
  if (!r.meta.changes) throw new Fallo(409, 'Ese vídeo ya cambió de estado: actualiza la página');
}

app.post('/solicitudes/:id/anular', async (c) => {
  const s = await solicitudDe(c.env, c.get('usuario'), c.req.param('id'));
  if (s.estado === 'enviada') {
    const r = await c.env.DB.prepare("UPDATE ordenes SET estado = 'anulada' WHERE solicitud = ? AND tipo = 'crear' AND estado = 'pendiente'").bind(s.id).run();
    if (!r.meta.changes) throw new Fallo(409, 'El PC ya lo está empezando: cancélalo cuando aparezca en marcha');
  }
  await pasar(c.env, s.id, ['en_espera', 'enviada'], 'anulada');
  return c.json({ ok: true });
});

app.post('/solicitudes/:id/orden', async (c) => {
  const u = c.get('usuario'), s = await solicitudDe(c.env, u, c.req.param('id'));
  if (s.correo !== u.correo || !s.propia) throw new Fallo(403, 'No puedes dar órdenes sobre este vídeo');
  const crudo = await c.req.text();
  if (crudo.length > 60_000) throw new Fallo(413, 'La petición es demasiado grande');
  const b = JSON.parse(crudo) as { tipo?: string; fase?: string; texto?: string; ruta?: string };
  if (!b.tipo || !['aprobar', 'cambios', 'reintentar', 'cancelar', 'resubir', 'traer'].includes(b.tipo)) throw new Fallo(400, 'Orden no válida');
  if ((b.texto !== undefined && typeof b.texto !== 'string') || (b.texto?.length ?? 0) > 5000 || (b.tipo === 'cambios' && !b.texto?.trim())) throw new Fallo(400, 'Escribe qué quieres cambiar (máximo 5.000 caracteres)');
  const copia = ['resubir', 'traer'].includes(b.tipo);
  if (b.tipo === 'traer' && !(JSON.parse(s.detalle ?? '{}') as { enPc?: { ruta: string }[] }).enPc?.some((x) => x.ruta === b.ruta)) throw new Fallo(404, 'Ese archivo ya no está en el ordenador');
  if (!['en_marcha', 'terminada'].includes(s.estado) || (s.estado === 'terminada' && !copia)) throw new Fallo(409, 'Ahora no se puede hacer eso');
  if (b.fase !== undefined && (typeof b.fase !== 'string' || b.fase.length > 60)) throw new Fallo(400, 'Fase no válida');
  if (!copia && typeof b.fase !== 'string') throw new Fallo(400, 'Falta la fase');
  const r = await c.env.DB.prepare(`INSERT INTO ordenes (solicitud, tipo, datos, creado) SELECT ?1, ?2, ?3, ?4
    WHERE NOT EXISTS (SELECT 1 FROM ordenes WHERE solicitud = ?1 AND estado IN ('pendiente', 'entregada') AND (?2 != 'cancelar' OR tipo = 'cancelar'))`)
    .bind(s.id, b.tipo, JSON.stringify({ fase: b.fase, texto: b.texto?.trim(), ruta: b.tipo === 'traer' ? b.ruta : undefined }), ahora()).run();
  if (!r.meta.changes) throw new Fallo(409, 'Ya hay una orden en camino para este vídeo');
  return c.json({ ok: true });
});

app.delete('/solicitudes/:id', async (c) => {
  const s = await solicitudDe(c.env, c.get('usuario'), c.req.param('id'));
  if (!['terminada', 'anulada', 'error'].includes(s.estado)) throw new Fallo(409, 'Solo se puede quitar un vídeo terminado o anulado');
  for (const a of await archivosDe(c.env, s.id)) await borrarArchivo(c.env, a);
  await c.env.DB.batch([c.env.DB.prepare('DELETE FROM ordenes WHERE solicitud = ?').bind(s.id), c.env.DB.prepare('DELETE FROM solicitudes WHERE id = ?').bind(s.id)]);
  return c.json({ ok: true });
});

/** Conecta el PC de un conocido: crea su clave (la anterior deja de valer) y devuelve el código que se pega en Umbra. */
app.post('/equipo', async (c) => {
  const u = c.get('usuario'), { CONOCIDOS_ACCESO_ID: id, CONOCIDOS_ACCESO_SECRETO: secreto } = c.env;
  if (u.admin) throw new Fallo(403, 'Tu PC se conecta con conectar.mjs');
  if (!esLocal(c.env, c.req.raw) && (!id || !secreto)) throw new Fallo(503, 'El dueño de la web todavía no ha preparado la conexión de otros PC');
  const clave = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await c.env.DB.prepare('INSERT INTO equipos (correo, clave, creado) VALUES (?1, ?2, ?3) ON CONFLICT (correo) DO UPDATE SET clave = ?2, visto = NULL').bind(u.correo, await huellaClave(clave), ahora()).run();
  return c.json({ codigo: `UMBRA-${btoa(JSON.stringify({ url: new URL(c.req.url).origin, clave, accesoId: id, accesoSecreto: secreto }))}` }, 201);
});
/** Cada persona actualiza solo su propio PC. Él decide cuándo (nunca con un vídeo a medias) y de dónde se descarga. */
app.post('/equipo/actualizar', async (c) => {
  const correo = c.get('usuario').correo;
  const e = await c.env.DB.prepare('SELECT version, actualizar, visto FROM equipos WHERE correo = ?').bind(correo).first<Pick<Equipo, 'version' | 'actualizar' | 'visto'>>();
  const u = umbraDe(e ?? undefined);
  if (!u) throw new Fallo(409, 'Conecta primero tu ordenador');
  if (u.estado === 'manual') throw new Fallo(409, 'Esta versión de Umbra todavía no sabe actualizarse sola: actualízala a mano esta vez');
  if (['vieja', 'error'].includes(u.estado)) await c.env.DB.prepare('UPDATE equipos SET actualizar = ? WHERE correo = ?').bind(ahora(), correo).run();
  return c.json({ ok: true });
});
/** Cada uno desconecta el suyo; el dueño, el de cualquiera. */
app.delete('/equipos/:correo', async (c) => {
  const u = c.get('usuario'), correo = c.req.param('correo').toLowerCase();
  if (correo !== u.correo && !u.admin) throw new Fallo(404, 'No existe ese PC');
  if (u.admin && correo === u.correo) throw new Fallo(403, 'Para desconectar tu PC, borra datos/nube.json');
  await c.env.DB.batch([c.env.DB.prepare('DELETE FROM equipos WHERE correo = ?').bind(correo), ...olvidar(c.env.DB, correo)]);
  return c.json({ ok: true });
});

/** Avisos al celular: cada persona apunta sus propios aparatos y solo recibe lo de sus vídeos. */
app.get('/avisos', (c) => c.json({ clave: clavePublica(c.env) }));
app.post('/avisos', async (c) => {
  const u = c.get('usuario'), db = c.env.DB;
  const b = await c.req.json<{ endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }>();
  const { p256dh, auth } = b.keys ?? {};
  if (typeof b.endpoint !== 'string' || b.endpoint.length > 1000 || !servicioValido(b.endpoint, esLocal(c.env, c.req.raw)) || typeof p256dh !== 'string' || !/^[\w-]{87}=?$/.test(p256dh) || typeof auth !== 'string' || !/^[\w-]{22}(==)?$/.test(auth)) throw new Fallo(400, 'Este aparato no admite avisos');
  await db.batch([
    db.prepare('INSERT INTO avisos (endpoint, correo, p256dh, auth, creado) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (endpoint) DO UPDATE SET correo = ?2, p256dh = ?3, auth = ?4, creado = ?5').bind(b.endpoint, u.correo, p256dh, auth, ahora()),
    // Como mucho, los cinco aparatos más recientes de cada persona.
    db.prepare('DELETE FROM avisos WHERE correo = ?1 AND endpoint NOT IN (SELECT endpoint FROM avisos WHERE correo = ?1 ORDER BY creado DESC LIMIT 5)').bind(u.correo),
  ]);
  return c.json({ ok: true }, 201);
});
app.post('/avisos/quitar', async (c) => {
  await c.env.DB.prepare('DELETE FROM avisos WHERE endpoint = ? AND correo = ?').bind((await c.req.json<{ endpoint?: string }>()).endpoint ?? '', c.get('usuario').correo).run();
  return c.json({ ok: true });
});
app.post('/avisos/probar', async (c) => {
  const n = await avisar(c.env, c.get('usuario').correo, [{ titulo: 'Umbra Studio', texto: 'Los avisos funcionan en este celular.' }]);
  if (!n) throw new Fallo(409, 'El aviso no salió. Desactiva los avisos y vuelve a activarlos.');
  return c.json({ ok: true });
});

async function archivoDe(env: Entorno, u: Usuario, id: string) {
  const a = await env.DB.prepare("SELECT * FROM archivos WHERE id = ? AND estado = 'listo'").bind(id).first<Archivo>();
  if (!a) throw new Fallo(404, 'Ese vídeo ya no está en la web');
  await solicitudDe(env, u, a.solicitud);
  return a;
}
app.get('/archivos/:id', async (c) => servir(c.env, await archivoDe(c.env, c.get('usuario'), c.req.param('id')), c.req.raw, c.req.query('descargar') === '1'));
app.delete('/archivos/:id', async (c) => { await borrarArchivo(c.env, await archivoDe(c.env, c.get('usuario'), c.req.param('id'))); return c.json({ ok: true }); });

export default {
  fetch: app.fetch,
  scheduled: (_e, env, ctx) => { ctx.waitUntil(limpiar(env)); ctx.waitUntil(limpiarPublisher(env.DB)); },
} satisfies ExportedHandler<Entorno>;
