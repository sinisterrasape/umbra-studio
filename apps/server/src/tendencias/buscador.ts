// Tendencias: busca canales por tema en varios idiomas y ordena los que destacan. Una búsqueda a la vez, en este PC.
import { randomUUID } from 'node:crypto';
import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';
import { db } from '../db.js';
import { ahora } from '../util.js';
import { MOTORES } from '../motores/index.js';
import { Agotado, conectadas, cuotaNexlev, videosNexlev, type Hallazgo } from './fuentes.js';
import { consultasPorIdioma, masConsultas, mirarFaceless, type ConIA, type Visto } from './ia.js';
import { IDIOMAS_YT, pareceIdioma } from './idiomas.js';
import { buscarVideos, fichaPublica, Frenado, refDeCanal, suscriptores, tituloOriginal, videosDeCanal, type VideoYT } from './youtube.js';

db.exec(`
CREATE TABLE IF NOT EXISTS tendencias_busquedas (
  id TEXT PRIMARY KEY, tema TEXT NOT NULL, idiomas TEXT NOT NULL, estado TEXT NOT NULL, paso TEXT, avance REAL NOT NULL DEFAULT 0,
  avisos TEXT NOT NULL DEFAULT '[]', canales TEXT NOT NULL DEFAULT '[]', creado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tendencias_guardados (id TEXT PRIMARY KEY, datos TEXT NOT NULL, creado TEXT NOT NULL);
`);
db.prepare("UPDATE tendencias_busquedas SET estado = 'error', paso = 'Umbra se cerró antes de terminar: busca otra vez' WHERE estado = 'en_curso'").run();

const LARGO = 180, DIA = 86400000, POR_IDIOMA = 4, EXTRA = 2, MAX_IDIOMAS = 6, HISTORIAL = 20;

export interface VideoDestacado { id: string; titulo: string; vistas: number; segundos: number; dias: number | null; outlier: number }
export interface CanalYT extends Partial<Visto> {
  id: string; nombre: string; usuario: string | null; idioma: string; suscriptores: number | null;
  /** Vídeos largos leídos (los últimos 30 como mucho) y su mediana de vistas. */
  leidos: number; mediana: number;
  /** El mejor de sus vídeos del último año, comparado con la mediana. */
  outlier: number; videos: VideoDestacado[];
  /** Cuántos vídeos del último año triplican lo normal del canal: uno puede ser suerte, varios no. */
  exitos: number;
  /** El vídeo del tema por el que apareció. */
  hallado: { id: string; titulo: string; vistas: number };
  /** Servicios conectados que también lo señalan (NexLev). */
  fuentes?: string[];
}
export interface Busqueda { id: string; tema: string; idiomas: string[]; estado: 'en_curso' | 'lista' | 'error' | 'cancelada'; paso: string | null; avance: number; avisos: string[]; canales: CanalYT[]; creado: string }

