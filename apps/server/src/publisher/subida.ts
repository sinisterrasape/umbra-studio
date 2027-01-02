// Sube a YouTube los vídeos terminados, en privado (con su fecha de publicación, si la hay) o en oculto: vídeo por trozos (si se corta,
// sigue donde iba y nunca lo duplica), espera a que YouTube lo procese, miniatura y subtítulos. Todo se apunta en la base: si Umbra se cierra, continúa.
import { enganchar, parado } from '../programas.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.js';
import { ahora, ejecutar } from '../util.js';
import { acceso, canales, ErrorGoogle, GOOGLE, olvidarAcceso, pedir, respuesta, revisar } from './canales.js';
import { cifrar, descifrar } from './cofre.js';
import { CARPETA, material, miniatura, miniaturas, videosDe, type Formato } from './material.js';
import { sacarDeZip } from '../zip.js';
import * as motor from '../proyectos/motor.js';
import { idioma } from '../proyectos/opciones.js';

type Parte = 'pendiente' | 'hecha' | 'fallida';
interface Datos {
  titulo: string; descripcion: string; etiquetas: string[]; idioma: string; hablado: boolean; ninos: boolean; sintetico: boolean;
  traducciones: Record<string, { title: string; description: string }>;
  srt: Record<string, string>;
  miniatura: Parte | null; subtitulos: Record<string, Parte>; avisos: string[];
  /** Un solo vídeo: audios que la persona añade a mano en YouTube Studio (la API no puede). true = ya añadido. */
  audios?: Record<string, { zip: string; entrada: string; hecho: boolean }>;
  /** Un vídeo por idioma: de dónde sale. Se une justo antes de subirlo. */
  doblaje?: { zip: string; zipFecha: number; audio: string | null; video: string | null; original: string; originalFecha: number };
}
/** privado y oculto (lo ve quien tenga el enlace): sin fecha; se le puede poner después. pronto: una hora después de que YouTube lo procese; al ponerle la hora pasa a «fecha». */
export type Modo = 'privado' | 'oculto' | 'pronto' | 'fecha';
const visible = (modo: Modo) => (modo === 'oculto' ? 'unlisted' : 'private');
interface Fila {
  id: string; proyecto: string; canal: string; formato: Formato; estado: 'cola' | 'subiendo' | 'procesando' | 'lista' | 'error'; mensaje: string | null;
  archivo: string; tam: number; fecha: number; subido: number; sesion: string | null; cerrando: number; video: string | null;
  datos: string; intentos: number; hasta: number | null; creado: string;
  idioma: string; modo: Modo; cuando: number | null; privacidad: string | null; visto: number | null;
}
db.exec(`CREATE TABLE IF NOT EXISTS publicaciones (
  id TEXT PRIMARY KEY, proyecto TEXT NOT NULL, canal TEXT NOT NULL, formato TEXT NOT NULL, estado TEXT NOT NULL, mensaje TEXT,
  archivo TEXT NOT NULL, tam INTEGER NOT NULL, fecha INTEGER NOT NULL, subido INTEGER NOT NULL DEFAULT 0, sesion TEXT, cerrando INTEGER NOT NULL DEFAULT 0,
  video TEXT, datos TEXT NOT NULL, intentos INTEGER NOT NULL DEFAULT 0, hasta INTEGER, creado TEXT NOT NULL
)`);
for (const c of ["idioma TEXT NOT NULL DEFAULT ''", "modo TEXT NOT NULL DEFAULT 'privado'", 'cuando INTEGER', 'privacidad TEXT', 'visto INTEGER']) {
  if (!db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get('publicaciones', c.split(' ')[0])) db.exec(`ALTER TABLE publicaciones ADD COLUMN ${c}`);
}
db.exec("UPDATE publicaciones SET idioma = json_extract(datos, '$.idioma') WHERE idioma = ''");

/** Los trozos deben ser múltiplos de 256 KB. */
const TROZO = 8 * 1024 * 1024;
/** Con el Google simulado de las pruebas no se espera de verdad. */
const RITMO = process.env.UMBRA_GOOGLE ? 0.01 : 1;
const fila = (id: string) => db.prepare('SELECT * FROM publicaciones WHERE id = ?').get(id) as Fila | undefined;
function poner(id: string, c: Partial<Omit<Fila, 'id'>>) {
  const k = Object.keys(c);
  db.prepare(`UPDATE publicaciones SET ${k.map((x) => `${x} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(c), id);
}
/** Algo que no se arregla reintentando solo. */
class Fallo extends Error {}

