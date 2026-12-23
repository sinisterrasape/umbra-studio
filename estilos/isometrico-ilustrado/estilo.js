// Isométrico ilustrado: cámara sin perspectiva, colores planos crema y verde, sombras limpias y mucha gente diminuta.
import { clamp, elige, eo, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, R, SU, enRuta, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#f3ecdc', tinta: '#2c2a26', claro: '#fbf7ec', oscuro: '#2c2a26', rojo: '#c8523a', naranja: '#e09a4a', amarillo: '#e8b83c', verde: '#2f6f5c', azul: '#5a86a0', morado: '#7a6a90', rosa: '#dca09a', marron: '#96683f', gris: '#b8b0a0', piel: '#d8a07c', pelo: '#3a2a22' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Jost, "Segoe UI", sans-serif', titulo: '"Libre Baskerville", Georgia, serif', peso: 700, pesoTitulo: 700,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: '#f3ecdc', sol: { de: [-8, 11, 3], color: '#fff6e4', fuerza: 2.2 }, relleno: ['#fffaf0', '#e4d8c0', 1.9], reflejos: false, foto: false, radio: 40 });
/** Cámara isométrica: iso([x, y, z], radio, { az }). */
export const iso = (mira, cabe, o = {}) => M.camara({ mira, az: o.az ?? 45, el: o.el ?? 32, cabe, orto: true, sube: o.sube ?? elige(.02, .08) });
/** Terreno o losa con canto. */
export const losa = (x, z, w, d, col = 'claro', y = 0, h = .5) => M.caja(x, y - h, z, w, h, d, col);
/** Cartel de letras tumbado en el suelo: rotulado('texto', x, z, ancho, { giro, color, titulo }). */
export const rotulado = (s, x, z, w, o = {}) => M.lamina(`rt_${s}`, x, (o.y ?? 0) + .03, z, w, w * (o.prop ?? .24), (a, h) => { const q = Math.min(h * .72, a * .94 / K.mide(s, 1, { titulo: o.titulo !== false })); K.texto(s, a / 2, h / 2 + q * .34, q, { titulo: o.titulo !== false, align: 'center', color: o.color ?? 'tinta' }); }, { gx: -90, giro: o.giro ?? 0, pie: false, px: 1000, sombra: false, clave: 1, suave: true });
/** Persona pequeña de juguete: persona3(x, z, { ropa, anda, giro, alto, lleva: 'maleta' }). giro 0 mira a +z. */
export const gente = (x, z, o = {}) => { const n = Math.floor(hash(x * 13.7 + z * 7.3 + (o.s ?? 0)) * 60); M.muneco(x, o.y ?? 0, z, o.alto ?? 1.7, { ropa: ['verde', 'naranja', 'claro', 'morado', 'azul', 'rojo'][n % 6], pantalon: ['tinta', 'marron', 'gris'][n % 3], piel: ['#d8a07c', '#8a5a3c', '#f0c4a0', '#b87a52'][n % 4], pelo: ['#2a201c', '#5a3a24', '#c89a50', '#7a7a78'][(n >> 2) % 4], ...o, lleva: undefined }); if (o.lleva) M.en(x, o.y ?? 0, z, { giro: o.giro }, () => { M.caja(.52, .1, .1, .2, .5, .42, o.colorLleva ?? 'rojo'); M.caja(.52, .6, .1, .05, .16, .2, 'tinta'); }); };
/** Fila de personas que avanza: fila([[x, z]…recorrido], n, u, { hueco }). u = cuánto ha avanzado (0–1). */
export function fila(ruta3, n, u, o = {}) { const tr = SU(ruta3, false, 10); for (let i = 0; i < n; i++) { const q = u - i * (o.hueco ?? .06); if (q < 0 || q > 1) continue; const [x, z, g] = enRuta(tr, q); gente(x, z, { s: i, giro: 90 - (g ?? 0) * 57.3, anda: K.t * 8 + i, lleva: o.lleva && i % 3 === 0, ropa: ['verde', 'naranja', 'claro', 'morado', 'azul', 'rojo'][i % 6], pantalon: ['tinta', 'marron', 'gris'][i % 3], piel: ['#d8a07c', '#8a5a3c', '#f0c4a0', '#b87a52'][i % 4], pelo: ['#2a201c', '#5a3a24', '#c89a50'][i % 3] }); } }
/** Edificio plano con ventanas. */
export function edificio(x, z, w, h, d, col = 'claro', o = {}) { M.caja(x, 0, z, w, h, d, col); M.caja(x, h, z, w + .2, .16, d + .2, o.techo ?? 'gris'); const nx = Math.max(1, Math.round(w / 1.1)), ny = Math.max(1, Math.round(h / 1.4)), nz = Math.max(1, Math.round(d / 1.1)); for (let j = 0; j < ny; j++) { for (let i = 0; i < nx; i++) M.caja(x - w / 2 + (i + .5) * w / nx, .5 + j * h / ny, z + d / 2, .55, .75, .06, hash(i + j * 7 + x) > .75 ? 'amarillo' : o.ventana ?? 'verde'); for (let i = 0; i < nz; i++) M.caja(x + w / 2, .5 + j * h / ny, z - d / 2 + (i + .5) * d / nz, .06, .75, .55, o.ventana ?? 'verde'); } }
export const arbol = (x, z, h = 2.4, col = 'verde') => { M.cilindro(x, 0, z, .16, h * .5, .16, 'marron'); M.esfera(x, h * .68, z, h * .56, h * .66, h * .56, col); };
/** Etiqueta con línea a un punto del espacio. */
export const etiqueta = (s, x, y, u, p, o = {}) => { if (u <= 0) return; const z = o.size ?? elige(52, 50), w = K.mide(s, z) + z * 1.1; if (p) K.linea(LIN([p[0], p[1]], [p[0], y]), { w: 3, color: 'tinta', u: seg(u, 0, .5) }); K.en(x, y, { escala: eo(clamp(u * 1.6)) }, () => { K.forma(R(-w / 2, -z * .85, w, z * 1.5, z * .24), o.color ?? 'tinta'); K.texto(s, 0, z * .25, z, { align: 'center', color: o.letra ?? 'claro' }); }); };
