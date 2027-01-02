// Dora, la limpieza de Umbra. Es un programa, no una IA: no gasta suscripción.
// Sola borra restos temporales de Umbra con más de 7 días y lo que lleva 7 días en su papelera. Lo demás lo propone y espera.
// Nunca llega una ruta de fuera: la interfaz manda el nombre de una propuesta y aquí se vuelve a comprobar todo antes de tocarla.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { DATOS_DIR, ESTILOS_DIR, PROYECTOS_DIR } from '../config.js';
import { db } from '../db.js';
import { estilo } from '../estilos/cargador.js';
import { estadoCola } from '../jobs/cola.js';
import { carpetaSeguraDeProyecto, tamano } from '../proyectos/borrado.js';
import { nombreDe } from '../oficina/equipo.js';
import { algunoTrabajando, fases, proyectos, reservar, trabajando, type Proyecto } from '../proyectos/motor.js';
import { subiendo } from '../publisher/subida.js';
import { ahora } from '../util.js';

const DIA = 86_400_000;
export const DIAS = 7, DIAS_PARADO = 30, POCO_GB = 10;
const TEMPORALES = process.env.PLATAFORMA_TEMP ?? os.tmpdir();
const PAPELERA = path.join(DATOS_DIR, 'papelera'), LIBRETA = path.join(DATOS_DIR, 'dora.json');
/** Lo que Umbra deja en la carpeta temporal del equipo: gemini_api.mjs, tempfile de Python («umbra-» y 8 letras) y sus pruebas. */
const MIO = /^umbra-(?:[a-z0-9_]{8}|(?:gemini|editor|externo|puerta)-[A-Za-z0-9]{6})$/;

export interface Propuesta { id: string; nombre: string; que: string; enlace?: string; bytes: number | null }
interface Candidata extends Omit<Propuesta, 'bytes'> { ruta: string; raiz: string; proyecto?: string }
export interface EnPapelera { id: string; nombre: string; ruta: string; bytes: number; fecha: string }
interface Apunte { fecha: string; texto: string; bytes: number; sola: boolean }
interface Medida { nombre: string; grupo: 'videos' | 'programas' | 'datos'; bytes: number; enlace?: string }
interface Libreta { ultima: string | null; medido: string | null; medidas: Medida[]; pesos: Record<string, number>; historial: Apunte[] }

const leerJson = <T,>(f: string): T | null => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return null; } };
const libreta: Libreta = { ultima: null, medido: null, medidas: [], pesos: {}, historial: [], ...leerJson<Partial<Libreta>>(LIBRETA) };
function guardar() { fs.writeFileSync(`${LIBRETA}.nuevo`, JSON.stringify(libreta, null, 1)); fs.renameSync(`${LIBRETA}.nuevo`, LIBRETA); }
function apuntar(texto: string, bytes: number, sola: boolean) { libreta.historial = [{ fecha: ahora(), texto, bytes, sola }, ...libreta.historial].slice(0, 40); guardar(); }

