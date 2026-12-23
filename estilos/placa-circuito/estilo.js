// Placa de circuito: máscara verde, pistas en ángulos de 45°, cobre, chips negros y pulsos de luz que viajan.
import { H, W, clamp, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, R, alfa, enRuta, mezcla, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#0c4a34', tinta: '#052419', claro: '#f0f7ee', oscuro: '#062a1d', rojo: '#ff5b45', naranja: '#e08a4a', amarillo: '#ffe27a', verde: '#5dffa8', azul: '#a8f0ff', morado: '#b7a0ff', rosa: '#ff9cb4', marron: '#b8703e', gris: '#8fb3a3', piel: '#e8b48a', pelo: '#062a1d' },
  ancho: 3, borde: 'claro', mano: 0, relleno: 'plano', trazo: 'plano', volumen: .1, fuente: '"Share Tech Mono", Consolas, monospace', titulo: '"Share Tech Mono", Consolas, monospace', acabado: [paso.brillo(.72, 18, .6), paso.grano(.03, 0), paso.vineta(.45, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Placa: máscara verde con pistas de fondo, vías y marcas. semilla cambia el trazado. */
export function placa(semilla = 1) { K.forma(R(-W, -H, W * 3, H * 3), 'papel', { borde: false, volumen: false }); for (let i = 0; i < 34; i++) { const x = hash(i + semilla) * W * 1.2 - W * .1, y = hash(i + 40 + semilla) * H * 1.1, l = 180 + hash(i + 9) * 420, d = hash(i + 3) > .5 ? 1 : -1, k = 60 + hash(i + 6) * 90; for (let j = 0; j < 3; j++) K.linea(LIN([x, y + j * 15], [x + l, y + j * 15], [x + l + k, y + j * 15 + d * k], [x + l + k + 160, y + j * 15 + d * k]), { w: 5, color: '#0f5c41' }); } for (let i = 0; i < 46; i++) via(hash(i * 3 + semilla) * W, hash(i * 5 + semilla) * H, 8, '#2f7d5c'); }
export const via = (x, y, r = 12, col = 'marron') => { K.forma(E(x, y, r), col, { borde: false }); K.forma(E(x, y, r * .45), 'tinta', { borde: false, volumen: false }); };
/** Ruta de pista con esquinas a 45°: ruta([[x, y]…]) → trazado para pista y corriente. */
export const ruta = (ps) => { const s = [ps[0]]; for (let i = 1; i < ps.length; i++) { const [a, b] = s.at(-1), [c, d] = ps[i], dx = c - a, dy = d - b, m = Math.min(Math.abs(dx), Math.abs(dy)); if (m > 1 && Math.abs(Math.abs(dx) - Math.abs(dy)) > 1) s.push(Math.abs(dx) > Math.abs(dy) ? [c - Math.sign(dx) * m, b] : [a, d - Math.sign(dy) * m]); s.push([c, d]); } return LIN(...s); };
/** Pista de cobre o serigrafía; u la traza. */
export const pista = (tr, u = 1, o = {}) => { if (u <= 0) return; K.linea(tr, { w: (o.w ?? 12) + 8, color: '#083726', u }); K.linea(tr, { w: o.w ?? 12, color: o.color ?? '#2f9c70', u }); };
/** Pulsos de luz por la pista: corriente(trazado, { n, v (vueltas/s), color, w, u }). */
export const corriente = (tr, o = {}) => { const n = o.n ?? 4, L = o.cola ?? .07, col = o.color ?? 'amarillo'; for (let i = 0; i < n; i++) { const f = ((K.t * (o.v ?? .4) + i / n) % 1) * (1 + L); for (let j = 0; j < 12; j++) { const a = f - L * j / 12, b = f - L * (j + 1) / 12; if (b < 0 || a > (o.u ?? 1)) continue; const p = enRuta(tr, clamp(a)), q = enRuta(tr, clamp(b)); K.linea(LIN([p[0], p[1]], [q[0], q[1]]), { w: (o.w ?? 9) * (1 - j / 15), color: j < 3 ? 'claro' : col, alfa: 1 - j / 13 }); } } };
/** Chip negro con patillas y rótulo: chip(x, y, w, h, 'TEXTO', { luz: 0–1, color }) centrado. */
export function chip(x, y, w, h, s, o = {}) { const n = Math.round(w / 46), m = Math.round(h / 46); for (let i = 0; i < n; i++) for (const q of [-1, 1]) K.forma(R(x - w / 2 + (i + .5) * w / n - 8, y + q * h / 2 - (q < 0 ? 24 : 0), 16, 24), '#c9d2cc', { borde: false }); for (let i = 0; i < m; i++) for (const q of [-1, 1]) K.forma(R(x + q * w / 2 - (q < 0 ? 24 : 0), y - h / 2 + (i + .5) * h / m - 8, 24, 16), '#c9d2cc', { borde: false }); K.forma(R(x - w / 2, y - h / 2, w, h, 10), '#15191a', { borde: false }); K.forma(E(x - w / 2 + 26, y - h / 2 + 26, 9), '#2c3335', { borde: false, volumen: false }); if (o.luz) K.linea(R(x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 8), { w: 5, color: o.color ?? 'verde', alfa: o.luz }); if (s) { const z = Math.min(o.size ?? 60, w * .78 / K.mide(s, 1)); K.texto(s, x, y + z * (o.sub ? .1 : .34), z, { align: 'center', color: 'claro' }); } if (o.sub) K.texto(o.sub, x, y + h / 2 - 24, 42, { align: 'center', color: 'amarillo' }); }
/** Luz que se enciende (u 0–1). */
export const led = (x, y, r, col = 'verde', u = 1) => { K.forma(R(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4, r * .3), '#dfe8e0', { borde: false }); K.forma(E(x, y, r), mezcla('#37463e', K.color(col), u), { borde: false, volumen: false }); if (u > .3) { const g = K.c.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, alfa(K.color(col), .5 * u)); g.addColorStop(1, alfa(K.color(col), 0)); K.c.fillStyle = g; K.c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); } };
/** Dibujo en serigrafía blanca: silueta de línea sobre la placa. */
export const serigrafia = (n, x, y, h, o = {}) => K.objeto(n, x, y, h, { color: 'papel', color2: 'papel', colorPiel: 'papel', ...o });
/** Rótulo grabado: titular con su referencia técnica. */
export const rotulo = (s, x, y, size, u, o = {}) => { K.texto(s, x, y, size, { titulo: true, color: o.color ?? 'claro', align: o.align, u: clamp(u), max: o.max }); if (o.sub) K.texto(o.sub, x, y + size * .62, size * .36, { color: 'gris', align: o.align, alfa: seg(u, .6, 1) }); };
