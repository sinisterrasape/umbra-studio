// El medidor: cuánto tarda y qué gasta cada paso (turnos de IA y programas). Solo apunta; si falla, el vídeo sigue igual.
// Los tokens los dice cada IA. Procesador, memoria y gráfica son de todo el equipo mientras dura el paso: es una aproximación.
import { execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { db } from '../db.js';
import { estilo as cargarEstilo } from '../estilos/cargador.js';
import type { ResultadoIA, UsoIA } from '../motores/tipos.js';

db.exec(`CREATE TABLE IF NOT EXISTS medidas (
  id INTEGER PRIMARY KEY AUTOINCREMENT, proyecto_id TEXT, familia TEXT, estilo TEXT, fase TEXT, duracion REAL,
  tipo TEXT NOT NULL, nombre TEXT NOT NULL, modelo TEXT, esfuerzo TEXT, inicio TEXT NOT NULL, segundos REAL NOT NULL, espera REAL, ok INTEGER NOT NULL,
  nuevos INTEGER, releidos INTEGER, salida INTEGER, pensado INTEGER, arranque INTEGER, llamadas INTEGER, negadas INTEGER, parcial INTEGER,
  cpu REAL, ram REAL, gpu REAL, vram REAL, compartido INTEGER, equipo TEXT, sesion TEXT
)`);

const GB = 1024 ** 3, CADA = 5000;
export const EQUIPO = `${process.platform} · ${os.cpus()[0]?.model.trim() ?? '?'} · ${os.cpus().length} hilos · ${Math.round(os.totalmem() / GB)} GB`;

export interface Datos {
  proyectoId?: string | null; fase?: string | null; tipo: 'ia' | 'programa'; nombre: string; modelo?: string; esfuerzo?: string; espera?: number;
}

/** Familia (estilos que comparten instrucciones, p. ej. los 99 de la biblioteca) y duración pedida de un vídeo. */
export function deProyecto(p: { estilo: string; opciones: string | null } | undefined) {
  if (!p) return { estilo: null, familia: null, duracion: null };
  let familia = p.estilo, duracion: number | null = null;
  try {
    const suya = Object.values(cargarEstilo(p.estilo)?.fases ?? {}).find((f) => f.instrucciones)?.instrucciones;
    familia = suya?.match(/_comun\/([\w-]+)\//)?.[1] ?? p.estilo;
  } catch { /* estilo quitado o con errores */ }
  try {
    const o = JSON.parse(p.opciones ?? '{}'), e = o.estilo ?? {};
    duracion = (o.horizontal ? Number(e.duracion) || 0 : 0) + (o.vertical ? Number(e.duracion_short) || 0 : 0) || null;
  } catch { /* sin opciones */ }
  return { estilo: p.estilo, familia, duracion };
}

// ---------- el equipo ----------
const relojes = () => os.cpus().reduce((a, c) => { const t = Object.values(c.times).reduce((x, y) => x + y, 0); return { total: a.total + t, libre: a.libre + c.times.idle }; }, { total: 0, libre: 0 });
const orden = (cmd: string, args: string[]) => new Promise<string | null>((r) => execFile(cmd, args, { windowsHide: true, timeout: 4000 }, (e, s) => r(e ? null : s)));
/** En Mac, «libre» no cuenta la memoria que el sistema puede soltar: se suma con vm_stat. */
export function libreMac(s: string): number | null {
  const pagina = Number(s.match(/page size of (\d+)/)?.[1]), n = (k: string) => Number(s.match(new RegExp(`Pages ${k}:\\s+(\\d+)`))?.[1] ?? 0);
  return pagina ? pagina * (n('free') + n('inactive') + n('speculative') + n('purgeable')) : null;
}
async function memoria() {
  const libre = process.platform === 'darwin' ? libreMac(await orden('vm_stat', []) ?? '') ?? os.freemem() : os.freemem();
  return (os.totalmem() - libre) / GB;
}
let sinNvidia = false;
/** Solo con NVIDIA. En Mac y en otras gráficas no hay forma común de saberlo sin permisos: queda vacío. */
async function grafica(): Promise<{ uso: number; mem: number } | null> {
  if (sinNvidia || process.platform === 'darwin') return null;
  const s = await orden('nvidia-smi', ['--query-gpu=utilization.gpu,memory.used', '--format=csv,noheader,nounits']);
  const [uso, mb] = (s ?? '').split('\n')[0].split(',').map(Number);
  if (s === null || !Number.isFinite(uso)) { sinNvidia = true; return null; }
  return { uso, mem: (mb || 0) / 1024 };
}

interface Abierta { programa: boolean; compartido: boolean; ram: number[]; gpu: { uso: number; mem: number }[] }
const abiertas = new Set<Abierta>();
let reloj: NodeJS.Timeout | null = null, mirando = false;
async function mirar() {
  if (mirando) return;
  mirando = true;
  const para = [...abiertas];
  const [m, g] = await Promise.all([memoria(), grafica()]);
  for (const a of para) { a.ram.push(m); if (g) a.gpu.push(g); }
  mirando = false;
}

/** Empieza a medir un paso. Devuelve cómo cerrarlo; cerrarlo dos veces no hace nada. */
export function medir(d: Datos): (ok: boolean, r?: ResultadoIA) => void {
  const a: Abierta = { programa: d.tipo === 'programa', compartido: false, ram: [], gpu: [] }, t0 = Date.now(), c0 = relojes(), inicio = new Date().toISOString();
  if (a.programa) for (const x of abiertas) if (x.programa) x.compartido = a.compartido = true;
  abiertas.add(a);
  void mirar().catch(() => {});
  reloj ??= setInterval(() => void mirar().catch(() => { mirando = false; }), CADA).unref();
  return (ok, r) => {
    if (!abiertas.delete(a)) return;
    if (!abiertas.size && reloj) { clearInterval(reloj); reloj = null; }
    try {
      const c1 = relojes(), total = c1.total - c0.total, segundos = (Date.now() - t0) / 1000;
      const media = (x: number[]) => (x.length ? x.reduce((s, y) => s + y, 0) / x.length : null);
      const p = d.proyectoId ? db.prepare('SELECT estilo, opciones FROM proyectos WHERE id = ?').get(d.proyectoId) as { estilo: string; opciones: string | null } | undefined : undefined;
      guardar({
        ...d, ...deProyecto(p), inicio, segundos, ok, r, equipo: EQUIPO, compartido: a.compartido,
        cpu: segundos >= 1 && total > 0 ? 100 * (1 - (c1.libre - c0.libre) / total) : null,
        ram: a.ram.length > 1 ? Math.max(0, Math.max(...a.ram) - a.ram[0]) : null,
        gpu: a.gpu.length > 1 ? media(a.gpu.map((x) => x.uso)) : null, vram: a.gpu.length > 1 ? Math.max(...a.gpu.map((x) => x.mem)) : null,
      });
    } catch (e) { console.warn('medidor:', e instanceof Error ? e.message : e); }
  };
}

export interface Medida extends Datos {
  familia: string | null; estilo: string | null; duracion: number | null; inicio: string; segundos: number; ok: boolean; r?: ResultadoIA;
  cpu?: number | null; ram?: number | null; gpu?: number | null; vram?: number | null; compartido?: boolean; equipo?: string | null;
}
export function guardar(m: Medida) {
  const sesion = m.r?.sesionId ?? null, u = m.r?.uso?.acumulado && sesion ? sinLoAnterior(m.r.uso, sesion) : m.r?.uso, red = (x?: number | null) => (x == null ? null : Math.round(x * 10) / 10);
  db.prepare(`INSERT INTO medidas (proyecto_id, familia, estilo, fase, duracion, tipo, nombre, modelo, esfuerzo, inicio, segundos, espera, ok,
    nuevos, releidos, salida, pensado, arranque, llamadas, negadas, parcial, cpu, ram, gpu, vram, compartido, equipo, sesion) VALUES (${Array(28).fill('?').join(', ')})`)
    .run(m.proyectoId ?? null, m.familia, m.estilo, m.fase ?? null, m.duracion, m.tipo, m.tipo === 'programa' ? nombreCorto(m.nombre) : m.nombre, m.modelo ?? null, m.esfuerzo ?? null,
      m.inicio, red(m.segundos), red(m.espera), m.ok ? 1 : 0, u?.nuevos ?? null, u?.releidos ?? null, u?.salida ?? null, u?.pensado ?? null, u?.arranque ?? null, u?.llamadas ?? null,
      m.r?.negadas ?? null, u ? (u.parcial ? 1 : 0) : null, red(m.cpu), red(m.ram), red(m.gpu), red(m.vram), m.compartido ? 1 : 0, m.equipo ?? null, sesion);
}
/** Hay IA que, al seguir una conversación, cuentan todo desde el principio: se quita lo que ya se apuntó de ella. */
function sinLoAnterior(u: UsoIA, sesion: string): UsoIA {
  const a = db.prepare('SELECT total(nuevos) AS nuevos, total(releidos) AS releidos, total(salida) AS salida, total(pensado) AS pensado FROM medidas WHERE sesion = ?').get(sesion) as Required<Pick<UsoIA, 'nuevos' | 'releidos' | 'salida' | 'pensado'>>;
  const menos = (x: number, y: number) => Math.max(0, x - y);
  return { ...u, nuevos: menos(u.nuevos, a.nuevos), releidos: menos(u.releidos, a.releidos), salida: menos(u.salida, a.salida), pensado: menos(u.pensado ?? 0, a.pensado) };
}
/** Sin rutas de este PC: solo el nombre de cada archivo. */
const nombreCorto = (s: string) => s.replace(/"((?:[A-Za-z]:)?[\\/][^"]*)"/g, (_, x: string) => `"${path.win32.basename(x)}"`).replace(/(^|[\s"'=])((?:[A-Za-z]:)?[\\/][^"'\s]*)/g, (_, a: string, x: string) => a + path.win32.basename(x)).slice(0, 120);
