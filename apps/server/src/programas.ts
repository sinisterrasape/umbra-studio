// Todo programa que lanza Umbra (IA, ffmpeg, Remotion, voces…) pasa por aquí, para poder pararlos todos a la vez cuando se retira el permiso.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';

export const CERRADA = 'Umbra está cerrada: no tienes acceso en este momento';
const vivos = new Set<ChildProcess>();
const alParar: (() => void)[] = [], alSeguir: (() => void)[] = [];
let parados = false;

/** ¿Está todo parado? Mientras lo esté, no se lanza nada. */
export const parado = () => parados;
/** Lo que hay que hacer, además, al parar y al volver a abrir. */
export function enganchar(parar: () => void, seguir?: () => void) { alParar.push(parar); if (seguir) alSeguir.push(seguir); }
export function vigilar<T extends ChildProcess>(h: T): T {
  vivos.add(h);
  const fuera = () => vivos.delete(h);
  h.once('close', fuera); h.once('error', fuera);
  return h;
}
const cada = (fs: (() => void)[]) => { for (const f of fs) try { f(); } catch (e) { console.error(e); } };
export function pararTodo() {
  if (parados) return;
  parados = true;
  // Primero cada parte lo apunta como cancelado; después se cierra lo que siga vivo.
  cada(alParar);
  for (const h of vivos) matarArbol(h);
}
export function seguirTodo() {
  if (!parados) return;
  parados = false;
  cada(alSeguir);
}

export function matarArbol(h: ChildProcess) {
  if (process.platform === 'win32' && h.pid) spawn('taskkill', ['/pid', String(h.pid), '/T', '/F'], { windowsHide: true });
  else if (h.pid) {
    // En Mac los programas que lanzó el trabajo (ffmpeg, Blender) no mueren con él: se paran uno a uno.
    const hijos = new Map<number, number[]>();
    for (const l of (spawnSync('ps', ['-axo', 'pid=,ppid='], { encoding: 'utf8' }).stdout ?? '').split('\n')) {
      const [pid, padre] = l.trim().split(/\s+/).map(Number);
      if (pid) hijos.set(padre, [...(hijos.get(padre) ?? []), pid]);
    }
    const parar = (pid: number) => { for (const x of hijos.get(pid) ?? []) parar(x); try { process.kill(pid, 'SIGTERM'); } catch { /* ya terminó */ } };
    parar(h.pid);
  }
}
