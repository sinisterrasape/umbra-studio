// Celuloide rayado: líneas arañadas en emulsión negra por donde pasa luz de color; todo tiembla a doce por segundo.
import { H, TAU, W, eo, hash } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, R, SU, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#0b0705', tinta: '#0b0705', claro: '#fff8e0', oscuro: '#0b0705', rojo: '#ff5a3c', naranja: '#ffa03c', amarillo: '#ffe45a', verde: '#6af0a0', azul: '#4ae0f0', morado: '#b48cff', rosa: '#ff8cc8', marron: '#c87a3c', gris: '#a8a08c', piel: '#ffd8a8', pelo: '#ffa03c' },
  ancho: 4, borde: 'claro', mano: 2.6, vivo: 12, doble: true, relleno: 'rayado', trazo: 'tiza', volumen: false, fuente: '"Cabin Sketch", "Segoe UI", sans-serif', titulo: '"Cabin Sketch", Impact, sans-serif', acabado: [paso.tiembla(1.6, .03, 12), paso.brillo(.35, 14, .7), paso.pelicula(1.1), paso.grano(.13, 12), paso.vineta(.5, .34)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
const f12 = (k = 12) => Math.floor(K.t * k);
/** Emulsión: rayas sueltas, motas y perforaciones a los lados. */
export function emulsion(o = {}) { K.pantalla(() => { K.c.fillStyle = K.color('papel'); K.c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const n = i + f12(6) * 31, x = hash(n) * W, y = hash(n + 5) * H, l = 30 + hash(n + 9) * 190, a = hash(n + 2) * 6.3; K.linea(LIN([x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]), { w: 1.6, color: ['rojo', 'azul', 'amarillo', 'gris'][i % 4], alfa: .28, doble: false }); } if (o.perforada) for (const x of [16, W - 62]) for (let i = 0; i < 14; i++) K.forma(R(x, ((i * H / 11 + f12() * 37) % (H * 1.2)) - 90, 46, 62, 12), 'claro', { borde: false, materia: 'plano', alfa: .9 }); }); }
/** Arañazo de luz por una curva: raspa(trazado, 'azul', { w, u, hilos }). */
export const raspa = (tr, col = 'claro', o = {}) => { for (let i = 0; i < (o.hilos ?? 3); i++) K.en((hash(i + f12()) - .5) * 9, (hash(i + 5 + f12()) - .5) * 9, {}, () => K.linea(tr, { w: (o.w ?? 5) * 1.7 * (1 - i * .24), color: i ? col : 'claro', u: o.u, alfa: i ? .85 : 1, doble: false })); };
/** Pulso de luz: líneas que salen de un punto al compás. */
export const estalla = (x, y, r, col, u, n = 22) => { if (u > 0 && u < 1) for (let i = 0; i < n; i++) { const a = i * TAU / n + hash(i + f12()) * .3, p = r * eo(u), q = p * (.35 + hash(i) * .4); K.linea(LIN([x + Math.cos(a) * q, y + Math.sin(a) * q], [x + Math.cos(a) * p, y + Math.sin(a) * p]), { w: 5, color: i % 3 ? col : 'claro', alfa: 1 - u * .8 }); } };
/** Banco de peces o aves que fluye: banco(n, x, y, ancho, alto, 'azul', { tam, v }). */
export const banco = (n, x, y, w, h, col, o = {}) => { for (let i = 0; i < n; i++) { const v = (o.v ?? 90) * (.7 + hash(i) * .6), px = ((hash(i + 3) * w + K.t * v) % w + w) % w, py = hash(i + 8) * h + Math.sin(px * .008 + i) * 40, s = (o.tam ?? 60) * (.6 + hash(i + 1) * .8), g = Math.cos(px * .008 + i) * 14; K.en(x + px, y + py, { giro: g, escala: s / 100 }, () => { if (o.ave) K.linea(SU([[-60, -10 - Math.sin(K.t * 9 + i) * 30], [-24, -14], [0, 6], [24, -14], [60, -10 - Math.sin(K.t * 9 + i) * 30]]), { color: col }); else { K.linea(SU([[52, 0], [20, -18], [-24, -12], [-46, 0], [-24, 12], [20, 18]], true), { color: col }); const c = Math.sin(K.t * 10 + i) * 8; K.linea(PL([[-46, 0], [-68, -18 + c], [-64, 16 + c]]), { color: col }); K.linea(E(32, -4, 3), { color: 'claro' }); } }); } };
/** Palabra arañada con sombra de color. */
export const palabra = (s, x, y, size, u, o = {}) => { K.texto(s, x + 7, y + 5, size, { titulo: true, color: o.sombra ?? 'rojo', alfa: .8, u, libre: true, align: o.align, max: o.max }); K.texto(s, x, y, size, { titulo: true, color: o.color ?? 'claro', u, align: o.align, max: o.max }); };
