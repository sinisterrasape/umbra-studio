// Risografía: rosa fluorescente, azul y amarillo que se mezclan al superponerse, con grano y registro imperfecto.
import { H, W, clamp, elige, eo, hash } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, R, mezcla, taller, une } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f7f1e3', tinta: '#2b3a9e', claro: '#f7f1e3', oscuro: '#2b3a9e', rojo: '#ff4f7b', naranja: '#ff4f7b', amarillo: '#ffd23f', verde: '#ffd23f', azul: '#3b57d6', morado: '#3b57d6', rosa: '#ff4f7b', marron: '#ff4f7b', gris: '#b9c2ee', piel: '#ffd23f', pelo: '#2b3a9e' },
  ancho: 0, borde: null, mano: 0, relleno: 'grano', trazo: 'plano', volumen: .8, sombreado: { color: 'rosa', materia: 'puntosFinos', alfa: .55 }, fuente: '"Archivo Black", Impact, sans-serif', titulo: '"Archivo Black", Impact, sans-serif', escala: 1.4, acabado: [paso.papel(.09), paso.grano(.1, 0)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Pinta con una tinta que se mezcla con lo que hay debajo (multiplica) y sale un poco desplazada. tinta: 'rosa' | 'azul' | 'amarillo'. */
export function tinta(col, fn, o = {}) { const c = K.c, d = { rosa: [5, -4], azul: [-4, 3], amarillo: [3, 6] }[col] ?? [0, 0], q = Math.floor(K.t * 4), j = (n) => (hash(q + n + col.length) - .5) * 2; c.save(); c.globalCompositeOperation = 'multiply'; if (o.alfa !== undefined) c.globalAlpha *= o.alfa; c.translate(d[0] + j(1), d[1] + j(5)); fn(K.color(col)); c.restore(); }
/** Forma en una tinta: plana, 'grano', 'puntos', 'rayas'. */
export const plancha = (tr, col, materia = 'grano', o = {}) => tinta(col, () => K.forma(tr, col, { volumen: false, materia, ...o }), o);
/** Título a dos tintas desplazadas. */
export function titular(s, x, y, size, u, o = {}) { const k = eo(clamp(u)); if (k <= 0) return; const p = { titulo: true, align: o.align, max: o.max, alto: size * 1.02 }; tinta(o.c1 ?? 'rosa', () => K.texto(s, x + 9 * k, y + 8 * k, size, { ...p, color: o.c1 ?? 'rosa', u: k })); tinta(o.c2 ?? 'azul', () => K.texto(s, x, y, size, { ...p, color: o.c2 ?? 'azul', u: k, libre: true })); }
/** Ondas concéntricas de sonido, agua o señal. */
export const ondas = (x, y, r0, n, sep, col, o = {}) => tinta(col, () => { for (let i = 0; i < n; i++) K.linea(E(x, y, r0 + ((i + (K.t * (o.v ?? .6)) % 1)) * sep), { color: col, w: o.w ?? sep * .4 }); });
/** Marcas de registro y barra de tintas en los bordes. */
export function registro() { const m = elige(46, 54); for (const [x, y] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]) { K.linea(E(x, y, 13), { w: 2.4 }); K.linea(une(LIN([x - 22, y], [x + 22, y]), LIN([x, y - 22], [x, y + 22])), { w: 2.4 }); } ['rosa', 'azul', 'amarillo'].forEach((q, i) => K.forma(R(W / 2 - 60 + i * 42, H - m - 13, 30, 26), q, { volumen: false })); }
