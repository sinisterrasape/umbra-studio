// Tareas en segundo plano, de una en una. Tendencias tiene su turno (buscar, estudiar o desmontar un vídeo): todas consultan YouTube y así no se acumulan. Productos tiene el suyo.
import type { ChildProcess } from 'node:child_process';
import { CERRADA, enganchar, parado } from '../programas.js';

export class Cancelada extends Error {}
export interface Tarea {
  id: string; cancelada: boolean; proceso: ChildProcess | null; corte: AbortController;
  /** Lanza Cancelada si la persona la ha parado. */
  seguir: () => void;
  alLanzar: (p: ChildProcess | null) => void;
}

/** Un turno propio. «ocupado»: lo que se dice si ya hay otra tarea en marcha. */
export function crearTurno(ocupado: string) {
  let actual: Tarea | null = null;

  /** Empieza una tarea en segundo plano. «fin» recibe null si terminó bien, o el motivo por el que no. */
  function empezarTarea(id: string, hacer: (t: Tarea) => Promise<void>, fin: (motivo: { cancelada: boolean; texto: string } | null) => void) {
    libre();
    const t: Tarea = actual = {
      id, cancelada: false, proceso: null, corte: new AbortController(),
      seguir: () => { if (t.cancelada) throw new Cancelada(); },
      alLanzar: (p) => { t.proceso = p; if (t.cancelada) p?.kill(); },
    };
    void hacer(t).then(() => null, (e) => ({ cancelada: t.cancelada, texto: t.cancelada ? 'Cancelada' : e instanceof Error ? e.message : String(e) }))
      .then((m) => { actual = null; fin(m); });
  }
  function libre() { if (parado()) throw new Error(CERRADA); if (actual) throw new Error(ocupado); }
  const enMarcha = (id: string) => actual?.id === id;
  function cancelar() {
    if (!actual) return;
    actual.cancelada = true;
    actual.proceso?.kill();
    actual.corte.abort();
  }
  enganchar(cancelar);
  return { empezarTarea, libre, enMarcha, cancelar };
}
export const { empezarTarea, libre, enMarcha, cancelar } = crearTurno('Tendencias ya está trabajando en otra cosa: espera a que termine o cancélala');

/** Hace las tareas de dos en dos. Si YouTube frena, no empieza ninguna más. */
export async function deDosEnDos<T>(xs: T[], hacer: (x: T) => Promise<void>) {
  const cola = [...xs]; let roto: unknown = null;
  await Promise.all([0, 1].map(async () => {
    while (cola.length && !roto) { const x = cola.shift()!; try { await hacer(x); } catch (e) { roto ??= e; } }
  }));
  if (roto) throw roto;
}