// ---------- protecciones ----------
const igual = (a: string, b: string) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
/** La ruta existe, cuelga de «raiz», no es un enlace y ningún enlace del camino la lleva a otro sitio. */
export function segura(ruta: string, raiz: string): string {
  const r = path.resolve(ruta), b = path.resolve(raiz), rel = path.relative(b, r);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Eso está fuera de las carpetas de Umbra: no se toca');
  if (!fs.existsSync(r)) throw new Error('Eso ya no está');
  if (fs.lstatSync(r).isSymbolicLink()) throw new Error('Es un enlace a otra carpeta: no se toca');
  if (!igual(fs.realpathSync.native(r), path.join(fs.realpathSync.native(b), rel))) throw new Error('Un enlace lleva a otra carpeta: no se toca');
  return r;
}
/** Con un vídeo en marcha no hay ronda: ni borra ni mide. */
const ocupado = () => algunoTrabajando() || Object.values(estadoCola().ocupados).some((n) => n > 0);
const PROGRAMA_ABIERTO = 'Algún programa lo está usando. Ciérralo y vuelve a intentarlo';
const quieto = (e: unknown) => (['EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'].includes((e as NodeJS.ErrnoException).code ?? '') ? new Error(PROGRAMA_ABIERTO) : (e as NodeJS.ErrnoException).code === 'EXDEV' ? new Error('Está en otro disco: no se puede guardar en la papelera') : e);
const borrar = (ruta: string) => fs.promises.rm(ruta, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
const nombres = (dir: string) => { try { return fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; } };

/** Cuánto pesa y cuándo se tocó por última vez. */
async function medir(ruta: string): Promise<{ bytes: number; ultimo: number }> {
  const s = await fs.promises.lstat(ruta), suyo = Math.max(s.mtimeMs, s.ctimeMs);
  if (!s.isDirectory()) return { bytes: s.isFile() ? s.size : 0, ultimo: suyo };
  const t = await tamano(ruta);
  return { bytes: t.bytes, ultimo: Math.max(suyo, t.ultimo) };
}

// ---------- lo que propone ----------
/** Restos conocidos de cuando se construyó Umbra. Lo que no está aquí no se propone, aunque no se reconozca. */
const RESTOS: [RegExp, string][] = [
  [/^pruebas$/, 'Vídeos y escenas de prueba de cuando se hicieron los Stickman en 3D. Umbra no los usa.'],
  [/^sonidos_anteriores$/, 'Los sonidos que se descartaron al renovar la biblioteca. Umbra usa los nuevos.'],
  [/^muestra-[\w-]+\.mp4$/, 'Un vídeo de muestra suelto. Umbra no lo usa.'],
  [/^ace-step-(instalacion|prueba)\.log$/, 'El registro de cuando se instaló el generador de música.'],
];
/** Piezas del editor: solo en los estilos del motor común (los otros parten del vídeo ya montado y no se podrían rehacer igual). */
const piezas = (p: Proyecto) => path.join(p.carpeta, 'trabajo/out/edicion');
function rehacibles(p: Proyecto, t: number): boolean {
  const e = estilo(p.estilo);
  if (p.estado !== 'terminado' || !e || e.editor || !e.plantilla?.replaceAll('\\', '/').endsWith('_comun/stickman/plantilla')) return false;
  if (trabajando(p.id) || subiendo(p.id) || fs.existsSync(path.join(p.carpeta, 'trabajo/edicion/antes'))) return false; // «antes»: hay un cambio de la IA que aún se puede deshacer
  if (!['video', 'short'].some((f) => fs.existsSync(path.join(p.carpeta, `trabajo/out/${f}_baja.mp4`)))) return false; // sin la prueba, el editor no ofrece prepararse otra vez
  return Math.max(...fases(p.id).map((f) => Date.parse(f.actualizado ?? p.creado))) < t - DIAS * DIA && nombres(piezas(p)).length > 0;
}
function candidatas(t = Date.now()): Candidata[] {
  const xs: Candidata[] = [], ps = proyectos();
  for (const p of ps) if (rehacibles(p, t)) xs.push({ id: `piezas:${p.id}`, nombre: `Piezas del editor de «${p.titulo}»`, que: 'El vídeo final, el ZIP y tus cambios se quedan. Si algún día lo vuelves a editar, Umbra tendrá que rehacer la prueba (unos minutos, sin gastar IA).', enlace: `#/p/${p.id}`, ruta: piezas(p), raiz: PROYECTOS_DIR, proyecto: p.id });
  const conFila = new Set(ps.map((p) => p.id.toLowerCase()));
  for (const d of nombres(PROYECTOS_DIR)) if (d.isDirectory() && !conFila.has(d.name.toLowerCase()) && fs.statSync(path.join(PROYECTOS_DIR, d.name)).mtimeMs < t - DIAS * DIA)
    xs.push({ id: `suelta:${d.name}`, nombre: `Carpeta «${d.name}»`, que: 'Está en la carpeta de proyectos, pero no es de ningún vídeo de Umbra. Mira dentro antes de quitarla.', ruta: path.join(PROYECTOS_DIR, d.name), raiz: PROYECTOS_DIR });
  for (const d of nombres(DATOS_DIR)) { const r = RESTOS.find(([re]) => re.test(d.name)); if (r) xs.push({ id: `resto:${d.name}`, nombre: d.name, que: r[1], ruta: path.join(DATOS_DIR, d.name), raiz: DATOS_DIR }); }
  for (const d of nombres(ESTILOS_DIR)) if (d.isDirectory() && !/^[_.]/.test(d.name) && !fs.existsSync(path.join(ESTILOS_DIR, d.name, 'estilo.json')))
    xs.push({ id: `estilo:${d.name}`, nombre: `Carpeta «${d.name}» de los estilos`, que: 'No tiene ficha de estilo, así que Umbra no la usa. Si es trabajo tuyo a medias, déjala.', ruta: path.join(ESTILOS_DIR, d.name), raiz: ESTILOS_DIR });
  return xs;
}
/** Cosas que conviene mirar y que Dora no toca. */
function avisos(t = Date.now()): { texto: string; enlace?: string }[] {
  const xs: { texto: string; enlace?: string }[] = [], d = disco();
  if (d && d.poco) xs.push({ texto: `Queda poco sitio en el disco: ${(d.libre / 1e9).toFixed(1)} GB. Un vídeo puede necesitar más de 1 GB.` });
  for (const p of proyectos()) {
    if (!fs.existsSync(p.carpeta)) { xs.push({ texto: `«${p.titulo}» sigue en la lista, pero su carpeta ya no está.`, enlace: `#/p/${p.id}` }); continue; }
    const dias = Math.floor((t - Math.max(...fases(p.id).map((f) => Date.parse(f.actualizado ?? p.creado)), Date.parse(p.creado))) / DIA);
    if (p.estado !== 'terminado' && !trabajando(p.id) && dias >= DIAS_PARADO) xs.push({ texto: `«${p.titulo}» lleva ${dias} días parado. Puedes seguirlo o borrarlo en Proyectos.`, enlace: `#/p/${p.id}` });
  }
  return xs;
}
export function disco(): { libre: number; total: number; poco: boolean } | null {
  try { const s = fs.statfsSync(PROYECTOS_DIR), libre = s.bavail * s.bsize; return { libre, total: s.blocks * s.bsize, poco: libre < Number(process.env.PLATAFORMA_POCO_GB ?? POCO_GB) * 1e9 }; } catch { return null; }
}

// ---------- papelera ----------
const ID = /^[0-9a-f]{12}$/;
export function papelera(): EnPapelera[] {
  return nombres(PAPELERA).filter((d) => d.isDirectory() && ID.test(d.name)).flatMap((d) => {
    const f = leerJson<Omit<EnPapelera, 'id'>>(path.join(PAPELERA, d.name, 'ficha.json'));
    return f && fs.existsSync(path.join(PAPELERA, d.name, 'cosa')) ? [{ id: d.name, nombre: f.nombre, ruta: f.ruta, bytes: f.bytes, fecha: f.fecha }] : [];
  }).sort((a, b) => b.fecha.localeCompare(a.fecha));
}
let haciendo: { texto: string; desde: string } | null = null;
async function solo<T>(texto: string, f: () => Promise<T>): Promise<T> {
  if (haciendo) throw new Error(`${nombreDe('limpieza')} ya está trabajando. Espera un momento`);
  haciendo = { texto, desde: ahora() };
  try { return await f(); } finally { haciendo = null; }
}
/** Lo que ocupa un vídeo cambia sin esperar a la próxima medida. */
function pesaDe(id: string | undefined, bytes: number) { const m = id && libreta.medidas.find((x) => x.enlace === `#/p/${id}`); if (m) m.bytes = Math.max(0, m.bytes + bytes); }
/** La persona ha dicho que sí a una propuesta: pasa a la papelera, donde está 7 días. */
export const quitar = (id: string, t = Date.now()) => solo('Guarda algo en la papelera', async () => {
  const c = candidatas(t).find((x) => x.id === id);
  if (!c) throw new Error('Eso ya no está entre las propuestas');
  if (c.proyecto) carpetaSeguraDeProyecto(proyectos().find((p) => p.id === c.proyecto)!); // la carpeta es la suya, y no un enlace
  const soltar = c.proyecto ? reservar(c.proyecto) : () => {};
  try {
    const ruta = segura(c.ruta, c.raiz), { bytes } = await medir(ruta), dir = path.join(PAPELERA, randomBytes(6).toString('hex'));
    if (c.proyecto && subiendo(c.proyecto)) throw new Error('Ese vídeo se está subiendo a YouTube. Espera a que termine');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'ficha.json'), JSON.stringify({ nombre: c.nombre, ruta, bytes, fecha: new Date(t).toISOString() }));
    try { await fs.promises.rename(ruta, path.join(dir, 'cosa')); } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw quieto(e); }
    pesaDe(c.proyecto, -bytes);
    apuntar(`A la papelera: ${c.nombre}`, bytes, false);
  } finally { soltar(); }
});
function enPapelera(id: string): EnPapelera {
  const x = ID.test(id) && papelera().find((y) => y.id === id);
  if (!x) throw new Error('Eso ya no está en la papelera');
  segura(path.join(PAPELERA, id), DATOS_DIR);
  return x;
}
export const devolver = (id: string) => solo('Devuelve algo a su sitio', async () => {
  const x = enPapelera(id), raiz = [PROYECTOS_DIR, DATOS_DIR, ESTILOS_DIR].find((r) => { const rel = path.relative(r, path.resolve(x.ruta)); return rel && !rel.startsWith('..') && !path.isAbsolute(rel); });
  if (!raiz) throw new Error('Su sitio está fuera de las carpetas de Umbra: no se toca');
  if (fs.existsSync(x.ruta)) throw new Error('En su sitio ya hay algo nuevo: no se pisa');
  const dentro = path.dirname(x.ruta);
  if (!fs.existsSync(dentro)) throw new Error('La carpeta donde estaba ya no existe');
  if (!igual(path.resolve(dentro), path.resolve(raiz))) segura(dentro, raiz);
  const suyo = proyectos().find((p) => igual(path.resolve(piezas(p)), path.resolve(x.ruta))), soltar = suyo ? reservar(suyo.id) : () => {};
  try { await fs.promises.rename(path.join(PAPELERA, id, 'cosa'), x.ruta); } catch (e) { throw quieto(e); } finally { soltar(); }
  await borrar(path.join(PAPELERA, id));
  pesaDe(suyo?.id, x.bytes);
  apuntar(`Devuelto a su sitio: ${x.nombre}`, 0, false);
});
/** Borra del todo lo que hay en la papelera (o solo una cosa). No se puede deshacer. */
export const vaciar = (id?: string) => solo('Vacía la papelera', async () => {
  const xs = id ? [enPapelera(id)] : papelera();
  let bytes = 0;
  try { for (const x of xs) { enPapelera(x.id); await borrar(path.join(PAPELERA, x.id)); bytes += x.bytes; } } catch (e) { throw quieto(e); } finally { if (bytes) apuntar(`Papelera vaciada: ${xs.length === 1 ? xs[0].nombre : `${xs.length} cosas`}`, bytes, false); }
});

