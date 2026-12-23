// Píxel con profundidad: personajes de pocos píxeles dentro de una maqueta 3D nocturna con faroles, niebla y desenfoque.
import { W, elige, hash } from './base.js';
import { paso } from './gpu.js';
import { R, mezcla, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#141a34', tinta: '#0c0f20', claro: '#fff2d8', oscuro: '#0c0f20', rojo: '#c8402e', naranja: '#f08a34', amarillo: '#ffd070', verde: '#4a7a4c', azul: '#2f5a8c', morado: '#4a3a70', rosa: '#d8808c', marron: '#6a4228', gris: '#7a7a88', piel: '#f0c096', pelo: '#33201c' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: .22, fuente: 'VT323, monospace', titulo: '"Press Start 2P", monospace', figura: 'chibi', acabado: [paso.vineta(.45, .34), paso.grano(.04, 12)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: ['#0a1030', '#2a2a5c', '#5a3a5c'], sol: { de: [-6, 9, 4], color: '#8fa8ff', fuerza: .75 }, relleno: ['#5a6aa8', '#20182c', .75], niebla: ['#1c2148', 20, 70], desenfoque: .8, exposicion: 1.7, brillo: .75, umbral: .9, reflejos: .1, radio: 26 });
/** Personaje de píxeles de pie en la maqueta, siempre de frente: heroe('id', x, y, z, alto, { ropa, pelo, pose, anda… opciones de persona }). */
export const heroe = (id, x, y, z, h, o = {}) => M.lamina(id, x, y, z, h * 1.1, h * 1.1, (w, a) => K.persona(w / 2, a * .985, a * .9, { ...o, t: Math.floor(K.t * 8) / 8, anda: o.anda === undefined ? undefined : Math.floor(o.anda * 1.3) / 1.3 }), { px: o.px ?? 42, pixel: true, vivo: true, mira: true, rugoso: 1 });
/** Cualquier dibujo del taller convertido en figura de píxeles: figura('arbol', x, y, z, ancho, alto, (w, h) => objeto('arbol', w / 2, h, h * .95)). */
export const figura = (id, x, y, z, w, h, fn, o = {}) => M.lamina(id, x, y, z, w, h, fn, { px: Math.round((o.den ?? 22) * w), pixel: true, mira: true, ...o });
/** Suelo de losas o tablas: suelo(x, z, ancho, fondo, 'marron', { y, tam, tablas }). */
export function suelo(x, z, w, d, col, o = {}) { const s = o.tam ?? 1, h = K.color(col); for (let i = 0; i < w / s; i++) for (let j = 0; j < d / (o.tablas ? s * 4 : s); j++) { const q = hash(i * 13 + j * 7), sd = o.tablas ? s * 4 : s; M.caja(x - w / 2 + (i + .5) * s, (o.y ?? 0) - .5 + q * .06, z - d / 2 + (j + .5) * sd, s * .97, .5, sd * .985, mezcla(h, q > .5 ? '#000000' : '#ffffff', q * .16)); } }
/** Casita con ventanas encendidas. */
export function casa(x, z, w, h, d, o = {}) { M.en(x, 0, z, { giro: o.giro }, () => { M.caja(0, 0, 0, w, h, d, o.pared ?? '#5a4a5c'); M.tejado(0, h, 0, w * 1.25, h * .6, d * 1.15, o.techo ?? '#7a2f34'); for (const k of [-1, 1]) M.caja(k * w * .26, h * .4, d / 2, w * .18, h * .26, .08, '#ffc860', { materia: 'luz' }); M.caja(0, 0, d / 2, w * .2, h * .5, .1, '#2a1a1a'); }); if (o.luz !== false) M.foco(x, h * .5, z + d * .8, '#ffb050', 14, 9); }
/** Farol con luz cálida que tiembla. */
export function farol(x, z, h = 2.4, y = 0) { M.cilindro(x, y, z, .12, h, .12, '#2a2020'); M.caja(x, y + h, z, .42, .5, .42, '#ffcf70', { materia: 'luz' }); M.piramide(x, y + h + .5, z, .6, .3, .6, '#2a2020'); M.foco(x, y + h + .2, z, '#ffab48', 22 + Math.sin(K.t * 9 + x) * 3, 11); }
/** Agua oscura con brillos. */
export const agua = (x, z, w, d, y = -.6) => { M.caja(x, y - .4, z, w, .4, d, '#12305c', { materia: 'plastico' }); for (let i = 0; i < 60; i++) { const f = (hash(i) + K.t * .04) % 1; M.caja(x - w / 2 + f * w, y, z - d / 2 + hash(i + 9) * d, .5 + hash(i) * .7, .02, .06, '#7fb0e8', { materia: hash(i + 3) > .6 ? 'luz' : 'mate' }); } };
/** Caja de diálogo de juego. */
export function dialogo(quien, s, u, o = {}) { if (u <= 0) return; const w = elige(1300, 960), x = W / 2 - w / 2, y = o.y ?? elige(70, 190), z = elige(58, 60); K.forma(R(x, y, w, elige(220, 290), 10), '#101a3cee', { volumen: false }); K.linea(R(x + 10, y + 10, w - 20, elige(200, 270), 6), { w: 4, color: 'amarillo' }); K.texto(quien, x + 44, y + 74, z, { color: 'amarillo' }); K.texto(s, x + 44, y + 74 + z * 1.05, z, { color: 'claro', max: w - 88, u, alto: z * .95 }); }
