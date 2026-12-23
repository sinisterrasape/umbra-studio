// Ladrillos de juguete: bloques de plástico con tetones que caen y encajan; luz de estudio y mucho desenfoque.
import { back, clamp, ei, seg } from './base.js';
import { paso } from './gpu.js';
import { taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#e9e4da', tinta: '#23242a', claro: '#f7f7f4', oscuro: '#23242a', rojo: '#d92a1c', naranja: '#f58220', amarillo: '#f8c81c', verde: '#2f9a48', azul: '#1f63b8', morado: '#7a4fb0', rosa: '#f29ac0', marron: '#7a4a2a', gris: '#a4aab0', piel: '#f8c81c', pelo: '#5a3218' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: .1, fuente: 'Fredoka, "Segoe UI", sans-serif', titulo: 'Fredoka, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 700,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: ['#cfd6dc', '#f4e9d4'], sol: { de: [-6, 10, 7], color: '#fff4e2', fuerza: 3 }, relleno: ['#eef4ff', '#c8a878', 1.1], reflejos: .5, brillo: .12, desenfoque: .8, radio: 22, materia: 'plastico' });
/** Ladrillo de n × m tetones: ladrillo(x, y, z, n, m, color, { alto: 1 | .34 (placa), giro, u: 0–1 cae y encaja, liso }). 1 unidad = 1 tetón; un ladrillo mide 1 de alto. */
export function ladrillo(x, y, z, n, m, col, o = {}) { const u = o.u ?? 1; if (u <= 0) return; const h = o.alto ?? 1, k = u >= 1 ? 1 : ei(clamp(u * 1.25)), reb = u > .8 && u < 1 ? Math.sin((u - .8) / .2 * Math.PI) * .1 : 0; M.en(x, y + (1 - k) * 7 + reb, z, { giro: (o.giro ?? 0) + (1 - k) * 50 }, () => { M.redonda(0, 0, 0, n - .02, h - .015, m - .02, col, { radio: .03 }); if (!o.liso) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { M.cilindro(i - n / 2 + .5, h, j - m / 2 + .5, .6, .2, .6, col); } }); }
/** Construcción por capas de texto: construye([['rr', 'rr'], …], x, y, z, { r: 'rojo' }, u, { giro }). Cada capa es un piso; cada letra, un ladrillo de 1 × 1. Se monta sola con u. */
export function construye(capas, x, y, z, cols, u = 1, o = {}) { const n = capas.reduce((a, c) => a + c.join('').replace(/[ .]/g, '').length, 0); let i = 0; M.en(x, y, z, { giro: o.giro }, () => capas.forEach((c, k) => c.forEach((f, j) => { for (let q = 0; q < f.length;) { const l = f[q]; let w = 1; while (f[q + w] === l && w < 4 && l !== '.' && l !== ' ') w++; if (l !== '.' && l !== ' ') { const v = i / n; ladrillo(q + w / 2 - f.length / 2, k, j - c.length / 2 + .5, w, 1, cols[l] ?? 'gris', { u: seg(u, v * .82, v * .82 + .18), liso: o.liso }); i += w; } q += w; } }))); }
/** Base de tetones. */
export const base = (n = 24, col = 'verde', y = 0) => { M.redonda(0, y - .34, 0, n, .34, n, col, { radio: .02 }); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) M.cilindro(i - n / 2 + .5, y, j - n / 2 + .5, .6, .18, .6, col); };
/** Mesa de fondo sin fin. */
export const mesa = (col = '#e4cfa6', y = -.35) => M.caja(0, y - 1, 0, 300, 1, 300, col, { materia: 'mate' });
/** Muñeco cabezón de juguete (diseño propio: cabeza redonda con antena-tetón). */
export const muneco = (x, y, z, o = {}) => { const h = o.alto ?? 4.6; M.muneco(x, y, z, h, { piel: 'amarillo', pelo: 'marron', materia: 'plastico', ...o }); };
/** Rueda. */
export const rueda = (x, y, z, d = 1.4, w = .7) => { M.cilindro(x, y + d / 2, z - w / 2, d, w, d, 'tinta', { gx: 90 }); M.cilindro(x, y + d / 2, z - w / 2 - .02, d * .5, w + .04, d * .5, 'gris', { gx: 90 }); };
/** Titular con sombra de juguete. */
export const rotulo = (s, x, y, size, u, o = {}) => K.en(x, y, { escala: back(clamp(u)) }, () => { if (u > 0) { K.texto(s, 0, size * .07, size, { titulo: true, align: 'center', color: 'tinta', borde: 'tinta', wb: size * .2, max: o.max, libre: true }); K.texto(s, 0, 0, size, { titulo: true, align: 'center', color: o.color ?? 'amarillo', borde: 'tinta', wb: size * .16, max: o.max }); } });
