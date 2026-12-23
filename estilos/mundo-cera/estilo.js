// Mundo de cera: suelo, casas y figuras pintados con ceras y puestos de pie en un espacio 3D; tiemblan a 6 por segundo.
import { back, clamp, elige, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, PL, R, SU, claro, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#fdf8ec', tinta: '#2c3a78', claro: '#fffdf6', oscuro: '#2c3a78', rojo: '#dc3c34', naranja: '#f08c2c', amarillo: '#f8c82c', verde: '#4ca044', azul: '#5ca8e0', morado: '#8c60b8', rosa: '#f294b4', marron: '#9c6434', gris: '#a8a8a8', piel: '#fbc8a0', pelo: '#6c4020' },
  ancho: 6, borde: 'tinta', mano: 3, vivo: 6, doble: true, relleno: 'cera', trazo: 'cera', volumen: false, fuente: '"Patrick Hand", "Segoe UI", sans-serif', titulo: '"Patrick Hand", "Segoe UI", sans-serif', figura: 'nino', acabado: [paso.papel(.5, 1)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: ['#8cc4ec', '#fdf8ec'], sol: { de: [-6, 12, 9], color: '#ffffff', fuerza: 1.1 }, relleno: ['#ffffff', '#ffffff', 2.4], reflejos: false, brillo: 0, vineta: 0, ao: .5, radio: 30, desenfoque: 0 });
const vez = () => Math.floor(K.t * 5);
/** Suelo pintado con franjas de cera: suelo('verde', { franjas: ['verde', 'amarillo'], camino: true }). */
export const suelo = (col = 'verde', o = {}) => M.lamina('suelo', 0, 0, 0, 70, 70, (w, h) => { K.forma(R(0, 0, w, h), 'papel', { borde: false }); const f = o.franjas ?? [col, claro(K.color(col), .25)]; for (let i = 0; i < 14; i++) K.forma(SU([[-20, i * h / 14], [w * .3, i * h / 14 + 20], [w * .7, i * h / 14 - 16], [w + 20, i * h / 14 + 8], [w + 20, (i + 1.1) * h / 14], [-20, (i + 1.1) * h / 14]], true), f[i % f.length], { borde: false }); if (o.camino) { K.forma(SU([[w * .47, 0], [w * .52, h * .3], [w * .46, h * .55], [w * .5, h], [w * .56, h], [w * .53, h * .55], [w * .58, h * .3], [w * .52, 0]], true), 'amarillo', { borde: false }); } }, { gx: -90, pie: false, px: 1800, clave: 1 });
/** Cielo de fondo: telón grande con sol, nubes y garabatos. */
export const cielo = (o = {}) => M.lamina('cielo', 0, -6, -34, 130, 60, (w, h) => { K.forma(R(0, 0, w, h), o.color ?? 'azul', { borde: false }); if (o.sol !== false) K.objeto('sol', w * .66, h * .42, h * .3, { color: 'amarillo' }); for (let i = 0; i < 7; i++) K.objeto('nube', w * (.06 + i * .15), h * (.3 + hash(i) * .25), h * .13, { color: 'claro' }); }, { px: 2000, clave: o.clave ?? vez(), luz: true, rugoso: 1 });
/** Dibujo recortado de pie: figura('id', x, z, ancho, alto, (w, h) => dibujo, { giro, y, quieto }). */
export const figura = (id, x, z, w, h, fn, o = {}) => M.lamina(id, x, o.y ?? 0, z, w, h, fn, { px: Math.round(clamp(w * 110, 220, 1100)), clave: o.quieto ? 1 : vez(), sombra: true, giro: o.giro, mira: o.mira, vivo: o.vivo });
/** Objeto del taller de pie. */
export const cosa = (n, x, z, h, o = {}) => figura(o.id ?? `${n}${x}_${z}`, x, z, h * (o.ancho ?? 1.1), h, (w, a) => K.objeto(n, w / 2, a * .97, a * .9, { t: K.t, ...o }), o);
/** Persona de pie. */
export const gente = (id, x, z, h, o = {}) => figura(id, x, z, h * .8, h, (w, a) => K.persona(w / 2, a * .98, a * .92, { t: Math.floor(K.t * 6) / 6, ...o }), { vivo: true, ...o.poste });
/** Casa 3D con paredes y tejado pintados. */
export function casa(x, z, w, h, d, o = {}) { const id = o.id ?? `casa${x}${z}`, pared = (p) => (a, b) => { K.forma(R(6, 6, a - 12, b - 6), o.pared ?? 'claro'); if (p) { K.forma(R(a * .4, b * .42, a * .2, b * .58), 'marron'); for (const k of [.12, .7]) { K.forma(R(a * k, b * .3, a * .18, b * .28), 'azul'); K.linea(LIN([a * (k + .09), b * .3], [a * (k + .09), b * .58])); } } else K.forma(R(a * .34, b * .3, a * .32, b * .3), 'azul'); }; M.en(x, 0, z, { giro: o.giro }, () => { const p = { px: 420, clave: vez() }; M.lamina(`${id}f`, 0, 0, d / 2, w, h, pared(true), p); M.lamina(`${id}t`, 0, 0, -d / 2, w, h, pared(false), p); M.lamina(`${id}l`, -w / 2, 0, 0, d, h, pared(false), { ...p, giro: -90 }); M.lamina(`${id}r`, w / 2, 0, 0, d, h, pared(false), { ...p, giro: 90 }); const s = h * .62, l = Math.hypot(d / 2 + .3, s), g = Math.atan2(s, d / 2 + .3) * 180 / Math.PI; for (const k of [1, -1]) M.lamina(`${id}h${k}`, 0, h + s / 2, k * (d / 4 + .15), w * 1.16, l, (a, b) => { K.forma(R(4, 4, a - 8, b - 8), o.techo ?? 'rojo'); for (let i = 1; i < 5; i++) K.linea(LIN([6, b * i / 5], [a - 6, b * i / 5]), { w: 4 }); }, { ...p, gx: k * -(90 - g), pie: false }); for (const k of [1, -1]) M.lamina(`${id}p${k}`, k * w / 2, h, 0, d, s, (a, b) => K.forma(PL([[4, b], [a - 4, b], [a / 2, 4]]), o.pared ?? 'claro'), { ...p, giro: k * 90 }); }); }
/** Título en letras de cera. */
export const rotulo = (s, x, y, size, u, o = {}) => { const cs = ['rojo', 'azul', 'verde', 'naranja', 'morado']; if (o.color) return K.texto(s, x, y, size, { titulo: true, align: 'center', color: o.color, borde: 'claro', wb: size * .16, u }); const l = [...s], e = Math.min(1, elige(1720, 990) / K.mide(s, size, { titulo: true })), z = size * e, an = K.mide(s, z, { titulo: true }); let cx = x - an / 2; K.texto(s, x, y, z, { titulo: true, align: 'center', color: 'claro', borde: 'claro', wb: z * .18, alfa: clamp(u * 3) }); l.forEach((q, i) => { const w = K.mide(q, z, { titulo: true }), k = seg(u, i / l.length * .7, i / l.length * .7 + .3); if (k > 0) K.en(cx + w / 2, y, { giro: Math.sin(i * 2.3 + vez()) * 3, escala: back(k) }, () => K.texto(q, 0, 0, z, { titulo: true, align: 'center', color: cs[i % 5], libre: true })); cx += w; }); };
