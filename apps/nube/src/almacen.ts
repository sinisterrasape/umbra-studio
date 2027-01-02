// Vídeos en R2. La capacidad se reserva en la base ANTES de subir, en una sola instrucción, para no pasar nunca del
// plan gratuito (10 GB). Lo que está a medio subir también cuenta.
import { ahora, Fallo, type Archivo, type Entorno } from './tipos';

export const DIAS = 3;
/** Partes de la subida: por debajo de los 100 MB por petición del plan gratuito. */
export const PARTE = 50 * 1024 * 1024;
const TOPE = 10e9;
/** Con menos que esto libre, no se aceptan vídeos nuevos. */
const MINIMO = 0.03;
/** Parte del almacén que puede ocupar o reservar una sola persona, y cuántos archivos. Al dueño solo le afecta el tope general. */
const POR_PERSONA = 0.4, MAX_ARCHIVOS = 400;
const TIPOS: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4', jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', txt: 'text/plain; charset=utf-8', srt: 'text/plain; charset=utf-8', zip: 'application/zip' };

const total = (env: Entorno) => Number(env.TOPE_BYTES) || TOPE;
/** 2 % de margen: el tamaño que cuenta Cloudflare no es exactamente la suma de los archivos. */
const util = (env: Entorno) => Math.floor(total(env) * 0.98);

export async function espacio(env: Entorno) {
  const usado = Number(await env.DB.prepare('SELECT COALESCE(SUM(tam), 0) AS n FROM archivos').first('n'));
  const libre = Math.max(0, util(env) - usado);
  return { total: total(env), usado, libre, lleno: libre < total(env) * MINIMO, dias: DIAS };
}

/** Lo que usa el editor del celular: «editor/<proyecto>/<versión>/<ruta>». No sale en las listas de vídeos ni avisa. */
export const delEditor = (ruta: string) => ruta.startsWith('editor/');

const clave = (a: Pick<Archivo, 'id' | 'solicitud'>) => `${a.solicitud}/${a.id}`;

/** Primero el archivo y después la fila: si algo falla a medias, sigue contando y se puede repetir. */
export async function borrarArchivo(env: Entorno, a: Archivo) {
  if (a.estado === 'subiendo' && a.subida) await env.VIDEOS.resumeMultipartUpload(clave(a), a.subida).abort().catch(() => {});
  await env.VIDEOS.delete(clave(a));
  await env.DB.prepare('DELETE FROM archivos WHERE id = ?').bind(a.id).run();
}

export const archivosDe = async (env: Entorno, solicitud: string) =>
  (await env.DB.prepare('SELECT * FROM archivos WHERE solicitud = ? ORDER BY creado').bind(solicitud).all<Archivo>()).results;

/** Fuera de la web: la solicitud, sus órdenes y sus archivos. */
export async function borrarSolicitud(env: Entorno, id: string) {
  for (const a of await archivosDe(env, id)) await borrarArchivo(env, a);
  await env.DB.batch([env.DB.prepare('DELETE FROM ordenes WHERE solicitud = ?').bind(id), env.DB.prepare('DELETE FROM solicitudes WHERE id = ?').bind(id)]);
}

