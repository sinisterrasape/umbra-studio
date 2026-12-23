// Cartel suizo: la letra es la imagen. Retícula, rojo, negro, blanco y movimiento exacto.
import { H, TAU, W, clamp, eio, elige, eo, lerp } from './base.js';
import { paso } from './gpu.js';
import { E, R, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f4f3ef', tinta: '#0d0d0d', claro: '#ffffff', oscuro: '#0d0d0d', rojo: '#e3170a', naranja: '#e3170a', amarillo: '#e3170a', verde: '#0d0d0d', azul: '#0d0d0d', morado: '#0d0d0d', rosa: '#e3170a', marron: '#0d0d0d', gris: '#c9c7c0', piel: '#f4f3ef' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Inter, "Segoe UI", sans-serif', titulo: 'Inter, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 700, acabado: [paso.grano(.025, 0)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Retícula: col(i) = x de la columna i (0–12), fila(i) = y de la fila i (0–8, dentro de la zona libre). */
export const MARGEN = elige(90, 70);
export const col = (i) => MARGEN + (W - MARGEN * 2) * i / 12;
export const fila = (i) => elige(70, 150) + (elige(880, 1340) - elige(70, 150)) * i / 8;
export const fondo = (c1) => { const c = K.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = K.color(c1); c.fillRect(0, 0, W, H); c.restore(); };
/** Palabra gigante ajustada a un ancho: entra desde abajo de su línea. Devuelve su tamaño. */
export function gigante(s, x, y, ancho, u, o = {}) { const z = Math.min(o.max ?? 900, ancho / K.mide(s, 100, { titulo: true, tracking: -5 }) * 100), k = eo(clamp(u)); if (k > 0) { const c = K.c; c.save(); if (o.mascara !== false) { c.beginPath(); c.rect(-W, y - z * .86, W * 3, z * (o.bajo ?? 1.12)); c.clip(); } K.texto(s, x + (o.dx ?? 0) * (1 - k), y + (1 - k) * z * (o.dx ? 0 : 1.05), z, { titulo: true, tracking: -z * .05, color: o.color ?? 'tinta', align: o.align, giro: o.giro }); c.restore(); } return z; }
/** Bloque de color que crece desde un lado: 'izq' | 'der' | 'arr' | 'aba'. */
export const bloque = (x, y, w, h, c1, u, desde = 'izq') => { const k = eio(clamp(u)); if (k > 0) K.forma(R(desde === 'der' ? x + w * (1 - k) : x, desde === 'aba' ? y + h * (1 - k) : y, 'izqder'.includes(desde) ? w * k : w, 'arraba'.includes(desde) ? h * k : h), c1); };
/** Texto pequeño de apoyo en columna. */
export const nota = (s, x, y, u, o = {}) => K.texto(s, x, y + (1 - eo(clamp(u))) * 20, o.size ?? elige(38, 44), { peso: 400, color: o.color ?? 'tinta', alfa: clamp(u), max: o.max ?? elige(420, 460), align: o.align });
/** Arcos o rayas concéntricas de cartel. */
export const arcos = (x, y, r0, n, paso1, c1, u, a0 = 0, a1 = TAU) => { for (let i = 0; i < n; i++) { const k = eio(clamp(u * 1.6 - i / n * .6)), r = r0 + i * paso1; if (k > 0) K.linea(E(x, y, r, r, a0, lerp(a0, a1, k)), { w: paso1 * .5, color: c1 }); } };
