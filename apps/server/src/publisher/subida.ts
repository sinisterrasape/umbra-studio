// Sube a YouTube los vídeos terminados, siempre en privado: vídeo por trozos (si se corta, sigue donde iba y nunca lo
// duplica), espera a que YouTube lo procese, miniatura y subtítulos. Todo se apunta en la base: si Umbra se cierra, continúa.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.js';
import { ahora } from '../util.js';
import { acceso, canales, ErrorGoogle, GOOGLE, olvidarAcceso, pedir, respuesta } from './canales.js';
import { cifrar, descifrar } from './cofre.js';
import { CARPETA, material, miniatura, miniaturas, videosDe, type Formato } from './material.js';
import * as motor from '../proyectos/motor.js';

type Parte = 'pendiente' | 'hecha' | 'fallida';
interface Datos {
  titulo: string; descripcion: string; etiquetas: string[]; idioma: string; hablado: boolean; ninos: boolean; sintetico: boolean;
  traducciones: Record<string, { title: string; description: string }>;
  srt: Record<string, string>;
  miniatura: Parte | null; subtitulos: Record<string, Parte>; avisos: string[];
}
interface Fila {
  id: string; proyecto: string; canal: string; formato: Formato; estado: 'cola' | 'subiendo' | 'procesando' | 'lista' | 'error'; mensaje: string | null;
  archivo: string; tam: number; fecha: number; subido: number; sesion: string | null; cerrando: number; video: string | null;
  datos: string; intentos: number; hasta: number | null; creado: string;
}
db.exec(`CREATE TABLE IF NOT EXISTS publicaciones (
  id TEXT PRIMARY KEY, proyecto TEXT NOT NULL, canal TEXT NOT NULL, formato TEXT NOT NULL, estado TEXT NOT NULL, mensaje TEXT,
  archivo TEXT NOT NULL, tam INTEGER NOT NULL, fecha INTEGER NOT NULL, subido INTEGER NOT NULL DEFAULT 0, sesion TEXT, cerrando INTEGER NOT NULL DEFAULT 0,
  video TEXT, datos TEXT NOT NULL, intentos INTEGER NOT NULL DEFAULT 0, hasta INTEGER, creado TEXT NOT NULL
)`);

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
export interface Peticion { proyecto: string; formato: string; canal: string; titulo: string; descripcion: string; etiquetas: string[]; miniatura: string | null; ninos: boolean; sintetico: boolean; derechos: boolean }
const letras = (s: string) => [...s].length;
/** YouTube cuenta las comas, y dos comillas en las etiquetas con espacios. */
export const largoEtiquetas = (xs: string[]) => xs.reduce((n, x) => n + letras(x) + (/\s/.test(x) ? 2 : 0), Math.max(0, xs.length - 1));
const recortar = (s: string, n: number) => { const t = s.replace(/[<>]/g, '').trim(); return letras(t) <= n ? t : `${[...t].slice(0, n - 1).join('').trimEnd()}…`; };

export async function publicar(q: Peticion): Promise<string> {
  const titulo = String(q.titulo ?? '').trim(), descripcion = String(q.descripcion ?? '').trim();
  const etiquetas = [...new Set((Array.isArray(q.etiquetas) ? q.etiquetas : []).map((x) => String(x).replace(/[<>,]/g, '').trim()).filter(Boolean))];
  if (q.derechos !== true) throw new Error('Confirma que tienes los derechos para publicar este vídeo');
  if (typeof q.ninos !== 'boolean' || typeof q.sintetico !== 'boolean') throw new Error('Responde a las dos preguntas sobre el contenido');
  if (!titulo) throw new Error('Falta el título');
  if (letras(titulo) > 100) throw new Error('El título no puede pasar de 100 caracteres');
  if (letras(descripcion) > 5000) throw new Error('La descripción no puede pasar de 5000 caracteres');
  if (/[<>]/.test(titulo + descripcion)) throw new Error('YouTube no admite los signos < y > en el título ni en la descripción');
  if (largoEtiquetas(etiquetas) > 500) throw new Error('Las etiquetas no pueden pasar de 500 caracteres en total');
  const canal = canales().find((c) => c.id === q.canal);
  if (canal?.estado !== 'conectado') throw new Error(canal ? `Hay que volver a conectar «${canal.nombre}»` : 'Elige un canal conectado');
  const m = await material(q.proyecto, q.formato);
  if (q.miniatura) await miniaturas(q.proyecto, m);
  const mini = q.miniatura ? miniatura(q.proyecto, m.formato, q.miniatura) : null;
  if (q.miniatura && !mini) throw new Error('Esa miniatura ya no está: elige otra');
  const [propio, ...otros] = m.idiomas;
  const datos: Datos = {
    titulo, descripcion, etiquetas, idioma: propio.codigo, hablado: m.hablado, ninos: q.ninos, sintetico: q.sintetico,
    traducciones: Object.fromEntries(otros.flatMap((i) => (i.textos ? [[i.codigo, { title: recortar(i.textos.titulo, 100), description: recortar(i.textos.descripcion, 5000) }]] : []))),
    srt: Object.fromEntries(m.idiomas.flatMap((i) => (i.srt ? [[i.codigo, i.srt]] : []))),
    miniatura: mini ? 'pendiente' : null, subtitulos: Object.fromEntries(m.idiomas.flatMap((i) => (i.srt ? [[i.codigo, 'pendiente' as const]] : []))), avisos: [],
  };
  // Sin esperas entre mirar y apuntar: dos pulsaciones seguidas no suben dos veces.
  if (db.prepare('SELECT 1 FROM publicaciones WHERE proyecto = ? AND formato = ? AND canal = ?').get(q.proyecto, m.formato, canal.id)) throw new Error(`Este vídeo ya está en la lista de «${canal.nombre}». Míralo en «Por publicar»`);
  const id = crypto.randomUUID();
  if (mini) fs.copyFileSync(mini, rutaMiniatura(id));
  db.prepare("INSERT INTO publicaciones (id, proyecto, canal, formato, estado, archivo, tam, fecha, datos, creado) VALUES (?, ?, ?, ?, 'cola', ?, ?, ?, ?, ?)")
    .run(id, q.proyecto, canal.id, m.formato, m.video, m.tam, m.fecha, JSON.stringify(datos), ahora());
  void subir();
  return id;
}
const rutaMiniatura = (id: string) => { fs.mkdirSync(CARPETA, { recursive: true }); return path.join(CARPETA, `${id}.jpg`); };