const mediana = (xs: number[]) => { const o = [...xs].sort((a, b) => a - b), m = o.length >> 1; return !o.length ? 0 : o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

/** Qué destaca en un canal. Los vídeos de menos de una semana no cuentan para lo normal: aún están sumando vistas. */
export function medir(videos: VideoYT[], hoy = Date.now()) {
  const largos = videos.filter((v) => v.segundos >= LARGO && v.vistas > 0);
  const asentados = largos.filter((v) => !v.fecha || hoy - v.fecha > 7 * DIA);
  const base = mediana((asentados.length >= 3 ? asentados : largos).map((v) => v.vistas));
  const con = largos.map((v): VideoDestacado => ({ id: v.id, titulo: v.titulo, vistas: v.vistas, segundos: v.segundos, dias: v.fecha ? Math.max(0, Math.round((hoy - v.fecha) / DIA)) : null, outlier: base ? Math.round((v.vistas / base) * 10) / 10 : 0 }))
    .filter((v) => v.dias === null || v.dias <= 400).sort((a, b) => b.outlier - a.outlier);
  return { leidos: largos.length, mediana: Math.round(base), outlier: con[0]?.outlier ?? 0, exitos: con.filter((v) => v.outlier >= 3).length, videos: con.slice(0, 5) };
}

/** Orden de la lista: cuánto destaca, cuánta gente lo vio y si se repite. Un canal diminuto con un solo golpe de suerte no pasa delante. */
export const interes = (c: Pick<CanalYT, 'outlier' | 'exitos' | 'videos'>) => Math.log2(1 + Math.min(c.outlier, 20)) * Math.log10(10 + (c.videos[0]?.vistas ?? 0)) * (1 + Math.min(c.exitos, 5) / 5);

/** Hace las tareas de dos en dos. Si YouTube frena, no empieza ninguna más. */
async function deDosEnDos<T>(xs: T[], hacer: (x: T) => Promise<void>) {
  const cola = [...xs]; let roto: unknown = null;
  await Promise.all([0, 1].map(async () => {
    while (cola.length && !roto) { const x = cola.shift()!; try { await hacer(x); } catch (e) { roto ??= e; } }
  }));
  if (roto) throw roto;
}

class Cancelada extends Error {}
let actual: { id: string; cancelada: boolean; proceso: ChildProcess | null; corte: AbortController } | null = null;

const guardar = (b: Busqueda) => db.prepare('UPDATE tendencias_busquedas SET estado = ?, paso = ?, avance = ?, avisos = ?, canales = ? WHERE id = ?')
  .run(b.estado, b.paso, b.avance, JSON.stringify(b.avisos), JSON.stringify(b.canales), b.id);
const deFila = (f: any): Busqueda => ({ ...f, idiomas: JSON.parse(f.idiomas), avisos: JSON.parse(f.avisos), canales: JSON.parse(f.canales) });

export const historial = () => (db.prepare('SELECT * FROM tendencias_busquedas ORDER BY creado DESC, rowid DESC').all().map(deFila)).map(({ canales, avisos, ...b }) => ({ ...b, cuantos: canales.length }));
export function busqueda(id: string): Busqueda | null {
  const f = db.prepare('SELECT * FROM tendencias_busquedas WHERE id = ?').get(id);
  return f ? deFila(f) : null;
}

const carpeta = (id: string) => path.join(DATOS_DIR, 'tendencias', id);
export function borrarBusqueda(id: string) {
  if (actual?.id === id) throw new Error('Esa búsqueda está en marcha: cancélala primero');
  if (!busqueda(id)) throw new Error('No existe la búsqueda');
  db.prepare('DELETE FROM tendencias_busquedas WHERE id = ?').run(id);
  fs.rmSync(carpeta(id), { recursive: true, force: true });
}

export function cancelar() {
  if (!actual) return;
  actual.cancelada = true;
  actual.proceso?.kill();
  actual.corte.abort();
}

export function empezar(o: { tema?: unknown; idiomas?: unknown; faceless?: unknown; modo?: unknown; nexlev?: unknown; ronda?: unknown; ia?: unknown }): { id: string } {
  const tema = String(o.tema ?? '').trim();
  const idiomas = [...new Set(Array.isArray(o.idiomas) ? o.idiomas : [])].filter((c): c is string => IDIOMAS_YT.some((i) => i.codigo === c));
  if (tema.length < 2 || tema.length > 200) throw new Error('Escribe un tema o pega el enlace de un canal');
  if (/^https?:\/\//i.test(tema) && !refDeCanal(tema)) throw new Error('Ese enlace no es de un canal: usa uno como https://www.youtube.com/@canal');
  if (!idiomas.length || idiomas.length > MAX_IDIOMAS) throw new Error(`Elige entre 1 y ${MAX_IDIOMAS} idiomas`);
  const ia = o.ia ? String(o.ia) : null;
  if (ia && !MOTORES.some((m) => m.id === ia)) throw new Error('No existe esa IA');
  const plan = planDe(o);
  if (actual) throw new Error('Ya hay una búsqueda en marcha: espera a que termine o cancélala');
  const b: Busqueda = { id: randomUUID(), tema, idiomas, estado: 'en_curso', paso: 'Preparando la búsqueda', avance: 0, avisos: [], canales: [], creado: ahora() };
  db.prepare('INSERT INTO tendencias_busquedas (id, tema, idiomas, estado, paso, creado) VALUES (?, ?, ?, ?, ?, ?)').run(b.id, tema, JSON.stringify(idiomas), b.estado, b.paso, b.creado);
  for (const v of db.prepare('SELECT id FROM tendencias_busquedas ORDER BY creado DESC, rowid DESC LIMIT -1 OFFSET ?').all(HISTORIAL) as { id: string }[]) borrarBusqueda(v.id);
  const yo = actual = { id: b.id, cancelada: false, proceso: null as ChildProcess | null, corte: new AbortController() };
  void trabajar(b, o.faceless !== false, plan, ia, yo).then(() => { b.estado = 'lista'; b.paso = null; b.avance = 1; }, (e) => {
    // Lo encontrado hasta entonces se conserva.
    b.estado = e instanceof Cancelada ? 'cancelada' : 'error';
    b.paso = e instanceof Cancelada ? 'Cancelada' : e instanceof Error ? e.message : String(e);
  }).finally(() => { guardar(b); actual = null; });
  return { id: b.id };
}

type Plan = { nexlev: boolean; ronda: 'si' | 'no' | 'si-falta' };
/** Automático: NexLev mientras queden consultas y, si no aporta, segunda ronda de la IA. Solo IA: siempre segunda ronda. A mi gusto: lo que se marque. */
function planDe(o: { modo?: unknown; nexlev?: unknown; ronda?: unknown }): Plan {
  if (o.modo === 'ia') return { nexlev: false, ronda: 'si' };
  if (o.modo === 'gusto') return { nexlev: o.nexlev === true, ronda: o.ronda === true ? 'si' : 'no' };
  return { nexlev: true, ronda: 'si-falta' };
}

async function trabajar(b: Busqueda, mirar: boolean, plan: Plan, elegida: string | null, yo: NonNullable<typeof actual>) {
  const dir = carpeta(b.id);
  fs.mkdirSync(dir, { recursive: true });
  const seguir = () => { if (yo.cancelada) throw new Cancelada(); };
  const paso = (texto: string, avance: number) => { seguir(); b.paso = texto; b.avance = avance; guardar(b); };
  const alLanzar = (p: ChildProcess | null) => { yo.proceso = p; if (yo.cancelada) p?.kill(); };
  const ia: ConIA = { cwd: dir, alLanzar, elegida, usadas: new Set() };

  // 1. Qué buscar en cada idioma.
  let tema = b.tema, ejemplos: string[] = [], propio = '';
  const ref = refDeCanal(b.tema);
  if (ref) {
    const c = await videosDeCanal(ref);
    const mejores = medir(c.videos).videos;
    if (!mejores.length) throw new Error('Ese canal no tiene vídeos largos recientes');
    propio = c.id; tema = c.nombre;
    ejemplos = await Promise.all(mejores.map(async (v) => (await tituloOriginal(v.id)) ?? v.titulo));
  }
  paso('Traduciendo la búsqueda', 0.03);
  const traducidas = await consultasPorIdioma(tema, ejemplos, b.idiomas, ia);
  seguir();
  if (!traducidas) b.avisos.push('Sin una IA disponible, se ha buscado con las mismas palabras en todos los idiomas. Conéctala en Ajustes para traducir la búsqueda.');
  const consultas = b.idiomas.flatMap((idioma) => (traducidas?.[idioma] ?? [ejemplos[0] ?? tema]).map((q) => ({ idioma, q })));

  // 2. Vídeos del último año y de quién son. Fuera los canales que solo están doblados o traducidos: su título original no es
  // el que enseña YouTube en ese idioma.
  type Candidato = { ref: string; idioma: string; puntos: number; muestra: VideoYT; fuentes?: string[] };
  const porCanal = new Map<string, Candidato>(), elegidos: Candidato[] = [], vistos = new Set<string>();
  const explorar = async (lista: typeof consultas, cupo: number, desde: number, hasta: number) => {
    let hechas = 0;
    await deDosEnDos(lista, async ({ idioma, q }) => {
      paso(`Buscando «${q}»`, desde + (hasta - desde) * (hechas / lista.length));
      for (const v of await buscarVideos(q, idioma)) {
        if (!v.canalId || v.canalId === propio || v.segundos < LARGO) continue;
        const k = `${idioma} ${v.canalId}`, c = porCanal.get(k) ?? { ref: v.canalId, idioma, puntos: 0, muestra: v };
        c.puntos += Math.log10(v.vistas + 10);
        if (v.vistas > c.muestra.vistas) c.muestra = v;
        porCanal.set(k, c);
      }
      hechas++;
    });
    paso('Descartando los doblados de otro idioma', hasta);
    for (const idioma of b.idiomas) {
      const mejores = [...porCanal.values()].filter((c) => c.idioma === idioma && !vistos.has(c.ref)).sort((x, y) => y.puntos - x.puntos).slice(0, cupo * 3);
      const nativos = (await Promise.all(mejores.map(async (c) => {
        const t = await tituloOriginal(c.muestra.id);
        return (!t || t.trim() === c.muestra.titulo.trim()) && pareceIdioma([t ?? c.muestra.titulo], idioma) ? c : null;
      }))).filter((c): c is Candidato => !!c && !vistos.has(c.ref)).slice(0, cupo);
      nativos.forEach((c) => vistos.add(c.ref));
      elegidos.push(...nativos);
    }
  };
  await explorar(consultas, POR_IDIOMA, 0.08, 0.28);

  // 3. NexLev: una consulta para todos los idiomas y hasta 2 canales más en cada uno.
  let aporta = false;
  if (plan.nexlev && conectadas().some((f) => f.id === 'nexlev')) {
    let videos: Hallazgo[] = [];
    if (!cuotaNexlev().quedan) b.avisos.push('NexLev no tiene más consultas por hoy.');
    else {
      paso('Preguntando a NexLev', 0.3);
      try {
        videos = await videosNexlev((consultas.find((c) => c.idioma === 'en') ?? consultas[0]).q, b.idiomas, yo.corte.signal);
        if (!videos.length) b.avisos.push('NexLev no encontró vídeos para este tema.');
      } catch (e) { seguir(); b.avisos.push(e instanceof Agotado ? 'NexLev no tiene más consultas por hoy.' : `${(e as Error).message}.`); }
    }
    const nuevos: Record<string, number> = {};
    let miradas = 0;
    for (const v of videos) {
      const ya = elegidos.find((c) => c.ref === v.canalId);
      if (ya) { ya.fuentes = ['NexLev']; aporta = true; continue; }
      if (v.idioma && (!b.idiomas.includes(v.idioma) || (nuevos[v.idioma] ?? 0) >= EXTRA)) continue;
      if (b.idiomas.every((i) => (nuevos[i] ?? 0) >= EXTRA)) break;
      if (++miradas > 40) break;
      seguir();
      const p = await fichaPublica(v.id), ref = v.canalId ?? p?.canal;
      const idioma = p && b.idiomas.find((i) => (!v.idioma || v.idioma === i) && (nuevos[i] ?? 0) < EXTRA && pareceIdioma([p.titulo], i));
      if (!idioma || !ref || ref === propio || vistos.has(ref)) continue;
      vistos.add(ref); nuevos[idioma] = (nuevos[idioma] ?? 0) + 1; aporta = true;
      elegidos.push({ ref, idioma, puntos: 0, fuentes: ['NexLev'], muestra: { id: v.id, titulo: p.titulo, vistas: v.vistas, segundos: 0, fecha: null } });
    }
  }

  // 3b. Segunda ronda: la IA mira lo encontrado e inventa otras búsquedas.
  if (traducidas && (plan.ronda === 'si' || (plan.ronda === 'si-falta' && !aporta))) {
    paso('Tu IA piensa más búsquedas', 0.32);
    const mas = await masConsultas(tema, consultas, elegidos.map((c) => ({ idioma: c.idioma, canal: c.muestra.canal ?? '', titulo: c.muestra.titulo })), b.idiomas, ia);
    seguir();
    if (mas) await explorar(b.idiomas.flatMap((idioma) => (mas[idioma] ?? []).map((q) => ({ idioma, q }))), EXTRA, 0.34, 0.4);
  }
  for (const idioma of b.idiomas) if (!elegidos.some((c) => c.idioma === idioma)) b.avisos.push(`No hay canales propios en ${IDIOMAS_YT.find((i) => i.codigo === idioma)!.nombre.toLowerCase()} para este tema.`);

  // 4. Cómo rinde cada canal.
  let leidos = 0;
  await deDosEnDos(elegidos, async (c) => {
    paso(`Estudiando «${c.muestra.canal ?? c.ref}»`, 0.4 + 0.4 * (leidos / elegidos.length));
    try {
      const d = await videosDeCanal(c.ref), m = medir(d.videos);
      leidos++;
      if (!m.videos.length || d.id === propio) return;
      // Un servicio puede dar el @nombre de un canal que ya estaba.
      const id = d.id || c.ref, doble = b.canales.find((x) => x.id === id);
      if (doble) { doble.fuentes = [...new Set([...(doble.fuentes ?? []), ...(c.fuentes ?? [])])]; return; }
      await Promise.all(m.videos.map(async (v) => { v.titulo = (await tituloOriginal(v.id)) ?? v.titulo; }));
      const subs = await suscriptores(id, d.usuario, d.nombre).catch((e) => { if (e instanceof Frenado) throw e; return null; });
      b.canales.push({ id, nombre: d.nombre, usuario: d.usuario, idioma: c.idioma, suscriptores: subs, hallado: { id: c.muestra.id, titulo: c.muestra.titulo, vistas: c.muestra.vistas || (d.videos.find((v) => v.id === c.muestra.id)?.vistas ?? 0) }, fuentes: c.fuentes, ...m });
      b.canales.sort((x, y) => interes(y) - interes(x));
      guardar(b);
    } catch (e) {
      // Un canal que no se deja leer (borrado, sin vídeos) no estropea la búsqueda.
      if (e instanceof Frenado || e instanceof Cancelada) throw e;
    }
  });

  // 5. ¿Faceless?
  if (mirar && b.canales.length) {
    paso('Mirando si son faceless', 0.82);
    const r = await mirarFaceless(b.canales.map((c) => ({ id: c.id, videos: c.videos.map((v) => v.id) })), ia);
    seguir();
    for (const c of b.canales) Object.assign(c, r[c.id]);
    if (!Object.keys(r).length) b.avisos.push('No se pudo mirar si los canales son faceless: hace falta una IA conectada en Ajustes.');
  }
  const pedida = MOTORES.find((m) => m.id === elegida)?.nombre, otras = [...ia.usadas].filter((n) => n !== pedida);
  if (pedida && otras.length) b.avisos.push(`${pedida} no estaba disponible para todo: también ha trabajado ${otras.join(' y ')}.`);
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.jpg')) fs.rmSync(path.join(dir, f));
}

// Canales de referencia guardados.
export const guardados = () => (db.prepare('SELECT datos, creado FROM tendencias_guardados ORDER BY creado DESC').all() as { datos: string; creado: string }[]).map((f) => ({ ...(JSON.parse(f.datos) as CanalYT), guardado: f.creado }));
export function guardarCanal(busquedaId: string, canalId: string) {
  const c = busqueda(busquedaId)?.canales.find((x) => x.id === canalId);
  if (!c) throw new Error('Ese canal ya no está en la búsqueda');
  db.prepare('INSERT INTO tendencias_guardados (id, datos, creado) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET datos = excluded.datos').run(c.id, JSON.stringify(c), ahora());
}
/** Un canal de cualquier búsqueda o de los guardados. */
export const canalConocido = (id: string) => guardados().find((c) => c.id === id) ?? (db.prepare('SELECT canales FROM tendencias_busquedas ORDER BY creado DESC').all() as { canales: string }[]).flatMap((f) => JSON.parse(f.canales) as CanalYT[]).find((c) => c.id === id);
export const olvidarCanal = (id: string) => { db.prepare('DELETE FROM tendencias_guardados WHERE id = ?').run(id); };
