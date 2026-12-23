// Un bit: maquetas 3D reducidas a dos colores con puntos ordenados. La luz lo es todo.
import { H, TAU, W, clamp, elige, hash } from './base.js';
import { paso } from './gpu.js';
import { R, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#000000', tinta: '#000000', claro: '#ffffff', oscuro: '#0a0a0a', rojo: '#9a9a9a', naranja: '#b0b0b0', amarillo: '#dcdcdc', verde: '#707070', azul: '#585858', morado: '#4a4a4a', rosa: '#c4c4c4', marron: '#606060', gris: '#8a8a8a', piel: '#e4e4e4', pelo: '#202020' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: .4, fuente: 'VT323, monospace', titulo: '"Press Start 2P", monospace', figura: 'chibi', acabado: [paso.color({ contraste: 1.25, satura: 0 }), paso.dos('#e9efd8', '#0d0f0c', 3)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const CLARO = '#e9efd8', OSCURO = '#0d0f0c';
export const M = maqueta(K, { cielo: '#000000', sol: { de: [-9, 6, 4], color: '#ffffff', fuerza: 3.4 }, relleno: ['#8a8a8a', '#101010', .28], reflejos: .04, brillo: 0, vineta: 0, radio: 26, ao: 1 });
/** Suelo ondulado de regolito, arena o nieve: suelo(tam, alturaDeOndas, semilla). */
export const suelo = (tam = 46, k = 1, s = 1) => { const n = 46, d = tam / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i - n / 2) * d, z = (j - n / 2) * d, h = (Math.sin(i * .5 + s) + Math.cos(j * .43 + s * 2) + hash(i * 7 + j * 13 + s) * .7) * .16 * k; M.roca(x, h - .5, z, d * 1.9, 1.1, d * 1.9, '#b8b8b8', { giro: hash(i + j * 3) * 360 }); } };
/** Estrellas y astro de fondo (llámalo dentro del fotograma). */
export const cosmos = (n = 90) => { for (let i = 0; i < n; i++) { const a = hash(i) * TAU, e = hash(i + 60) * 1.1 + .02, r = 120; M.esfera(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r, .5 + hash(i) * .5, .5, .5, '#ffffff', { materia: 'luz' }); } };
/** Texto de dos colores nítido, con caja si hace falta. */
export const letra = (s, x, y, size, u, o = {}) => { if (u > 0) K.nitido(() => { const e = o.max ? 1 : Math.min(1, elige(1740, 990) / K.mide(s, size, { titulo: o.titulo !== false })); K.en(x, y, { escala: e }, () => { if (o.caja) { const w = K.mide(s, size, { titulo: o.titulo !== false }); K.forma(R((o.align === 'center' ? -w / 2 : 0) - size * .5, -size * 1.35, w + size, size * 1.9), OSCURO, { volumen: false }); K.linea(R((o.align === 'center' ? -w / 2 : 0) - size * .5, -size * 1.35, w + size, size * 1.9), { w: 6, color: CLARO }); } const n = Math.floor(s.length * clamp(u)); K.texto(s.slice(0, n), o.align === 'center' ? -K.mide(s, size, { titulo: o.titulo !== false }) / 2 : 0, 0, size, { titulo: o.titulo !== false, color: CLARO, borde: o.caja ? null : OSCURO, wb: size * .3, max: o.max, libre: u < 1 }); }); }); };
/** Barrido de pantalla por bloques, de una escena a otra (tapada en u = 0,5). */
export const bloques = (u, col = OSCURO) => { if (u <= 0 || u >= 1) return; const v = 1 - Math.abs(u * 2 - 1), s = 90; K.nitido(() => { for (let i = 0; i < W / s; i++) for (let j = 0; j < H / s; j++) if (hash(i * 31 + j * 17) < v * 1.02) K.forma(R(i * s, j * s, s + 1, s + 1), col, { volumen: false }); }); };
