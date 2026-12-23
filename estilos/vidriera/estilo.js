// Vidriera: teselas de vidrio con plomo, en un muro oscuro; la luz recorre la ventana y la enciende.
import { H, V, W, azar, elige, hash, lerp } from './base.js';
import { paso } from './gpu.js';
import { PL, alfa, claro, fijo, mezcla, oscuro, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#0c0b12', tinta: '#0b0a0f', claro: '#fff0c4', oscuro: '#161320', rojo: '#c21f2c', naranja: '#e4762a', amarillo: '#f2bd3a', verde: '#2f8a55', azul: '#2458b8', morado: '#6a3aa0', rosa: '#e08aa0', marron: '#8a4a2a', gris: '#7d8fa8', piel: '#f3cfa2', pelo: '#6a3a20', cielo: '#4a90d0' },
  ancho: 8, borde: 'tinta', mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Cormorant Garamond", Georgia, serif', titulo: '"Uncial Antiqua", Georgia, serif', peso: 700, acabado: [paso.brillo(.6, 24, .7), paso.grano(.05, 0), paso.vineta(.4, .34)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Zona de la ventana: arco apuntado. */
export const VANO = V ? { x: 90, y: 130, w: 900, h: 1220 } : { x: 260, y: 40, w: 1400, h: 860 };
export const ojiva = (v = VANO) => { const m = v.x + v.w / 2, a = v.h * elige(.34, .3), p = []; for (let i = 0; i <= 16; i++) { const f = i / 16; p.push([lerp(v.x, m, Math.sin(f * Math.PI / 2 * .96) / Math.sin(Math.PI / 2 * .96) * f + (1 - f) * f * .1), v.y + a - a * Math.sin(f * Math.PI / 2)]); } return PL([[v.x, v.y + v.h], ...p, ...p.slice(0, -1).reverse().map(([x, y]) => [m * 2 - x, y]), [v.x + v.w, v.y + v.h]]); };
/** Convierte un trazado en teselas de vidrio de tonos vecinos con su plomo. o: { n: tamaño medio, on: 0–1 encendido, semilla }. */
export function vidrio(tr, col, o = {}) {
  const c = K.c, h = K.color(col), on = o.on ?? 1, tam = o.n ?? 110, s = o.semilla ?? 1; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of tr.s) for (const [x, y] of q.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  K.recorta(tr, () => { const P = (i, j) => [x0 + (i + (hash(i * 7.1 + j * 13.7 + s) - .5) * .7) * tam, y0 + (j + (hash(i * 3.3 + j * 9.1 + s + 4) - .5) * .7) * tam], ni = Math.ceil((x1 - x0) / tam) + 1, nj = Math.ceil((y1 - y0) / tam) + 1; for (let i = -1; i < ni; i++) for (let j = -1; j < nj; j++) { const a = P(i, j), b = P(i + 1, j), d = P(i + 1, j + 1), e = P(i, j + 1); const tri = hash(i + j * 5 + s) > .5 ? [[a, b, d], [a, d, e]] : [[a, b, d, e]]; tri.forEach((t, k) => { const r = hash(i * 11 + j * 17 + k * 5 + s), v = mezcla(r > .5 ? claro(h, (r - .5) * .55) : oscuro(h, (.5 - r) * .6), '#0c0b14', .78 * (1 - on)); c.beginPath(); t.forEach((q, z) => (z ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); const g = c.createLinearGradient(a[0], a[1], d[0], d[1]); g.addColorStop(0, claro(v, .14 * on)); g.addColorStop(1, oscuro(v, .16)); c.fillStyle = g; c.fill(); c.strokeStyle = '#0b0a0f'; c.lineWidth = o.plomo ?? 4.5; c.stroke(); }); } });
  K.linea(tr, { w: o.w ?? 9, color: 'tinta', mano: 0 }); K.linea(tr, { w: 1.6, color: '#5b5a68', alfa: .6, mano: 0 });
}
/** Pieza única de vidrio (caras, manos, astros). */
export const pieza = (tr, col, o = {}) => { K.forma(tr, mezcla(K.color(col), '#0c0b14', .78 * (1 - (o.on ?? 1))), { w: o.w ?? 8, borde: 'tinta' }); };
/** Haz de luz de color que cae desde la ventana. */
export function rayo(x, y, ang, ancho, u, col = 'claro') { const c = K.c, h = K.color(col), l = Math.hypot(W, H); c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.rotate(ang * Math.PI / 180); const d = c.createLinearGradient(0, 0, l, 0); d.addColorStop(0, alfa(h, .3 * u)); d.addColorStop(1, alfa(h, 0)); c.fillStyle = d; c.beginPath(); c.moveTo(0, -ancho * .3); c.lineTo(l, -ancho); c.lineTo(l, ancho); c.lineTo(0, ancho * .3); c.fill(); c.restore(); }
/** Muro de piedra alrededor del vano. */
export function muro() { fijo(K.g, 'muro', (c) => { c.save(); c.beginPath(); c.rect(0, 0, W, H); const o = ojiva(); o.s[0].p.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.clip('evenodd'); c.fillStyle = '#15131b'; c.fillRect(0, 0, W, H); const q = azar(5); for (let y = 0; y < H; y += 72) for (let x = -60 * (y / 72 % 2); x < W; x += 150) { c.fillStyle = `rgba(150,140,165,${.03 + q() * .06})`; c.fillRect(x + 3, y + 3, 144, 66); } c.restore(); }); K.linea(ojiva(), { w: 22, color: '#2b2733', mano: 0 }); K.linea(ojiva(), { w: 5, color: '#5b5365', mano: 0 }); }