// ---- Pedir una subida
export interface Peticion { proyecto: string; formato: string; canal: string; titulo: string; descripcion: string; etiquetas: string[]; miniatura: string | null; ninos: boolean; sintetico: boolean; derechos: boolean;
  modo: Modo; cuando?: number | null;
  /** Un vídeo por idioma: los doblados que se suben aparte. */
  doblajes?: { idioma: string; canal: string; titulo: string; descripcion: string; cuando?: number | null }[];
}
const letras = (s: string) => [...s].length;
/** YouTube cuenta las comas, y dos comillas en las etiquetas con espacios. */
export const largoEtiquetas = (xs: string[]) => xs.reduce((n, x) => n + letras(x) + (/\s/.test(x) ? 2 : 0), Math.max(0, xs.length - 1));
const recortar = (s: string, n: number) => { const t = s.replace(/[<>]/g, '').trim(); return letras(t) <= n ? t : `${[...t].slice(0, n - 1).join('').trimEnd()}…`; };

function revisarTextos(t: { titulo: string; descripcion: string; etiquetas: string[] }, de = '') {
  const titulo = String(t.titulo ?? '').trim(), descripcion = String(t.descripcion ?? '').trim();
  const etiquetas = [...new Set((Array.isArray(t.etiquetas) ? t.etiquetas : []).map((x) => String(x).replace(/[<>,]/g, '').trim()).filter(Boolean))];
  if (!titulo) throw new Error(`Falta el título${de}`);
  if (letras(titulo) > 100) throw new Error(`El título${de} no puede pasar de 100 caracteres`);
  if (letras(descripcion) > 5000) throw new Error(`La descripción${de} no puede pasar de 5000 caracteres`);
  if (/[<>]/.test(titulo + descripcion)) throw new Error('YouTube no admite los signos < y > en el título ni en la descripción');
  if (largoEtiquetas(etiquetas) > 500) throw new Error(`Las etiquetas${de} no pueden pasar de 500 caracteres en total`);
  return { titulo, descripcion, etiquetas };
}
function revisarFecha(modo: unknown, cuando: unknown): { modo: Modo; cuando: number | null } {
  if (modo === 'privado' || modo === 'oculto' || modo === 'pronto') return { modo, cuando: null };
  if (modo !== 'fecha') throw new Error('Elige cuándo se publica');
  if (typeof cuando !== 'number' || !Number.isFinite(cuando)) throw new Error('Elige el día y la hora');
  if (cuando < Date.now() + 10 * 60_000) throw new Error('Elige una hora que llegue dentro de 10 minutos o más');
  if (cuando > Date.now() + 2 * 365 * 86_400_000) throw new Error('Elige una fecha dentro de los próximos dos años');
  return { modo, cuando: Math.floor(cuando) };
}
function revisarCanal(id: string) {
  const canal = canales().find((c) => c.id === id);
  if (canal?.estado !== 'conectado') throw new Error(canal ? `Hay que volver a conectar «${canal.nombre}»` : 'Elige un canal conectado');
  return canal;
}

