// Cuaderno de viaje: línea de tinta suelta y acuarela que no llega al borde. La mancha blanca del papel cuenta.
import { H, TAU, W, azar, elige, lerp } from './base.js';
import { paso } from './gpu.js';
import { E, SU, claro, fijo, oscuro, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f3ecda', tinta: '#3a332d', claro: '#f8f3e4', oscuro: '#4d453c', rojo: '#c0604c', naranja: '#d99a5b', amarillo: '#e4c16c', verde: '#8aa35e', azul: '#86a9bd', morado: '#9486a6', rosa: '#dba698', marron: '#a27a56', gris: '#aaa79d', piel: '#e8c3a0', pelo: '#5a4334' },
  ancho: 2.6, mano: 2, doble: true, relleno: 'agua', trazo: 'plano', aguada: true, volumen: .14, fuente: 'Caveat, "Segoe Print", cursive', titulo: 'Caveat, "Segoe Print", cursive', peso: 700, escala: 1.2,
  marco(g) { fijo(g, 'borde', (c) => { const q = azar(6), m = elige(46, 40); c.fillStyle = '#f3ecda'; c.beginPath(); c.rect(0, 0, W, H); const p = []; const b = (x0, y0, x1, y1, n, nx, ny) => { for (let i = 0; i < n; i++) { const r = q() * q() * 34; p.push([lerp(x0, x1, i / n) + nx * r, lerp(y0, y1, i / n) + ny * r]); } }; b(m, m, m, H - m, 50, 1, 0); b(m, H - m, W - m, H - m, 80, 0, -1); b(W - m, H - m, W - m, m, 50, -1, 0); b(W - m, m, m, m, 80, 0, 1); p.forEach((z, i) => (i ? c.lineTo(...z) : c.moveTo(...z))); c.closePath(); c.fill('evenodd'); }); },
  acabado: [paso.acuarela(.6), paso.papel(.12)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Mancha de acuarela grande e irregular (cielo, prado, sombra). */
export function mancha(x, y, rx, ry, col, o = {}) { const q = azar(o.semilla ?? 5), n = 16; for (let k = 0; k < 3; k++) forma(SU(Array.from({ length: n }, (_, i) => { const a = i * TAU / n, r = .74 + q() * .4 - k * .12; return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]; }), true, 6), col, { borde: false, alfa: (o.alfa ?? .42) * (o.u ?? 1), volumen: false }); }
/** Copa de árbol a manchas de pincel. */
export function follaje(x, y, r, col = 'verde', t = 0, s = 3) { const q = azar(s); mancha(x, y, r * 1.1, r * .85, col, { semilla: s, alfa: .5 }); for (let i = 0; i < 46; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r, w = r * (.08 + q() * .1); forma(E(x + Math.cos(a) * d + Math.sin(t * 1.4 + i) * 2, y + Math.sin(a) * d * .8, w, w * .7), q() > .5 ? oscuro(K.color(col), .2) : claro(K.color(col), .12), { borde: false, alfa: .55, volumen: false }); } }
/** Gente apuntada en cuatro trazos, para dar vida: paseante(x, y, alto, t, color). */
export const paseante = (x, y, h, t, col = 'rojo', o = {}) => persona(x, y, h, { ropa: col, pantalon: 'azul', cara: false, anda: o.quieto ? undefined : t * 5 + x, ...o });
/** Nota escrita al margen con fecha o lugar. */
export const apunte = (s, x, y, size, u, o = {}) => texto(s, x, y, size, { u, giro: -2, ...o });
