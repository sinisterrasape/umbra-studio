import { EventEmitter } from 'node:events';
import { db } from './db.js';
import { ahora } from './util.js';

export interface Evento { id: number; proyecto_id: string; fase: string | null; tipo: string; datos: Record<string, unknown>; ts: string }

/** Bus de eventos en vivo (SSE) con copia en SQLite para reabrir un proyecto y ver su historial. */
export const bus = new EventEmitter();
bus.setMaxListeners(100);

const insertar = db.prepare('INSERT INTO eventos (proyecto_id, fase, tipo, datos, ts) VALUES (?, ?, ?, ?, ?)');

export function emitir(proyectoId: string, fase: string | null, tipo: string, datos: Record<string, unknown> = {}): Evento {
  const ts = ahora();
  const r = insertar.run(proyectoId, fase, tipo, JSON.stringify(datos), ts);
  const ev: Evento = { id: Number(r.lastInsertRowid), proyecto_id: proyectoId, fase, tipo, datos, ts };
  bus.emit(`p:${proyectoId}`, ev);
  bus.emit('global', ev);
  return ev;
}

export function eventosDe(proyectoId: string, desde = 0, limite = 500): Evento[] {
  const filas = db.prepare('SELECT * FROM eventos WHERE proyecto_id = ? AND id > ? ORDER BY id DESC LIMIT ?').all(proyectoId, desde, limite) as (Omit<Evento, 'datos'> & { datos: string })[];
  return filas.reverse().map((f) => ({ ...f, datos: JSON.parse(f.datos) }));
}
