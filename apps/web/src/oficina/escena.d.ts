import type { Foto } from './datos';

export const ASPECTO: Record<string, { color: number }>;
export const SALAS: { id: string; nombre: string }[];
export interface Escena {
  poner: (f: Foto) => void; cerrar: () => void; noche: (si: boolean) => void; zoom: (veces: number) => void; centrar: () => void;
  /** Los nombres que flotan sobre cada personaje: la escena los mueve y mide. */
  etiquetas: Map<string, HTMLElement & { medida?: [number, number] | null }>;
  donde: () => Record<string, { lugar?: string; anda: boolean; lleva: boolean }>;
}
/** `alPulsar` recibe el personaje pulsado, o «sin-3d» si la tarjeta gráfica deja de responder. */
export function crearOficina(caja: HTMLElement, alPulsar: (id: string) => void): Escena;
