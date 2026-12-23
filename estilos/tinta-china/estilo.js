// Tinta china: aguadas de tinta, pincel seco, papel de arroz y un rojo de sello.
import { V, W, azar, clamp, eo, hash, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, PL, R, SU, alfa, mezcla, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#efeadf', tinta: '#1f1e1c', claro: '#f6f2e8', oscuro: '#2b2a27', rojo: '#b3261e', naranja: '#b3261e', amarillo: '#d8cdb4', verde: '#66675f', azul: '#7f827c', morado: '#55544f', rosa: '#c86a5d', marron: '#4a463f', gris: '#a9a79d', piel: '#e6dfcf', pelo: '#1f1e1c' },
  ancho: 6, mano: 2.4, pincel: 1.7, relleno: 'agua', trazo: 'pincel', aguada: true, borde: null, fuente: '"Cormorant Garamond", Georgia, serif', titulo: '"Cormorant Garamond", Georgia, serif', peso: 700, pesoTitulo: 700, escala: 1.7,
  acabado: [paso.acuarela(1.3), paso.papel(.1), paso.vineta(.18, .42)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Montañas de tinta que se pierden en niebla por abajo. fuerza 0–1 (lejos → cerca). */
export function montes(y, alto, fuerza, s = 1, o = {}) { const p = [], h = mezcla(PAL.papel, PAL.tinta, .12 + fuerza * .6), c = K.c; for (let x = -240; x <= W + 240; x += 46) { const a = Math.sin(x * .0031 + s * 3.7), b = Math.sin(x * .009 + s), z = hash(x * .7 + s); p.push([x, y - alto * clamp(.32 + a * .34 + b * .16 + z * .16, .03, 1.1)]); } const tr = [...SU(p, false, 4).s[0].p], d = c.createLinearGradient(0, y - alto, 0, y + 40); d.addColorStop(0, alfa(h, .95 * (o.alfa ?? 1))); d.addColorStop(.55, alfa(h, .5 * (o.alfa ?? 1))); d.addColorStop(1, alfa(h, 0)); c.save(); c.fillStyle = d; c.beginPath(); tr.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.lineTo(W + 240, y + 40); c.lineTo(-240, y + 40); c.fill(); c.restore(); if (o.filo !== false) linea(PL(tr, false), { color: h, w: 3 + fuerza * 5, alfa: .5 * (o.alfa ?? 1), mano: 0 }); }
/** Pincelada gorda que se escribe. */
export const pincelada = (pts, u, w = 26, col = 'tinta', o = {}) => linea(SU(pts, false, 10), { u, w, color: col, materia: 'pincel', pincel: 2.2, ...o });
/** Rama con flores: rama(x, y, largo, ángulo en grados, u). */
export function rama(x, y, l, ang, u, o = {}) { const q = azar(o.semilla ?? 7), go = (x, y, a, l, n, u0) => { if (n < 0) return; const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, k = seg(u, u0, u0 + .3); pincelada([[x, y], [(x + x1) / 2 + (q() - .5) * l * .3, (y + y1) / 2 + (q() - .5) * l * .2], [x1, y1]], k, 4 + n * n * 3.2, 'tinta'); if (n < 2) for (let i = 0; i < 3; i++) { const f = q(), r = 8 + q() * 9, v = eo(seg(u, u0 + .25, u0 + .45)); if (v) forma(E(lerp(x, x1, f) + (q() - .5) * 26, lerp(y, y1, f) + (q() - .5) * 26, r * v, r * v * .8), o.flor ?? 'rojo', { alfa: .8 }); } go(x1, y1, a - .3 - q() * .4, l * .68, n - 1, u0 + .2); go(x1, y1, a + .25 + q() * .45, l * .62, n - 1, u0 + .24); }; go(x, y, ang * Math.PI / 180, l, 3, 0); }
/** Sello rojo con una palabra corta (vertical si tiene más de dos letras). */
export function sello(s, x, y, lado, u) { if (u <= 0) return; const k = lerp(1.7, 1, eo(u)); en(x, y, { escala: k, alfa: u, giro: -3 }, () => { forma(R(-lado / 2, -lado / 2, lado, lado, 8), 'rojo', { materia: 'seco' }); const l = [...s]; if (l.length < 3) texto(s, 0, lado * .24, lado * .68, { align: 'center', color: 'claro', libre: true }); else for (let i = 0; i < Math.min(4, l.length); i++) texto(l[i].toUpperCase(), lado * (i % 2 ? .22 : -.22), lado * (i < 2 ? -.06 : .4), lado * .46, { align: 'center', color: 'claro', libre: true }); }); }
/** Bandada en V. */
export const bandada = (x, y, n, t, e = 1) => { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2), a = Math.sin(t * 6 + i) * 9, px = x - k * 38 * e, py = y + s * k * 17 * e; linea(SU([[px - 17 * e, py - 7 * e - a * .5], [px, py], [px + 17 * e, py - 7 * e - a * .5]]), { w: 4 }); } };