/** Apunta el vídeo y, si se pide uno por idioma, los doblados. O entran todos o ninguno. */
export async function publicar(q: Peticion): Promise<string[]> {
  if (q.derechos !== true) throw new Error('Confirma que tienes los derechos para publicar este vídeo');
  if (typeof q.ninos !== 'boolean' || typeof q.sintetico !== 'boolean') throw new Error('Responde a las dos preguntas sobre el contenido');
  const pedidos = Array.isArray(q.doblajes) ? q.doblajes : [];
  const textos = revisarTextos(q), fecha = revisarFecha(q.modo, q.cuando), canal = revisarCanal(q.canal);
  const m = await material(q.proyecto, q.formato);
  if (q.miniatura) await miniaturas(q.proyecto, m);
  const mini = q.miniatura ? miniatura(q.proyecto, m.formato, q.miniatura) : null;
  if (q.miniatura && !mini) throw new Error('Esa miniatura ya no está: elige otra');
  const aparte = new Set(pedidos.map((x) => x.idioma)), [propio, ...resto] = m.idiomas, otros = resto.filter((i) => !aparte.has(i.codigo));
  if (aparte.size !== pedidos.length) throw new Error('Hay un idioma repetido');
  const comun = { hablado: m.hablado, ninos: q.ninos, sintetico: q.sintetico, miniatura: mini ? 'pendiente' as const : null, avisos: [] };
  const subs = (xs: typeof m.idiomas) => ({ srt: Object.fromEntries(xs.flatMap((i) => (i.srt ? [[i.codigo, i.srt]] : []))), subtitulos: Object.fromEntries(xs.flatMap((i) => (i.srt ? [[i.codigo, 'pendiente' as const]] : []))) });
  const nuevos: { canal: { id: string; nombre: string }; fecha: typeof fecha; datos: Datos }[] = [{ canal, fecha, datos: {
    ...comun, ...textos, idioma: propio.codigo, ...subs([propio, ...otros]),
    traducciones: Object.fromEntries(otros.flatMap((i) => (i.textos ? [[i.codigo, { title: recortar(i.textos.titulo, 100), description: recortar(i.textos.descripcion, 5000) }]] : []))),
    ...(pedidos.length || !m.zip ? {} : { audios: Object.fromEntries(otros.flatMap((i) => (i.audio ? [[i.codigo, { zip: m.zip!, entrada: i.audio, hecho: false }]] : []))) }),
  } }];
  for (const x of pedidos) {
    const i = resto.find((y) => y.codigo === x.idioma);
    if (!i || !m.zip || !(i.audio || i.video)) throw new Error('Ese idioma no tiene audio en la entrega');
    nuevos.push({ canal: revisarCanal(x.canal), fecha: revisarFecha(q.modo, x.cuando ?? q.cuando), datos: {
      ...comun, ...revisarTextos({ titulo: x.titulo, descripcion: x.descripcion, etiquetas: i.textos?.etiquetas ?? [] }, ` en ${i.nombre.toLowerCase()}`), idioma: i.codigo, ...subs([i]), traducciones: {},
      doblaje: { zip: m.zip, zipFecha: Math.floor(fs.statSync(m.zip).mtimeMs), audio: i.audio, video: i.video, original: m.video, originalFecha: m.fecha },
    } });
  }
  // Sin esperas entre mirar y apuntar: dos pulsaciones seguidas no suben dos veces.
  for (const n of nuevos) if (db.prepare('SELECT 1 FROM publicaciones WHERE proyecto = ? AND formato = ? AND canal = ? AND idioma = ?').get(q.proyecto, m.formato, n.canal.id, n.datos.idioma)) throw new Error(`Este vídeo ya está en la lista de «${n.canal.nombre}». Míralo en «Por publicar»`);
  const ids = nuevos.map(() => crypto.randomUUID());
  if (mini) for (const id of ids) fs.copyFileSync(mini, rutaMiniatura(id));
  db.transaction(() => nuevos.forEach((n, k) => db.prepare("INSERT INTO publicaciones (id, proyecto, canal, formato, estado, archivo, tam, fecha, datos, creado, idioma, modo, cuando) VALUES (?, ?, ?, ?, 'cola', ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(ids[k], q.proyecto, n.canal.id, m.formato, n.datos.doblaje ? rutaVideo(ids[k]) : m.video, n.datos.doblaje ? 0 : m.tam, n.datos.doblaje ? 0 : m.fecha, JSON.stringify(n.datos), ahora(), n.datos.idioma, n.fecha.modo, n.fecha.cuando)))();
  void subir();
  return ids;
}
/** Vídeo doblado, solo mientras se sube. */
const rutaVideo = (id: string) => path.join(CARPETA, `${id}.mp4`);
const rutaAudios = (id: string) => path.join(CARPETA, 'audios', id);
const rutaMiniatura = (id: string) => { fs.mkdirSync(CARPETA, { recursive: true }); return path.join(CARPETA, `${id}.jpg`); };

// ---- Lista
export function publicaciones() {
  return (db.prepare('SELECT * FROM publicaciones ORDER BY creado DESC').all() as Fila[]).map((f) => {
    const d = JSON.parse(f.datos) as Datos;
    return {
      id: f.id, proyecto: f.proyecto, canal: f.canal, formato: f.formato, estado: f.estado, mensaje: f.mensaje, avisos: d.avisos, titulo: d.titulo, creado: f.creado,
      idioma: idioma(f.idioma)?.nombre ?? f.idioma, doblado: !!d.doblaje, modo: f.modo, cuando: f.cuando, privacidad: f.privacidad, visto: f.visto,
      empezada: !!f.sesion || cortes.has(f.id), audios: Object.entries(d.audios ?? {}).map(([c, a]) => ({ codigo: c, nombre: idioma(c)?.nombre ?? c, archivo: nombreAudio(c, a.entrada), hecho: a.hecho })),
      progreso: f.video ? 100 : f.tam ? Math.floor((f.subido / f.tam) * 100) : 0, video: f.video, miniatura: fs.existsSync(rutaMiniatura(f.id)),
      subtitulos: { hechos: Object.values(d.subtitulos).filter((x) => x === 'hecha').length, total: Object.keys(d.subtitulos).length },
      incompleta: f.estado === 'lista' && [d.miniatura, ...Object.values(d.subtitulos)].includes('fallida'),
    };
  });
}
export const imagenDe = (id: string) => { const f = fila(id) && rutaMiniatura(id); return f && fs.existsSync(f) ? f : null; };
export const programados = (canal: string) => (db.prepare("SELECT COUNT(*) AS n FROM publicaciones WHERE canal = ? AND modo = 'fecha' AND cuando > ? AND COALESCE(privacidad, 'private') = 'private'").get(canal, Date.now()) as { n: number }).n;
/** Vídeos terminados y en qué canales están ya. */
export function listos() {
  const ya = db.prepare('SELECT proyecto, formato, canal FROM publicaciones').all() as Pick<Fila, 'proyecto' | 'formato' | 'canal'>[];
  return motor.proyectos().flatMap((p) => videosDe(p).map((v) => ({ proyecto: p.id, titulo: p.titulo, formato: v.formato, canales: ya.filter((x) => x.proyecto === p.id && x.formato === v.formato).map((x) => x.canal) })));
}
export const subiendo = (proyecto: string) => !!db.prepare("SELECT 1 FROM publicaciones WHERE proyecto = ? AND estado IN ('cola', 'subiendo')").get(proyecto);

export function reintentar(id: string) {
  const f = fila(id);
  if (!f) throw new Error('Esa subida ya no está en la lista');
  const d = JSON.parse(f.datos) as Datos;
  if (f.estado !== 'error' && f.estado !== 'lista') return;
  if (d.miniatura === 'fallida') d.miniatura = 'pendiente';
  for (const [c, x] of Object.entries(d.subtitulos)) if (x === 'fallida') d.subtitulos[c] = 'pendiente';
  d.avisos = [];
  poner(id, { estado: f.video ? 'procesando' : 'cola', mensaje: null, intentos: 0, hasta: null, datos: JSON.stringify(d) });
  void subir(); void acabar();
}
/** Cancela lo que no haya llegado a YouTube y lo quita de la lista. No toca los vídeos que ya están en el canal. */
export function quitar(id: string) {
  if (!fila(id)) throw new Error('Esa subida ya no está en la lista');
  db.prepare('DELETE FROM publicaciones WHERE id = ?').run(id);
  cortes.get(id)?.abort();
  for (const x of [rutaMiniatura(id), rutaVideo(id), rutaAudios(id)]) try { fs.rmSync(x, { recursive: true, force: true }); } catch { /* ffmpeg aún lo usa: lo borra «unir» */ }
}
/** Las de canales que ya no están conectados se olvidan con ellos. */
export function limpiar() {
  for (const { id } of db.prepare('SELECT id FROM publicaciones WHERE canal NOT IN (SELECT id FROM canales)').all() as { id: string }[]) quitar(id);
}

// ---- Fecha
const PASADA = 'La fecha llegó antes de poder subirlo. Elige otra fecha';
const estadoEn = async (canal: string, videos: string[], corte?: AbortSignal): Promise<any[]> =>
  (await pedir(`${GOOGLE.api}/videos?part=status,snippet&id=${videos.map(encodeURIComponent).join(',')}`, { headers: { authorization: `Bearer ${await acceso(canal)}` } }, corte)).items ?? [];
/** Pone o quita la fecha de un vídeo que ya está en YouTube, o lo deja en oculto. YouTube solo admite fecha en privado: uno oculto pasa a privado a la vez. videos.update borra lo que no se le manda: se repite lo que tenía. */
async function fijar(f: Fila, modo: Modo, cuando: number | null, corte?: AbortSignal) {
  const s = (await estadoEn(f.canal, [f.video!], corte))[0]?.status, d = JSON.parse(f.datos) as Datos;
  if (!s) throw new Fallo('El vídeo ya no está en YouTube');
  if (s.privacyStatus === 'public') { poner(f.id, { privacidad: s.privacyStatus, visto: Date.now() }); throw new Fallo('Este vídeo ya está publicado: la fecha no se puede cambiar'); }
  const seguir = Object.fromEntries(['license', 'embeddable', 'publicStatsViewable'].filter((k) => s[k] !== undefined).map((k) => [k, s[k]]));
  await pedir(`${GOOGLE.api}/videos?part=status`, {
    method: 'PUT', headers: { authorization: `Bearer ${await acceso(f.canal)}`, 'content-type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ id: f.video, status: { ...seguir, privacyStatus: visible(modo), selfDeclaredMadeForKids: s.selfDeclaredMadeForKids ?? d.ninos, containsSyntheticMedia: s.containsSyntheticMedia ?? d.sintetico, ...(cuando ? { publishAt: new Date(cuando).toISOString() } : {}) } }),
  }, corte);
}
/** Cambia la fecha y, si aún no empezó a subir, el canal. */
export async function cambiar(id: string, q: { modo: Modo; cuando?: number | null; canal?: string }) {
  const f = fila(id);
  if (!f) throw new Error('Esa subida ya no está en la lista');
  let { modo, cuando } = revisarFecha(q.modo, q.cuando);
  const otro = q.canal && q.canal !== f.canal ? revisarCanal(q.canal) : null;
  if (f.video) {
    if (otro) throw new Error('El vídeo ya está en YouTube: no se puede pasar a otro canal');
    if (modo === 'pronto' && f.estado === 'lista') { modo = 'fecha'; cuando = Date.now() + 3_600_000; }
    try { await fijar(f, modo, cuando); } catch (e) { throw e instanceof ErrorGoogle && MOTIVOS[e.codigo] ? new Error(MOTIVOS[e.codigo]) : e; }
    poner(id, { modo, cuando, privacidad: visible(modo), visto: Date.now() });
    return;
  }
  // La fecha viaja al empezar la subida.
  if (f.sesion || cortes.has(id)) throw new Error('Se está subiendo. Podrás cambiarlo en cuanto termine');
  if (otro && db.prepare('SELECT 1 FROM publicaciones WHERE proyecto = ? AND formato = ? AND canal = ? AND idioma = ?').get(f.proyecto, f.formato, otro.id, f.idioma)) throw new Error(`Este vídeo ya está en la lista de «${otro.nombre}»`);
  poner(id, { modo, cuando, ...(otro ? { canal: otro.id } : {}) });
  if (f.estado === 'error' && f.mensaje === PASADA) reintentar(id);
}

let mirado = 0;
/** Pone al día lo que se ve de cada vídeo: publicado, con otra fecha puesta en YouTube Studio o borrado. Cuesta 1 unidad por cada 50. */
export async function sincronizar(cada = 5 * 60_000) {
  if (Date.now() - mirado < cada) return;
  mirado = Date.now();
  for (const c of canales()) {
    const filas = c.estado === 'conectado' ? db.prepare("SELECT * FROM publicaciones WHERE canal = ? AND video IS NOT NULL AND modo <> 'pronto'").all(c.id) as Fila[] : [];
    for (let i = 0; i < filas.length; i += 50) {
      const grupo = filas.slice(i, i + 50);
      const hay = await estadoEn(c.id, grupo.map((f) => f.video!)).catch(() => null);
      if (!hay) break; // sin internet o sin permiso: se mira la próxima vez
      for (const f of grupo) {
        const v = hay.find((x) => x.id === f.video), visto = v?.status.privacyStatus, prevista = Date.parse(v?.status.publishAt ?? '');
        const x = !v ? {} : visto === 'unlisted' ? { modo: 'oculto', cuando: null } : visto === 'public' ? { modo: 'fecha', cuando: Date.parse(v.snippet?.publishedAt) || f.cuando } : prevista ? { modo: 'fecha', cuando: prevista } : f.modo === 'oculto' || (f.cuando && f.cuando > Date.now()) ? { modo: 'privado', cuando: null } : {};
        const n = { modo: f.modo, cuando: f.cuando, ...x };
        // Si la persona cambió la fecha mientras se preguntaba, vale la suya.
        db.prepare('UPDATE publicaciones SET modo = ?, cuando = ?, privacidad = ?, visto = ? WHERE id = ? AND modo = ? AND cuando IS ?').run(n.modo, n.cuando, v ? v.status.privacyStatus : 'borrado', Date.now(), f.id, f.modo, f.cuando);
      }
    }
  }
}

// ---- Audios a mano (un solo vídeo)
const nombreAudio = (c: string, entrada: string) => `${(idioma(c)?.carpeta ?? c).replace(/^\d+_/, '').toLowerCase()}_audio${path.extname(entrada)}`;
/** Deja los audios en una carpeta, con nombres claros, para añadirlos en YouTube Studio. */
export async function carpetaAudios(id: string): Promise<string> {
  const f = fila(id), audios = f && (JSON.parse(f.datos) as Datos).audios, dir = rutaAudios(id);
  if (!audios || !Object.keys(audios).length) throw new Error('Este vídeo no tiene audios doblados');
  fs.mkdirSync(dir, { recursive: true });
  for (const [c, a] of Object.entries(audios)) {
    const destino = path.join(dir, nombreAudio(c, a.entrada));
    if (fs.existsSync(destino)) continue;
    if (!fs.existsSync(a.zip)) throw new Error('La entrega del vídeo ya no está en este equipo');
    await sacarDeZip(a.zip, a.entrada, `${destino}.parte`);
    fs.renameSync(`${destino}.parte`, destino);
  }
  return dir;
}
export function marcarAudio(id: string, codigo: string, hecho: boolean) {
  const f = fila(id), d = f && JSON.parse(f.datos) as Datos;
  if (!d?.audios || !Object.hasOwn(d.audios, codigo)) throw new Error('Ese audio no está en la lista');
  d.audios[codigo].hecho = hecho;
  poner(id, { datos: JSON.stringify(d) });
  if (Object.values(d.audios).every((x) => x.hecho)) fs.rmSync(rutaAudios(id), { recursive: true, force: true });
}

// ---- Trabajo
const cortes = new Map<string, AbortController>();

/** Google renueva los límites diarios a medianoche en California. */
export function mananaEnGoogle(t = Date.now()): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return t + 86_400_000 - (p.hour * 3600 + p.minute * 60 + p.second) * 1000 + 5 * 60_000;
}

function tratar(id: string, e: unknown) {
  const f = fila(id);
  if (!f) return; // se quitó de la lista
  if (e instanceof ErrorGoogle) {
    if (/^(quotaExceeded|dailyLimitExceeded)$/.test(e.codigo)) return poner(id, { hasta: mananaEnGoogle(), mensaje: 'Umbra llegó al límite diario de YouTube. Sigue sola mañana, con este equipo encendido.' });
    const caducado = e.estado === 401 && f.intentos < 3;
    if (caducado) olvidarAcceso(f.canal);
    if (caducado || e.estado === 0 || e.estado >= 500 || e.estado === 429 || /ratelimit/i.test(e.codigo)) {
      return poner(id, { intentos: f.intentos + 1, hasta: Date.now() + Math.min(2 ** f.intentos, 60) * 1000 * RITMO, mensaje: 'YouTube no responde. Se vuelve a intentar solo.' });
    }
  }
  const motivo = e instanceof ErrorGoogle ? MOTIVOS[e.codigo] ?? e.message : e instanceof Error ? e.message : String(e);
  poner(id, { estado: 'error', mensaje: motivo, hasta: null });
}
const MOTIVOS: Record<string, string> = {
  uploadLimitExceeded: 'El canal llegó a su límite diario de subidas en YouTube. Inténtalo mañana.',
  invalidPublishAt: 'YouTube no deja ponerle fecha a este vídeo: solo se puede si nunca ha sido público.',
  invalidTitle: 'YouTube no acepta el título.', invalidDescription: 'YouTube no acepta la descripción.', invalidTags: 'YouTube no acepta las etiquetas.',
  forbidden: 'YouTube no permite esta operación en el canal. Mira en YouTube Studio si tiene algún aviso.',
};

/** Atiende de una en una las que estén en esos estados; las que esperan (sin internet, límite diario) no estorban a las demás. */
function carril(estados: string, paso: (f: Fila) => Promise<void>) {
  let ocupado = false, reloj: NodeJS.Timeout | undefined;
  return async function girar() {
    if (ocupado || parado()) return;
    ocupado = true;
    clearTimeout(reloj);
    try {
      while (!parado()) {
        const f = db.prepare(`SELECT * FROM publicaciones WHERE estado IN (${estados}) AND (hasta IS NULL OR hasta <= ?) ORDER BY hasta, creado LIMIT 1`).get(Date.now()) as Fila | undefined;
        if (!f) break;
        try { await paso(f); } catch (e) { if (!parado()) tratar(f.id, e); } finally { cortes.delete(f.id); }
      }
    } finally { ocupado = false; }
    const { t } = db.prepare(`SELECT MIN(hasta) AS t FROM publicaciones WHERE estado IN (${estados})`).get() as { t: number | null };
    if (t) reloj = setTimeout(() => void girar(), Math.min(Math.max(t - Date.now(), 10), 3_600_000));
  };
}

/** Un vídeo por idioma: la imagen del original con el audio doblado, sin recodificarla; o el vídeo ya doblado de la entrega. */
async function unir(f: Fila) {
  const { doblaje: x } = JSON.parse(f.datos) as Datos, corte = new AbortController();
  cortes.set(f.id, corte);
  poner(f.id, { estado: 'subiendo', mensaje: 'Preparando el vídeo en su idioma…' });
  const igual = (ruta: string, fecha: number) => fs.existsSync(ruta) && Math.floor(fs.statSync(ruta).mtimeMs) === fecha;
  if (!x || !igual(x.zip, x.zipFecha) || !igual(x.original, x.originalFecha)) throw new Fallo('El vídeo cambió o ya no está en este equipo. Quítalo de la lista y publícalo otra vez');
  const audio = `${f.archivo}${path.extname(x.audio ?? '')}`;
  try {
    if (x.video) await sacarDeZip(x.zip, x.video, f.archivo);
    else {
      await sacarDeZip(x.zip, x.audio!, audio);
      const r = await ejecutar('ffmpeg', ['-y', '-v', 'error', '-i', x.original, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', ...(x.audio!.endsWith('.m4a') ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000']), '-movflags', '+faststart', f.archivo], { timeoutMs: 30 * 60_000 });
      if (r.codigo !== 0) throw new Fallo('No se pudo unir el vídeo con su audio');
    }
    if (corte.signal.aborted) throw new Fallo('Cancelada');
  } catch (e) { fs.rmSync(f.archivo, { force: true }); throw e; } finally { if (x.audio) fs.rmSync(audio, { force: true }); }
  const st = fs.statSync(f.archivo);
  poner(f.id, { tam: st.size, fecha: Math.floor(st.mtimeMs), mensaje: null });
}

const subir = carril("'cola', 'subiendo'", async (f) => {
  if (f.modo === 'fecha' && f.cuando! <= Date.now() && !f.cerrando) { poner(f.id, { sesion: null, subido: 0 }); throw new Fallo(PASADA); } // con la fecha pasada, YouTube lo publicaría al instante
  if (!f.tam) return unir(f);
  const st = fs.existsSync(f.archivo) ? fs.statSync(f.archivo) : null;
  if (!st || st.size !== f.tam || Math.floor(st.mtimeMs) !== f.fecha) throw new Fallo('El vídeo cambió o ya no está en este equipo. Quítalo de la lista y publícalo otra vez');
  const corte = new AbortController();
  cortes.set(f.id, corte);
  poner(f.id, { estado: 'subiendo' });
  const llamar = async (url: string, init: RequestInit) => {
    const token = await acceso(f.canal);
    return respuesta(url, { ...init, headers: { ...init.headers as Record<string, string>, authorization: `Bearer ${token}` } }, 15 * 60_000, corte.signal);
  };
  /** 308 = faltan trozos; «Range» dice hasta dónde llegó. */
  const leer = async (r: Response): Promise<{ video: string } | { desde: number }> => {
    if (r.status === 308) return { desde: Number(r.headers.get('range')?.match(/-(\d+)$/)?.[1] ?? -1) + 1 };
    if (!r.ok) throw await ErrorGoogle.de(r);
    const { id } = await r.json() as { id?: string };
    if (!id) throw new Fallo('YouTube no confirmó el vídeo. Mira en YouTube Studio si ya está antes de reintentar');
    return { video: id };
  };
  let uri = f.sesion && await descifrar(f.sesion), va: { video: string } | { desde: number } = { desde: 0 };
  if (uri) {
    const r = await llamar(uri, { method: 'PUT', headers: { 'content-range': `bytes */${f.tam}` } });
    if (r.status === 404 || r.status === 410) {
      poner(f.id, { sesion: null, subido: 0, cerrando: 0 });
      // El último trozo salió, pero nadie confirmó: repetirlo a ciegas podría duplicar el vídeo.
      if (f.cerrando) throw new Fallo('YouTube no confirmó si el vídeo llegó entero. Mira en YouTube Studio si ya está. Si no está, pulsa «Reintentar»');
      return;
    }
    va = await leer(r);
  } else {
    const d = JSON.parse(f.datos) as Datos, hay = Object.keys(d.traducciones).length > 0;
    const r = await llamar(`${GOOGLE.subida}/videos?uploadType=resumable&part=snippet,status${hay ? ',localizations' : ''}`, {
      method: 'POST', headers: { 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-length': String(f.tam), 'x-upload-content-type': 'video/mp4' },
      body: JSON.stringify({
        snippet: { title: d.titulo, description: d.descripcion, tags: d.etiquetas, defaultLanguage: d.idioma, ...(d.hablado ? { defaultAudioLanguage: d.idioma } : {}) },
        status: { privacyStatus: visible(f.modo), ...(f.modo === 'fecha' ? { publishAt: new Date(f.cuando!).toISOString() } : {}), selfDeclaredMadeForKids: d.ninos, containsSyntheticMedia: d.sintetico },
        ...(hay ? { localizations: d.traducciones } : {}),
      }),
    });
    if (!r.ok) throw await ErrorGoogle.de(r);
    uri = r.headers.get('location');
    if (!uri) throw new Fallo('YouTube no aceptó empezar la subida');
    poner(f.id, { sesion: await cifrar(uri), subido: 0, cerrando: 0 });
  }
  const archivo = await fs.promises.open(f.archivo, 'r');
  try {
    while ('desde' in va) {
      const { desde } = va, n = Math.min(TROZO, f.tam - desde), b = Buffer.alloc(n);
      if (desde + n === f.tam) poner(f.id, { cerrando: 1 });
      await archivo.read(b, 0, n, desde);
      va = await leer(await llamar(uri, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-range': `bytes ${desde}-${f.tam - 1 < desde + n - 1 ? f.tam - 1 : desde + n - 1}/${f.tam}` }, body: b }));
      if ('desde' in va) poner(f.id, { subido: va.desde, mensaje: null, ...(va.desde > desde ? { intentos: 0 } : {}) });
    }
  } finally { await archivo.close(); }
  poner(f.id, { estado: 'procesando', video: va.video, subido: f.tam, sesion: null, cerrando: 0, intentos: 0, mensaje: null, hasta: Date.now() + 5000 * RITMO });
  fs.rmSync(rutaVideo(f.id), { force: true });
  void acabar();
});

// Sin permiso se corta la subida donde vaya; al volver, sigue desde ahí.
enganchar(() => { for (const x of cortes.values()) x.abort(); }, () => { void subir(); void acabar(); });

const RECHAZOS: Record<string, string> = { duplicate: 'está repetido', length: 'dura más de lo que permite el canal', copyright: 'tiene contenido con derechos de otra persona', claim: 'tiene contenido con derechos de otra persona', codec: 'no pudo leer el formato', conversion: 'no pudo convertirlo', invalidFile: 'no pudo leer el archivo', emptyFile: 'llegó vacío' };

/** Espera a que YouTube procese el vídeo (antes, la miniatura de un Short puede no aplicarse) y pone lo que falta. */
const acabar = carril("'procesando'", async (f) => {
  const corte = new AbortController();
  cortes.set(f.id, corte);
  const auth = { authorization: `Bearer ${await acceso(f.canal)}` };
  const v = (await pedir(`${GOOGLE.api}/videos?part=processingDetails,status&id=${encodeURIComponent(f.video!)}`, { headers: auth })).items?.[0];
  const { uploadStatus: s, failureReason, rejectionReason } = v?.status ?? {}, proceso = v?.processingDetails?.processingStatus;
  if (v ? ['failed', 'rejected', 'deleted'].includes(s) || ['failed', 'terminated'].includes(proceso) : Date.now() - Date.parse(f.creado) > 86_400_000) {
    const motivo = RECHAZOS[rejectionReason ?? failureReason];
    throw new Fallo(v ? `YouTube no aceptó el vídeo${motivo ? `: ${motivo}` : ''}. Míralo en YouTube Studio` : 'El vídeo ya no está en YouTube');
  }
  if (!v || (proceso ? proceso !== 'succeeded' : s !== 'processed')) return poner(f.id, { intentos: 0, mensaje: null, hasta: Date.now() + 30_000 * RITMO });
  if (fila(f.id)?.modo === 'pronto') { // la hora de margen deja sitio a la miniatura y los subtítulos
    const cuando = Date.now() + 3_600_000;
    await fijar(f, 'fecha', cuando, corte.signal);
    poner(f.id, { modo: 'fecha', cuando, privacidad: 'private', visto: Date.now() });
  }
  const d = JSON.parse(fila(f.id)?.datos ?? f.datos) as Datos;
  /** Cada parte se apunta al acabar. Lo que se arregla esperando sale de aquí y vuelve; lo demás queda como aviso. */
  const parte = async (hacer: () => Promise<unknown>, apuntar: (x: Parte) => void, aviso: string) => {
    try { await hacer(); apuntar('hecha'); } catch (e) {
      if (corte.signal.aborted || !(e instanceof ErrorGoogle) || e.estado === 401 || e.estado === 0 || e.estado >= 500 || e.estado === 429 || /quota|ratelimit|dailyLimit/i.test(e.codigo)) throw e;
      apuntar('fallida'); d.avisos.push(aviso);
    }
    const audios = (JSON.parse(fila(f.id)?.datos ?? f.datos) as Datos).audios; // se pueden marcar mientras tanto
    poner(f.id, { datos: JSON.stringify({ ...d, audios }), intentos: 0 });
  };
  if (d.miniatura === 'pendiente') {
    await parte(async () => pedir(`${GOOGLE.subida}/thumbnails/set?videoId=${encodeURIComponent(f.video!)}`, { method: 'POST', headers: { ...auth, 'content-type': 'image/jpeg' }, body: fs.readFileSync(rutaMiniatura(f.id)) }, corte.signal),
      (x) => { d.miniatura = x; }, 'YouTube no aceptó la miniatura. Suele pasar si el canal no tiene el teléfono verificado (youtube.com/verify).');
  }
  for (const [c, x] of Object.entries(d.subtitulos)) {
    if (x !== 'pendiente') continue;
    const sep = `umbra-${crypto.randomUUID()}`;
    await parte(async () => pedir(`${GOOGLE.subida}/captions?uploadType=multipart&part=snippet`, {
      method: 'POST', headers: { ...auth, 'content-type': `multipart/related; boundary=${sep}` },
      body: `--${sep}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ snippet: { videoId: f.video, language: c, name: '' } })}\r\n--${sep}\r\nContent-Type: application/octet-stream\r\n\r\n${d.srt[c]}\r\n--${sep}--`,
    }, corte.signal).catch((e) => { if (!(e instanceof ErrorGoogle && e.codigo === 'captionExists')) throw e; }), // un intento anterior sí llegó
    (y) => { d.subtitulos[c] = y; }, `No se pudieron poner los subtítulos en «${c}».`);
  }
  poner(f.id, { estado: 'lista', mensaje: null, hasta: null, intentos: 0 });
});

/** Al abrir Umbra: sigue con lo que quedó a medias. */
export function iniciarSubidas() {
  limpiar(); void subir(); void acabar(); void sincronizar();
  setInterval(() => { void sincronizar(); void revisar(); }, 6 * 3_600_000).unref();
  // Cuando llega la hora de un vídeo, se mira si YouTube ya lo publicó: así sale el aviso.
  setInterval(() => {
    const t = Date.now();
    if (db.prepare("SELECT 1 FROM publicaciones WHERE video IS NOT NULL AND modo = 'fecha' AND cuando BETWEEN ? AND ? AND COALESCE(privacidad, 'private') = 'private'").get(t - 3 * 3_600_000, t - 60_000)) void sincronizar();
  }, 60_000).unref();
}
