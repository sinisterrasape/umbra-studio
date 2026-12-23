// Pizarra de tiza: clase en directo. La pizarra es un mundo ancho; la cámara va de una zona a otra.
import { H, W, azar, clamp, elige, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, SU, fijo, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#22483a', tinta: '#f1efe4', claro: '#f1efe4', oscuro: '#cfd8cc', rojo: '#f0918a', naranja: '#f4b173', amarillo: '#f3dc84', verde: '#a6dba0', azul: '#9cc9ec', morado: '#cdb2ea', rosa: '#f4b6c6', marron: '#d9b48c', gris: '#b9c4bb', piel: '#f1efe4', pelo: '#cfd8cc' },
  ancho: 6.5, mano: 1.6, vivo: 0, doble: true, relleno: 'cera', trazo: 'tiza', letra: 'plano', base: .12, fuente: '"Patrick Hand", "Segoe UI", sans-serif', titulo: '"Cabin Sketch", "Segoe UI", sans-serif', escala: 1.5,
  fondo(g) { fijo(g, 'pizarra', (c) => { const q = azar(3); c.fillStyle = '#22483a'; c.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { c.save(); c.translate(q() * W, q() * H); c.rotate(q() * .8 - .4); c.fillStyle = `rgba(235,240,228,${.008 + q() * .022})`; c.beginPath(); c.ellipse(0, 0, 160 + q() * 420, 24 + q() * 60, 0, 0, 7); c.fill(); c.restore(); } for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(240,240,230,${q() * .06})`; c.fillRect(q() * W, q() * H, 1 + q() * 3, 1 + q()); } }); },
  marco(g) { const m = elige(26, 22); g.save(); g.strokeStyle = '#7a4d2b'; g.lineWidth = m * 2; g.strokeRect(0, 0, W, H); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.strokeRect(m, m, W - m * 2, H - m * 2); g.strokeStyle = 'rgba(255,220,180,.25)'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10); g.restore(); },
  acabado: [paso.grano(.05, 0), paso.vineta(.42, .3)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Borrador: limpia una zona dejando el rastro de la tiza. u 0→1 mientras pasa. */
export function borrador(x, y, w, h, u) { if (u <= 0) return; const c = K.c, n = Math.ceil(h / 90), k = clamp(u) * n; c.save(); c.fillStyle = PAL.papel; for (let i = 0; i < k; i++) { const f = clamp(k - i), a = w * f, x0 = i % 2 ? x + w - a : x; c.globalAlpha = .93; c.fillRect(x0, y + i * h / n - 6, a, h / n + 12); c.globalAlpha = .05; c.fillStyle = PAL.tinta; c.fillRect(x0, y + i * h / n + 20, a, 22); c.fillStyle = PAL.papel; } if (u < 1) { const i = Math.min(n - 1, Math.floor(k)), f = k - i, bx = i % 2 ? x + w * (1 - f) : x + w * f, by = y + (i + .5) * h / n; c.globalAlpha = 1; c.fillStyle = '#8a5a34'; c.fillRect(bx - 30, by - 60, 60, 120); c.fillStyle = '#d8d3c4'; c.fillRect(bx - 38, by - 60, 14, 120); } c.restore(); }
/** Rodea algo con tiza de color, dos vueltas. */
export const rodea = (x, y, rx, ry, u, col = 'amarillo') => linea(SU(Array.from({ length: 22 }, (_, i) => { const a = -2.2 + i * .62, r = 1 + i * .004; return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]; })), { color: col, w: 6, u });
/** Subrayado doble. */
export const subraya = (x, y, w, u, col = 'amarillo') => { linea(LIN([x, y], [x + w, y - 6]), { color: col, w: 7, u: seg(u, 0, .5) }); linea(LIN([x + w * .96, y + 16], [x + w * .06, y + 20]), { color: col, w: 5, u: seg(u, .5, 1) }); };