export async function empezarSubida(env: Entorno, correo: string, d: { solicitud?: unknown; ruta?: unknown; tam?: unknown; dias?: unknown }) {
  const { solicitud, ruta, tam } = d;
  if (typeof solicitud !== 'string' || typeof ruta !== 'string' || ruta.length > 300 || !Number.isSafeInteger(tam) || (tam as number) <= 0) throw new Fallo(400, 'Archivo no válido');
  const nombre = ruta.split(/[\\/]/).pop()!;
  const tipo = TIPOS[nombre.split('.').pop()!.toLowerCase()];
  if (!tipo) throw new Fallo(400, 'Tipo de archivo no admitido');
  if (!(await env.DB.prepare("SELECT 1 FROM solicitudes WHERE id = ? AND propia = 1 AND correo = ? AND estado != 'anulada'").bind(solicitud, correo).first())) throw new Fallo(404, 'No existe la solicitud');
  // La versión nueva sustituye a la anterior del mismo archivo.
  const mismo = (r: string) => (delEditor(r) ? r.replace(/^(editor\/[^/]+)\/\d+\//, '$1/') : r);
  for (const a of await archivosDe(env, solicitud)) if (mismo(a.ruta) === mismo(ruta)) await borrarArchivo(env, a);
  const id = crypto.randomUUID();
  // Lo que se pide desde el celular dura 1 día; las vistas previas para revisar, 3.
  const caduca = new Date(Date.now() + (d.dias === 1 ? 1 : DIAS) * 864e5).toISOString();
  const r = await env.DB.prepare(`INSERT INTO archivos (id, solicitud, ruta, nombre, tipo, tam, creado, caduca)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT COALESCE(SUM(tam), 0) FROM archivos) + ?6 <= ?9
      AND (SELECT COALESCE(SUM(tam), 0) FROM archivos WHERE solicitud IN (SELECT id FROM solicitudes WHERE correo = ?10)) + ?6 <= ?11
      AND (SELECT COUNT(*) FROM archivos WHERE solicitud IN (SELECT id FROM solicitudes WHERE correo = ?10)) < ?12`)
    .bind(id, solicitud, ruta, nombre, tipo, tam, ahora(), caduca, util(env), correo, correo === env.ADMIN_CORREO?.trim().toLowerCase() ? util(env) : Math.floor(total(env) * POR_PERSONA), MAX_ARCHIVOS).run();
  if (!delEditor(ruta)) await env.DB.prepare('UPDATE solicitudes SET sin_espacio = ? WHERE id = ?').bind(r.meta.changes ? 0 : 1, solicitud).run();
  if (!r.meta.changes) throw new Fallo(507, 'No queda espacio en el almacén');
  const s = await env.VIDEOS.createMultipartUpload(clave({ id, solicitud }), { httpMetadata: { contentType: tipo } });
  await env.DB.prepare('UPDATE archivos SET subida = ? WHERE id = ?').bind(s.uploadId, id).run();
  return { id, parte: PARTE };
}

function subiendo(env: Entorno, a: Archivo) {
  if (!a.subida) throw new Fallo(404, 'Esa subida ya no existe');
  return env.VIDEOS.resumeMultipartUpload(clave(a), a.subida);
}

export async function subirParte(env: Entorno, a: Archivo, n: number, req: Request) {
  const subida = subiendo(env, a);
  const partes = Math.ceil(a.tam / PARTE);
  if (!Number.isInteger(n) || n < 1 || n > partes) throw new Fallo(400, 'Parte no válida');
  const toca = n < partes ? PARTE : a.tam - PARTE * (partes - 1);
  if (Number(req.headers.get('content-length')) !== toca || !req.body) throw new Fallo(400, 'Tamaño de la parte no válido');
  const p = await subida.uploadPart(n, req.body);
  return { partNumber: p.partNumber, etag: p.etag };
}

export async function terminarSubida(env: Entorno, a: Archivo, partes: R2UploadedPart[]) {
  const subida = subiendo(env, a);
  const o = await subida.complete(partes);
  if (o.size !== a.tam) { await borrarArchivo(env, a); throw new Fallo(400, 'El archivo llegó incompleto'); }
  await env.DB.prepare("UPDATE archivos SET estado = 'listo', subida = NULL WHERE id = ?").bind(a.id).run();
}

/** Sirve un vídeo con soporte de Range (para poder saltar en el reproductor). */
export async function servir(env: Entorno, a: Archivo, req: Request, descargar: boolean) {
  const cab = new Headers({ 'content-type': a.tipo, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'cache-control': delEditor(a.ruta) ? 'private, max-age=86400, immutable' : 'private, no-store',
    'content-disposition': `${descargar ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(a.nombre)}` });
  const m = req.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/);
  let rango: { offset: number; length: number } | undefined;
  if (m && (m[1] || m[2])) {
    const ini = m[1] ? Number(m[1]) : Math.max(0, a.tam - Number(m[2]));
    const fin = m[1] && m[2] ? Math.min(Number(m[2]), a.tam - 1) : a.tam - 1;
    if (ini > fin) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${a.tam}` } });
    rango = { offset: ini, length: fin - ini + 1 };
    cab.set('content-range', `bytes ${ini}-${fin}/${a.tam}`);
  }
  const o = await env.VIDEOS.get(clave(a), rango && { range: rango });
  if (!o) throw new Fallo(404, 'Ese vídeo ya no está en la web');
  cab.set('content-length', String(rango?.length ?? a.tam));
  return new Response(o.body, { status: rango ? 206 : 200, headers: cab });
}

/** Cada hora: fuera lo caducado y las subidas abandonadas (más de un día a medias). */
export async function limpiar(env: Entorno) {
  const viejas = new Date(Date.now() - 864e5).toISOString();
  // Los terminados, todos juntos; los que quedaron a medias hay que cancelarlos uno a uno.
  const { results } = await env.DB.prepare("SELECT * FROM archivos WHERE estado = 'listo' AND caduca < ? ORDER BY caduca LIMIT 500").bind(ahora()).all<Archivo>();
  if (results.length) {
    await env.VIDEOS.delete(results.map(clave));
    await env.DB.prepare('DELETE FROM archivos WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(results.map((a) => a.id))).run();
  }
  const aMedias = await env.DB.prepare("SELECT * FROM archivos WHERE estado = 'subiendo' AND creado < ? ORDER BY tam DESC LIMIT 15").bind(viejas).all<Archivo>();
  for (const a of aMedias.results) await borrarArchivo(env, a);
  await env.DB.prepare("DELETE FROM ordenes WHERE estado IN ('hecha', 'error', 'anulada') AND creado < ?").bind(new Date(Date.now() - 30 * 864e5).toISOString()).run();
  // Lo anulado hace más de un mes, si no le queda nada guardado.
  await env.DB.prepare("DELETE FROM solicitudes WHERE estado = 'anulada' AND actualizado < ? AND id NOT IN (SELECT solicitud FROM archivos) AND id NOT IN (SELECT solicitud FROM ordenes)").bind(new Date(Date.now() - 30 * 864e5).toISOString()).run();
}
