// Isla poligonal: mundo de hexágonos facetados flotando en un cielo enorme; brota, crece y cambia con la luz del día.
import { TAU, back, clamp, eo, hash, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { claro, mezcla, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#1c2050', tinta: '#141838', claro: '#fff8ec', oscuro: '#141838', rojo: '#d85a48', naranja: '#f0944c', amarillo: '#ffd070', verde: '#5a9a54', azul: '#3f7fb4', morado: '#6a5aa0', rosa: '#f0a0b0', marron: '#7a5438', gris: '#8c8c98', piel: '#f0c0a0', pelo: '#4a3028' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Jost, "Segoe UI", sans-serif', titulo: 'Jost, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 700,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: ['#4a90c8', '#d8eef4'], facetas: true, sol: { de: [-7, 10, 6], color: '#fff0d4', fuerza: 3 }, relleno: ['#d0e4ff', '#8a7a68', 1.2], reflejos: .12, brillo: .3, umbral: .92, desenfoque: .25, radio: 16 });
/** Momentos del día para M.fotograma: M.fotograma(fn, hora(0…1)) — 0 mañana, .5 atardecer, 1 noche. */
export function hora(k) { const l = [['#4a90c8', '#d8eef4', '#fff0d4', 3, '#d0e4ff', 1.2], ['#5a4a90', '#f8a878', '#ffb070', 2.8, '#c8a8d8', .9], ['#060a28', '#2a2c6c', '#8fa8ff', .7, '#4a5aa8', .55]], q = clamp(k) * 2, i = Math.min(1, Math.floor(q)), u = q - i, [a, b] = [l[i], l[i + 1]], m = (n) => mezcla(a[n], b[n], u); return { cielo: [m(0), m(1)], sol: { color: m(2), fuerza: lerp(a[3], b[3], u), de: [-7 + k * 4, 10 - k * 3, 6] }, relleno: [m(4), '#4a4048', lerp(a[5], b[5], u)] }; }
/** Casillas hexagonales en anillos: [q, r] → [x, z]. */
export const casilla = (q, r, s = 1) => [(q + r / 2) * 1.732 * s * .58, r * 1.5 * s * .58];
/** Isla: isla(radio, u, { altura(q, r) → alto, color(q, r, alto) → color, agua: true }). Con u brota del centro hacia fuera. Devuelve la lista [{ q, r, x, z, y, u }]. */
export function isla(n, u = 1, o = {}) { const l = []; for (let q = -n; q <= n; q++) for (let r = -n; r <= n; r++) { const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); if (dist > n || (dist === n && hash(q * 7 + r * 13) > .72)) continue; const k = eo(seg(u, dist / (n + 1) * .7, dist / (n + 1) * .7 + .3)); if (k <= 0) continue; const [x, z] = casilla(q, r), h = o.altura?.(q, r) ?? .5 + (1 - dist / n) * .5 + hash(q * 3 + r * 5) * .25, y = h * k, col = o.color?.(q, r, h) ?? (dist >= n ? '#e4cc90' : hash(q + r * 9) > .5 ? 'verde' : '#6cab5c'); M.hexagono(x, y - .3, z, 1.14, .3, 1.14, col); M.hexagono(x, y - .3 - (1.4 + (1 - dist / n) * 1.6) * k, z, 1.12, (1.4 + (1 - dist / n) * 1.6) * k, 1.12, dist % 2 ? 'marron' : '#8c6444'); l.push({ q, r, x, z, y, u: k, dist }); } if (o.agua !== false) { M.hexagono(0, -1.1, 0, (n + 1.1) * 2.06, .75, (n + 1.1) * 2.06, 'azul', { giro: 30, materia: 'agua' }); for (let i = 0; i < 26; i++) { const g = hash(i) * TAU + K.t * .03, q = (n + .1 + hash(i + 4) * .6) * .92; M.caja(Math.cos(g) * q, -.35, Math.sin(g) * q, .4, .02, .05, 'claro', { giro: -g * 57 + 90 }); } } return l; }
const brota = (x, y, z, u, fn, giro = 0) => { if (u > 0) M.en(x, y, z, { escala: back(clamp(u)), giro }, fn); };
/** Vegetación y construcciones que brotan con u: pino, arbol, roca, casa, torre, molino. (x, y, z) = pie. */
export const pino = (x, y, z, h = 1.2, u = 1, col = '#3a7a4c') => brota(x, y, z, u, () => { M.cilindro(0, 0, 0, .12, h * .3, .12, 'marron'); for (let i = 0; i < 3; i++) M.cono(0, h * (.2 + i * .24), 0, h * (.62 - i * .15), h * .38, h * (.62 - i * .15), i % 2 ? claro(K.color(col), .08) : col); });
export const arbol = (x, y, z, h = 1.2, u = 1, col = 'verde') => brota(x, y, z, u, () => { M.cilindro(0, 0, 0, .12, h * .5, .12, 'marron'); M.gema(0, h * .7, 0, h * .7, h * .7, h * .7, col); });
export const roca = (x, y, z, s = .5, u = 1) => brota(x, y, z, u, () => M.roca(0, s * .3, 0, s, s, s, 'gris'));
export const casa = (x, y, z, u = 1, o = {}) => brota(x, y, z, u, () => { const s = o.tam ?? .62; M.caja(0, 0, 0, s, s * .7, s * .8, o.pared ?? 'claro'); M.tejado(0, s * .7, 0, s * 1.2, s * .55, s * .95, o.techo ?? 'rojo'); const l = o.luz ?? 0, c = mezcla('#5a6a80', '#ffd880', l); for (const k of [-1, 1]) M.caja(k * s * .24, s * .24, s * .4, s * .18, s * .22, .03, c, { materia: l > .3 ? 'luz' : 'mate' }); }, o.giro ?? 0);
export const torre = (x, y, z, h = 2.4, u = 1, luz = 0, col = 'claro') => brota(x, y, z, u, () => { M.cilindro(0, 0, 0, .6, h, .6, col); M.cilindro(0, h * .5, 0, .62, h * .14, .62, 'rojo'); M.cilindro(0, h, 0, .5, .36, .5, mezcla('#5a6a80', '#ffe090', luz), { materia: luz > .3 ? 'luz' : 'mate' }); M.cono(0, h + .36, 0, .8, .44, .8, 'rojo'); if (luz > .1) M.foco(0, h + .3, .5, '#ffd080', 30 * luz, 9); });
export const molino = (x, y, z, u = 1) => brota(x, y, z, u, () => { M.piramide(0, 0, 0, .7, 1.4, .7, 'claro'); M.en(0, 1.1, .28, { gz: K.t * 50 }, () => { for (let i = 0; i < 4; i++) M.en(0, 0, 0, { gz: i * 90 }, () => M.caja(0, .06, 0, .15, .85, .03, 'marron')); }); });
/** Nubes facetadas. */
export const nubes = (n = 6, y = 4.6, r = 6) => { for (let i = 0; i < n; i++) { const a = i * TAU / n + K.t * .05, x = Math.cos(a) * r, z = Math.sin(a) * r, s = .7 + hash(i) * .7; for (const [dx, dy, k] of [[0, 0, 1], [-.6, -.1, .7], [.6, -.08, .75]]) M.gema(x + dx * s, y + hash(i + 4) * 1.4 + dy, z, s * k, s * k * .7, s * k, 'claro'); } };
/** Título aireado. */
export const titular = (s, x, y, size, u, o = {}) => { if (u > 0) K.texto(s, x, y - (1 - eo(clamp(u))) * 20, size, { titulo: true, align: o.align ?? 'center', color: 'claro', tracking: o.tracking ?? size * .12, alfa: clamp(u), max: o.max, sombra: '#141838', sx: 0, sy: 4 }); };
