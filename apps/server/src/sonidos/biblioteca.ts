// Biblioteca local de sonidos (datos/sonidos/<categoría>/ + catalogo.json) para los estilos sin narrador.
// Se llena desde Freesound, solo con licencia CC0 y vistas previas HQ (mp3 ~128 kbps, basta la clave simple de
// la API), y cataloga también los archivos que el usuario deje a mano en las carpetas de cada categoría.
// La clave la escribe el usuario en Ajustes y se guarda en datos/claves.json (fuera de git); nunca se devuelve entera.
import { enganchar } from '../programas.js';
import fs from 'node:fs';
import path from 'node:path';
import { leerClaves, ponerClave } from '../claves.js';
import { DATOS_DIR } from '../config.js';
import { ejecutar } from '../util.js';

export const SONIDOS_DIR = process.env.PLATAFORMA_SONIDOS ?? path.join(DATOS_DIR, 'sonidos');
const CATALOGO = () => path.join(SONIDOS_DIR, 'catalogo.json');
/** Base de la API (PLATAFORMA_FREESOUND_URL la sustituye en las pruebas). */
const API = () => (process.env.PLATAFORMA_FREESOUND_URL ?? 'https://freesound.org').replace(/\/$/, '');
const EXT_AUDIO = /\.(mp3|wav|flac|ogg|m4a|aac)$/i;
/** Duración admitida (s): ≥ 60 s, como eligió el usuario; el bucle usa 3 min, así que más de 10 solo tarda en bajar. */
export const DURACION = { min: 60, max: 600 };
/** Calidad mínima (elegida por el usuario, 2026-12-22): estéreo, ≥ 4 estrellas de 5 y ≥ 10 votos. */
export const CALIDAD = { estrellas: 4, votos: 10, canales: 2 };
const EN_PARALELO = 4;

export interface Categoria {
  /** Solo naturaleza: la música la genera ACE-Step (las categorías de música de Freesound sonaban mal y se quitaron). */
  id: string; nombre: string; tipo: 'naturaleza' | 'musica';
  /** Búsquedas en Freesound, en orden: si la primera no da bastantes sonidos, se sigue con la siguiente. */
  busquedas: string[];
  /** Palabras que, en el nombre o en las etiquetas, descartan un sonido de esta categoría. */
  excluir?: string[];
  /** El nombre debe contener alguna de estas palabras. */
  requerir: string[];
}
export const CATEGORIAS: Categoria[] = [
  { id: 'lluvia', nombre: 'Lluvia', tipo: 'naturaleza', busquedas: ['rain'], excluir: ['thunder', 'thunderstorm', 'thunderclap', 'thunders', 'lightning', 'umbrella', 'street', 'city', 'leak', 'bucket'], requerir: ['rain'] },
  { id: 'tormenta', nombre: 'Tormenta suave', tipo: 'naturaleza', busquedas: ['thunderstorm rain'], requerir: ['thunder', 'storm'] },
  { id: 'fuente', nombre: 'Fuente', tipo: 'naturaleza', busquedas: ['water fountain'], excluir: ['toilet', 'sink', 'faucet', 'tap', 'shower', 'bathroom', 'drinking'], requerir: ['fountain'] },
  { id: 'bambu', nombre: 'Bambú', tipo: 'naturaleza', busquedas: ['bamboo water', 'zen garden water', 'japanese garden water', 'shishi odoshi', 'water trickle'],
    excluir: ['toilet', 'sink', 'faucet', 'shower', 'stick', 'rainstick', 'tap', 'bathroom', 'drain', 'pipe', 'sewer', 'basement', 'concrete', 'gutter', 'kitchen', 'bucket'], requerir: ['bamboo', 'trickl', 'zen', 'japan', 'shishi'] },
  { id: 'rio', nombre: 'Río', tipo: 'naturaleza', busquedas: ['river stream'], excluir: ['boat', 'engine', 'motor', 'bridge'], requerir: ['river'] },
  { id: 'arroyo', nombre: 'Arroyo', tipo: 'naturaleza', busquedas: ['creek', 'brook', 'babbling stream'], excluir: ['wood', 'frogs', 'boat', 'engine', 'motor', 'bridge', 'road'], requerir: ['creek', 'brook', 'stream'] },
  { id: 'cascada', nombre: 'Cascada', tipo: 'naturaleza', busquedas: ['waterfall', 'cascade water'], excluir: ['boat', 'engine', 'motor', 'dam', 'turbine', 'pool', 'indoor'], requerir: ['waterfall', 'cascade'] },
  { id: 'olas', nombre: 'Olas', tipo: 'naturaleza', busquedas: ['ocean waves'], excluir: ['boat', 'engine', 'motor', 'radio', 'sine'], requerir: ['wave', 'ocean', 'sea', 'beach', 'shore'] },
  { id: 'viento', nombre: 'Viento', tipo: 'naturaleza', busquedas: ['wind ambience'], excluir: ['highway', 'windscreen', 'creaking', 'howling', 'chimes', 'chime', 'instrument', 'turbine', 'microphone', 'urban', 'city', 'parking', 'outhouse', 'shit', 'rooster', 'chicken', 'crow', 'garage', 'village'], requerir: ['wind'] },
  { id: 'bosque', nombre: 'Bosque', tipo: 'naturaleza', busquedas: ['forest ambience'], excluir: ['highway', 'windscreen', 'creaking', 'chainsaw', 'axe', 'footsteps', 'footstep', 'steps', 'step', 'walking', 'gunshot'], requerir: ['forest', 'wood', 'jungle'] },
  { id: 'pajaros', nombre: 'Pájaros', tipo: 'naturaleza', busquedas: ['birds singing'], excluir: ['chicken', 'rooster', 'crow', 'parrot', 'seagull', 'gull', 'road', 'plane', 'airplane', 'city', 'cow', 'motor', 'farm'], requerir: ['bird'] },
  { id: 'fuego', nombre: 'Fuego', tipo: 'naturaleza', busquedas: ['fireplace crackling'], excluir: ['barbecue', 'gas', 'burner', 'match', 'lighter', 'torch', 'flamethrower'], requerir: ['fire', 'campfire'] },
];