// ---- Lista
export function publicaciones() {
  return (db.prepare('SELECT * FROM publicaciones ORDER BY creado DESC').all() as Fila[]).map((f) => {
    const d = JSON.parse(f.datos) as Datos;
    return {
      id: f.id, proyecto: f.proyecto, canal: f.canal, formato: f.formato, estado: f.estado, mensaje: f.mensaje, avisos: d.avisos, titulo: d.titulo, creado: f.creado,
      progreso: f.video ? 100 : Math.floor((f.subido / f.tam) * 100), video: f.video, miniatura: fs.existsSync(rutaMiniatura(f.id)),
      subtitulos: { hechos: Object.values(d.subtitulos).filter((x) => x === 'hecha').length, total: Object.keys(d.subtitulos).length },
      incompleta: f.estado === 'lista' && [d.miniatura, ...Object.values(d.subtitulos)].includes('fallida'),
    };
  });
}
export const imagenDe = (id: string) => { const f = fila(id) && rutaMiniatura(id); return f && fs.existsSync(f) ? f : null; };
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
  fs.rmSync(rutaMiniatura(id), { force: true });
}
/** Las de canales que ya no están conectados se olvidan con ellos. */
export function limpiar() {
  for (const { id } of db.prepare('SELECT id FROM publicaciones WHERE canal NOT IN (SELECT id FROM canales)').all() as { id: string }[]) quitar(id);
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
  invalidTitle: 'YouTube no acepta el título.', invalidDescription: 'YouTube no acepta la descripción.', invalidTags: 'YouTube no acepta las etiquetas.',
  forbidden: 'YouTube no permite esta operación en el canal. Mira en YouTube Studio si tiene algún aviso.',
};

/** Atiende de una en una las que estén en esos estados; las que esperan (sin internet, límite diario) no estorban a las demás. */
function carril(estados: string, paso: (f: Fila) => Promise<void>) {
  let ocupado = false, reloj: NodeJS.Timeout | undefined;
  return async function girar() {
    if (ocupado) return;
    ocupado = true;
    clearTimeout(reloj);
    try {
      for (;;) {
        const f = db.prepare(`SELECT * FROM publicaciones WHERE estado IN (${estados}) AND (hasta IS NULL OR hasta <= ?) ORDER BY hasta, creado LIMIT 1`).get(Date.now()) as Fila | undefined;
        if (!f) break;
        try { await paso(f); } catch (e) { tratar(f.id, e); } finally { cortes.delete(f.id); }
      }
    } finally { ocupado = false; }
    const { t } = db.prepare(`SELECT MIN(hasta) AS t FROM publicaciones WHERE estado IN (${estados})`).get() as { t: number | null };
    if (t) reloj = setTimeout(() => void girar(), Math.min(Math.max(t - Date.now(), 10), 3_600_000));
  };
}

const subir = carril("'cola', 'subiendo'", async (f) => {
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
        status: { privacyStatus: 'private', selfDeclaredMadeForKids: d.ninos, containsSyntheticMedia: d.sintetico },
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
  void acabar();
});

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
  const d = JSON.parse(f.datos) as Datos;
  /** Cada parte se apunta al acabar. Lo que se arregla esperando sale de aquí y vuelve; lo demás queda como aviso. */
  const parte = async (hacer: () => Promise<unknown>, apuntar: (x: Parte) => void, aviso: string) => {
    try { await hacer(); apuntar('hecha'); } catch (e) {
      if (corte.signal.aborted || !(e instanceof ErrorGoogle) || e.estado === 401 || e.estado === 0 || e.estado >= 500 || e.estado === 429 || /quota|ratelimit|dailyLimit/i.test(e.codigo)) throw e;
      apuntar('fallida'); d.avisos.push(aviso);
    }
    poner(f.id, { datos: JSON.stringify(d), intentos: 0 });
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
export function iniciarSubidas() { limpiar(); void subir(); void acabar(); }