// ---------- lo que hace sola ----------
/** Restos temporales de Umbra que nadie toca desde hace 7 días. */
async function restos(t: number) {
  const xs: { ruta: string; bytes: number }[] = [];
  for (const d of nombres(TEMPORALES)) {
    if (!d.isDirectory() || !MIO.test(d.name)) continue;
    try { const ruta = segura(path.join(TEMPORALES, d.name), TEMPORALES), m = await medir(ruta); if (m.ultimo < t - DIAS * DIA) xs.push({ ruta, bytes: m.bytes }); } catch { /* ya no está o es un enlace */ }
  }
  return xs;
}
async function limpiarSola(t: number) {
  let n = 0, bytes = 0;
  for (const x of await restos(t)) try { segura(x.ruta, TEMPORALES); await borrar(x.ruta); n++; bytes += x.bytes; } catch { /* en uso: otro día */ }
  if (n) apuntar(`Restos temporales de Umbra: ${n} ${n === 1 ? 'carpeta' : 'carpetas'}`, bytes, true);
  for (const x of papelera()) if (Date.parse(x.fecha) < t - DIAS * DIA) try { enPapelera(x.id); await borrar(path.join(PAPELERA, x.id)); apuntar(`Cumplió ${DIAS} días en la papelera: ${x.nombre}`, x.bytes, true); } catch { /* otro día */ }
}
const NOMBRES: Record<string, [string, Medida['grupo']]> = {
  'ace-step': ['Generador de música', 'programas'], voces: ['Voces clonadas y su programa', 'programas'], skills: ['Motor de los Stickman', 'programas'], typst: ['Programa de los libros', 'programas'],
  sonidos: ['Biblioteca de sonidos', 'datos'], productos: ['Tus libros', 'datos'], casting: ['Tus personajes', 'datos'], motores: ['Copias del motor de los vídeos', 'datos'], publisher: ['Publisher', 'datos'], tendencias: ['Tendencias', 'datos'], muestras: ['Muestras de voz', 'datos'],
};
async function pesar(t: number) {
  const medidas: Medida[] = [], pesos: Record<string, number> = {};
  const peso = async (r: string) => { try { return (await medir(r)).bytes; } catch { return 0; } };
  for (const p of proyectos()) medidas.push({ nombre: p.titulo, grupo: 'videos', bytes: await peso(p.carpeta), enlace: `#/p/${p.id}` });
  const cs = candidatas(t);
  for (const c of cs) pesos[c.id] = await peso(c.ruta);
  let resto = 0;
  for (const d of nombres(DATOS_DIR)) {
    if (d.name === 'papelera' || cs.some((c) => c.id === `resto:${d.name}`)) continue;
    const b = await peso(path.join(DATOS_DIR, d.name)), n = NOMBRES[d.name];
    if (n) medidas.push({ nombre: n[0], grupo: n[1], bytes: b }); else resto += b;
  }
  medidas.push({ nombre: 'Base de datos y ajustes', grupo: 'datos', bytes: resto });
  Object.assign(libreta, { medidas: medidas.sort((a, b) => b.bytes - a.bytes), pesos, medido: new Date(t).toISOString() });
}
/** Limpia lo seguro y vuelve a medir. La pide la persona o el reloj. */
export const ronda = (t = Date.now()) => solo('Limpia y mide', async () => {
  if (ocupado()) throw new Error(`Hay un vídeo en marcha. ${nombreDe('limpieza')} espera a que termine`);
  await limpiarSola(t); await pesar(t);
  libreta.ultima = new Date(t).toISOString(); guardar();
});