/** Descartes comunes: golpes sueltos, voces, ciudad y todo lo que asusta o no deja dormir. */
const EXCLUIR_SIEMPRE = ['impact', 'hit', 'strike', 'explosion', 'gun', 'gunshot', 'voice', 'voices', 'speech', 'talking',
  'crowd', 'people', 'traffic', 'car', 'siren', 'alarm', 'scream', 'horror', 'scary', 'creepy', 'zombie', 'monster', 'fx', 'sfx', 'whoosh',
  'loud', 'battle', 'battlescene', 'starship', 'spaceship', 'cave', 'underwater', 'treated', 'processed', 'lofi', 'noise', 'inside', 'indoor', 'dog', 'dogs', 'church', 'bell', 'bells', 'train', 'kids', 'children'];
/** En las categorías de naturaleza, además, nada musical. */
const EXCLUIR_NATURALEZA = ['music', 'song', 'melody', 'piano', 'guitar', 'synth', 'drum', 'beat', 'singing'];

const palabras = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

/** Lo que escribió quien subió el sonido, en una línea y sin signos raros: la IA lo lee al elegir la mezcla. */
const limpio = (x: unknown, tope: number) => String(x ?? '').replace(/[^\p{L}\p{N} .,_()'&+-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, tope);
/** Motivo por el que un resultado de Freesound no sirve para la categoría (o null si sirve). */
export function descarte(s: { name?: string; tags?: string[]; license?: string; previews?: Record<string, string>; avg_rating?: number; num_ratings?: number; channels?: number }, cat: Categoria): string | null {
  if (!s.previews?.['preview-hq-mp3']) return 'sin vista previa';
  if (!/publicdomain\/zero|Creative Commons 0/i.test(String(s.license))) return 'no es CC0';
  if (Number(s.channels) !== CALIDAD.canales) return 'no es estéreo';
  if (!(Number(s.num_ratings) >= CALIDAD.votos)) return 'pocos votos';
  if (!(Number(s.avg_rating) >= CALIDAD.estrellas)) return 'valoración baja';
  const excluir = new Set([...EXCLUIR_SIEMPRE, ...(cat.tipo === 'naturaleza' ? EXCLUIR_NATURALEZA : []), ...(cat.excluir ?? [])]);
  // «singing» descarta música en naturaleza, salvo que sea la propia búsqueda (pájaros que cantan).
  for (const w of cat.busquedas.flatMap(palabras)) excluir.delete(w);
  const hay = [...palabras(s.name ?? ''), ...(s.tags ?? []).flatMap(palabras)].find((w) => excluir.has(w));
  if (hay) return `contiene «${hay}»`;
  const nombre = palabras(s.name ?? '');
  return cat.requerir.some((w) => nombre.some((n) => n.startsWith(w))) ? null : 'el nombre no habla de esto';
}

/** Parámetros de búsqueda: CC0, 60–600 s, estéreo y bien valorados, los más descargados primero (en el filtro, avg_rating va de 0 a 10). */
export function busquedaDe(cat: Categoria, pagina: number, consulta = cat.busquedas[0]) {
  return new URLSearchParams({
    query: consulta, filter: `license:"Creative Commons 0" duration:[${DURACION.min} TO ${DURACION.max}] channels:${CALIDAD.canales} avg_rating:[${CALIDAD.estrellas * 2} TO 10] num_ratings:[${CALIDAD.votos} TO *]`,
    sort: 'downloads_desc', fields: 'id,name,username,license,duration,previews,url,tags,avg_rating,num_ratings,channels', page_size: '50', page: String(pagina),
  });
}

export interface Sonido {
  id: string; categoria: string; archivo: string; nombre: string; autor: string; licencia: string;
  url: string; duracion: number; etiquetas: string[]; fuente: 'freesound' | 'manual';
  /** Estrellas (0–5) y votos en Freesound. */
  valoracion?: number; votos?: number;
}
export interface Catalogo { nota: string; actualizado: string; sonidos: Sonido[] }

// --- Clave ---
const clave = () => leerClaves().freesound ?? '';
export const hayClave = () => !!clave();

/** Comprueba la clave con una búsqueda mínima y la guarda. Lanza con un mensaje para el usuario. */
export async function guardarClave(nueva: string) {
  const k = nueva.trim();
  if (!/^[A-Za-z0-9]{20,64}$/.test(k)) throw new Error('La clave no tiene el formato de Freesound (20–64 letras y números, sin espacios)');
  const r = await fetch(`${API()}/apiv2/search/?query=rain&page_size=1&fields=id`, { headers: { Authorization: `Token ${k}` } }).catch(() => null);
  if (!r) throw new Error('No se pudo conectar con Freesound: revisa la conexión');
  if (r.status === 401 || r.status === 403) throw new Error('Freesound rechaza la clave: copia el «Client secret/Api key» de freesound.org/apiv2/apply');
  if (!r.ok) throw new Error(`Freesound respondió ${r.status}: inténtalo más tarde`);
  ponerClave('freesound', k);
}
export const borrarClave = () => ponerClave('freesound');

// --- Catálogo ---
export function leerCatalogo(): Catalogo {
  try { return JSON.parse(fs.readFileSync(CATALOGO(), 'utf8')); } catch { return { nota: '', actualizado: '', sonidos: [] }; }
}
function guardarCatalogo(c: Catalogo) {
  fs.mkdirSync(SONIDOS_DIR, { recursive: true });
  c.nota = 'Lo escribe Umbra Studio. Archivos en <categoría>/; los de Freesound son CC0 (no exigen atribución, pero se anota el autor).';
  c.actualizado = new Date().toISOString();
  c.sonidos.sort((a, b) => a.categoria.localeCompare(b.categoria) || a.archivo.localeCompare(b.archivo));
  const tmp = CATALOGO() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(c, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, CATALOGO());
}

async function duracionDe(ruta: string): Promise<number> {
  const r = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', ruta]);
  return Math.round(Number(r.salida.trim()) * 10) / 10 || 0;
}

/**
 * Pone el catálogo al día con lo que hay en disco: añade los archivos dejados a mano (fuente «manual») y quita
 * las entradas cuyo archivo ya no existe. Devuelve el catálogo.
 */
export async function sincronizar(): Promise<Catalogo> {
  const c = leerCatalogo();
  let cambio = false;
  const antes = c.sonidos.length;
  c.sonidos = c.sonidos.filter((s) => fs.existsSync(path.join(SONIDOS_DIR, s.archivo)));
  if (c.sonidos.length !== antes) cambio = true;
  const conocidos = new Set(c.sonidos.map((s) => s.archivo));
  for (const cat of CATEGORIAS) {
    const dir = path.join(SONIDOS_DIR, cat.id);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const archivo = `${cat.id}/${f}`;
      if (!EXT_AUDIO.test(f) || conocidos.has(archivo) || f.endsWith('.parcial')) continue;
      c.sonidos.push({
        id: `manual-${cat.id}-${f}`, categoria: cat.id, archivo, nombre: path.basename(f, path.extname(f)), autor: '',
        licencia: 'manual (comprueba tú la licencia)', url: '', duracion: await duracionDe(path.join(dir, f)), etiquetas: [], fuente: 'manual',
      });
      cambio = true;
    }
  }
  if (cambio) guardarCatalogo(c);
  return c;
}

/** Resumen para Ajustes: cuántos sonidos y minutos hay por categoría y cuánto ocupan. */
export async function resumenBiblioteca() {
  const c = await sincronizar();
  const bytes = c.sonidos.reduce((t, s) => { try { return t + fs.statSync(path.join(SONIDOS_DIR, s.archivo)).size; } catch { return t; } }, 0);
  return {
    hayClave: hayClave(), carpeta: SONIDOS_DIR, total: c.sonidos.length, bytes,
    categorias: CATEGORIAS.map((k) => {
      const de = c.sonidos.filter((s) => s.categoria === k.id);
      return { id: k.id, nombre: k.nombre, tipo: k.tipo, cantidad: de.length, minutos: Math.round(de.reduce((t, s) => t + s.duracion, 0) / 6) / 10 };
    }),
    descarga: estado,
  };
}

// --- Descarga ---
export interface EstadoDescarga {
  activa: boolean; hechos: number; total: number; categoria: string | null; mensaje: string;
  errores: string[]; inicio: string | null; fin: string | null;
}
let estado: EstadoDescarga = { activa: false, hechos: 0, total: 0, categoria: null, mensaje: '', errores: [], inicio: null, fin: null };
let parar = false;
export const estadoDescarga = () => estado;
export function cancelarDescarga() { if (estado.activa) parar = true; }
enganchar(cancelarDescarga);

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'sonido';
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pedirJson(url: string, k: string): Promise<any> {
  const r = await fetch(url, { headers: { Authorization: `Token ${k}` } });
  if (r.status === 401 || r.status === 403) throw new Error('Freesound rechaza la clave: vuelve a ponerla en Ajustes');
  if (r.status === 429) throw new Error('Freesound limita las peticiones (429): espera un rato y pulsa «Ampliar»');
  if (!r.ok) throw new Error(`Freesound respondió ${r.status}`);
  return r.json();
}

async function bajar(url: string, k: string, destino: string) {
  const signal = AbortSignal.timeout(300_000);
  let r = await fetch(url, { signal });
  if (r.status === 401 || r.status === 403) r = await fetch(url, { headers: { Authorization: `Token ${k}` }, signal });
  if (!r.ok || !r.body) throw new Error(`descarga ${r.status}`);
  const parcial = destino + '.parcial';
  const { Readable } = await import('node:stream');
  const { pipeline } = await import('node:stream/promises');
  await pipeline(Readable.fromWeb(r.body as any), fs.createWriteStream(parcial));
  fs.renameSync(parcial, destino);
}

/**
 * Descarga en segundo plano hasta «porCategoria» sonidos NUEVOS por categoría (CC0, 60–600 s, bien valorados y
 * sin los que contienen palabras excluidas). Pulsarlo otra vez amplía la biblioteca sin repetir sonidos.
 */
export function descargar(porCategoria: number, categorias?: string[]) {
  if (estado.activa) throw new Error('Ya hay una descarga en marcha');
  const k = clave();
  if (!k) throw new Error('Primero guarda tu clave de la API de Freesound');
  const n = Math.max(1, Math.min(50, Math.floor(porCategoria)));
  const elegidas = CATEGORIAS.filter((c) => !categorias?.length || categorias.includes(c.id));
  if (!elegidas.length) throw new Error('No hay categorías que descargar');
  parar = false;
  estado = { activa: true, hechos: 0, total: n * elegidas.length, categoria: null, mensaje: 'Empezando…', errores: [], inicio: new Date().toISOString(), fin: null };
  void (async () => {
    try {
      const c = await sincronizar();
      const cortas: string[] = [];
      for (const cat of elegidas) {
        if (parar) break;
        estado.categoria = cat.nombre;
        estado.mensaje = `Buscando «${cat.nombre}»…`;
        const ya = new Set(c.sonidos.filter((s) => s.fuente === 'freesound').map((s) => s.id));
        let puestos = 0;
        for (const consulta of cat.busquedas) {
        let pagina = 1;
        while (puestos < n && pagina <= 5 && !parar) {
          const q = busquedaDe(cat, pagina, consulta);
          let datos: any;
          try { datos = await pedirJson(`${API()}/apiv2/search/?${q}`, k); } catch (e) {
            if (String(e).includes('404') && pagina > 1) break; // no hay más páginas
            throw e;
          }
          const resultados: any[] = datos.results ?? [];
          const pendientes = resultados.filter((s) => !ya.has(`freesound-${s.id}`) && !descarte(s, cat));
          // Varias a la vez (Freesound sirve cada archivo despacio), sin pasarse de «n» por categoría.
          while (pendientes.length && puestos < n && !parar) {
            const tanda = pendientes.splice(0, Math.min(EN_PARALELO, n - puestos));
            estado.mensaje = `${cat.nombre}: ${tanda.map((s) => s.name).join(' · ')}`;
            await Promise.all(tanda.map(async (s) => {
              const id = `freesound-${s.id}`;
              const archivo = `${cat.id}/${s.id}-${slug(s.name)}.mp3`;
              ya.add(id);
              try {
                fs.mkdirSync(path.join(SONIDOS_DIR, cat.id), { recursive: true });
                await bajar(s.previews['preview-hq-mp3'], k, path.join(SONIDOS_DIR, archivo));
                c.sonidos.push({
                  id, categoria: cat.id, archivo, nombre: limpio(s.name, 80), autor: limpio(s.username, 60), licencia: 'CC0 1.0',
                  url: s.url ?? `https://freesound.org/s/${s.id}/`, duracion: Math.round(Number(s.duration) * 10) / 10,
                  etiquetas: (s.tags ?? []).slice(0, 10).map((t: unknown) => limpio(t, 30)).filter(Boolean), fuente: 'freesound',
                  valoracion: Math.round(Number(s.avg_rating) * 10) / 10, votos: Number(s.num_ratings),
                });
                guardarCatalogo(c);
                puestos++;
                estado.hechos++;
              } catch (e) {
                estado.errores.push(`${cat.nombre} · ${s.name}: ${e instanceof Error ? e.message : e}`);
              }
            }));
            await pausa(250); // amable con Freesound
          }
          if (!datos.next) break;
          pagina++;
        }
        if (puestos >= n || parar) break;
        }
        // Si la categoría no tenía bastantes, el total se ajusta a lo que hay y se avisa.
        if (puestos < n && !parar) cortas.push(`${cat.nombre} (${puestos})`);
        estado.total -= n - puestos;
      }
      estado.mensaje = parar ? 'Descarga cancelada.' : `Listo: ${estado.hechos} sonidos nuevos.${cortas.length ? ` No hay más bien valorados de: ${cortas.join(', ')}.` : ''}`;
    } catch (e) {
      estado.mensaje = `Se detuvo: ${e instanceof Error ? e.message : e}`;
      estado.errores.push(estado.mensaje);
    } finally {
      estado.activa = false;
      estado.categoria = null;
      estado.fin = new Date().toISOString();
    }
  })();
  return estado;
}