export const estado = (t = Date.now()) => ({
  nombre: nombreDe('limpieza'),
  haciendo, disco: disco(), ultima: libreta.ultima, medido: libreta.medido, dias: DIAS, avisos: avisos(t), papelera: papelera(), historial: libreta.historial, medidas: libreta.medidas,
  propuestas: candidatas(t).map(({ ruta: _, raiz: __, proyecto: ___, ...c }): Propuesta => ({ ...c, bytes: libreta.pesos[c.id] ?? null })),
});
/** Para la Oficina: barato, se pregunta cada 2 s. */
export const enOficina = () => ({ haciendo, poco: disco()?.poco ?? false, ultima: libreta.ultima });

/** Al abrir Umbra y cada hora mira si toca: una ronda al día, nunca con un vídeo en marcha. */
export function iniciarDora() {
  if (process.env.PLATAFORMA_DATOS && !process.env.PLATAFORMA_TEMP) return; // un Umbra de ensayo no limpia los temporales de verdad
  const toca = () => { if (Date.now() - Date.parse(libreta.ultima ?? '1970-01-01') > DIA && !ocupado() && !haciendo) ronda().catch((e) => console.error('Dora:', e)); };
  setTimeout(toca, Number(process.env.PLATAFORMA_DORA_MS ?? 120_000)).unref();
  setInterval(toca, 3_600_000).unref();
}
