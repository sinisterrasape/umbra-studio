// Pizarra blanca: rotuladores de cuatro colores, letra técnica a mano, restos mal borrados y brillo del vidrio.
import { H, W, azar, clamp, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, R, SU, fijo, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f6f8f8', tinta: '#23272e', claro: '#f6f8f8', oscuro: '#23272e', rojo: '#cf3f33', naranja: '#cf3f33', amarillo: '#e0a526', verde: '#2f8a55', azul: '#2a62b8', morado: '#6d4fa8', rosa: '#cf3f33', marron: '#7a5a42', gris: '#9aa2a8', piel: '#f6f8f8', pelo: '#23272e' },
  ancho: 7, mano: 1.2, relleno: 'lapiz', trazo: 'pincel', letra: 'plano', fuente: '"Architects Daughter", "Segoe UI", sans-serif', titulo: '"Architects Daughter", "Segoe UI", sans-serif', escala: 1.3, figura: 'palo',
  fondo(g) { fijo(g, 'vidrio', (c) => { const q = azar(9), d = c.createLinearGradient(0, 0, W, H); d.addColorStop(0, '#fbfcfc'); d.addColorStop(1, '#eceff0'); c.fillStyle = d; c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { c.save(); c.translate(q() * W, q() * H); c.rotate(q() - .5); c.strokeStyle = `rgba(${['60,70,120', '150,60,60', '70,120,90'][i % 3]},.035)`; c.lineWidth = 20 + q() * 40; c.beginPath(); c.moveTo(-200 * q() - 80, 0); c.quadraticCurveTo(0, 40 * q() - 20, 200 * q() + 80, 0); c.stroke(); c.restore(); } }); },
  marco(g) { g.save(); g.globalAlpha = .5; const d = g.createLinearGradient(0, 0, W * .8, H); d.addColorStop(.2, 'rgba(255,255,255,0)'); d.addColorStop(.3, 'rgba(255,255,255,.35)'); d.addColorStop(.42, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, W, H); g.restore(); }, acabado: [paso.vineta(.16, .45)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Caja de un esquema con su texto. */
export function caja(s, x, y, w, h, u, o = {}) { linea(R(x - w / 2, y - h / 2, w, h, o.r ?? 14), { u: seg(u, 0, .6), color: o.color ?? 'azul' }); const n = o.size ?? 50, l = s.split('\n').length; texto(s, x, y + n * .34 - (l - 1) * n * .57, n, { align: 'center', u: seg(u, .4, 1), color: o.letra ?? 'tinta' }); }
/** Título con subrayado rojo. */
export function titular(s, x, y, size, u, o = {}) { const r = texto(s, x, y, size, { u: seg(u, 0, .7), max: o.max }); if (r.ancho) linea(LIN([x, y + r.alto - size * .8], [x + r.ancho + 30, y + r.alto - size * .86]), { color: 'rojo', w: 9, u: seg(u, .7, 1) }); }
/** Ejes con una curva f(0–1) → 0–1. */
export function grafica(x, y, w, h, f, u, o = {}) { linea(LIN([x, y - h], [x, y], [x + w, y]), { u: seg(u, 0, .3) }); texto(o.ejeX ?? '', x + w, y + 48, 38, { align: 'right', u: seg(u, .2, .4), color: 'gris' }); texto(o.ejeY ?? '', x - 4, y - h - 18, 38, { u: seg(u, .2, .4), color: 'gris' }); linea(SU(Array.from({ length: 40 }, (_, i) => [x + w * i / 39, y - h * clamp(f(i / 39))]), false, 2), { color: o.color ?? 'rojo', w: 8, u: seg(u, .3, 1) }); }
/** Trapo que borra: borra(x, y, w, h, u). */
export function borra(x, y, w, h, u) { if (u <= 0) return; const c = K.c, n = Math.ceil(h / 110), k = clamp(u) * n; c.save(); for (let i = 0; i < k; i++) { const a = w * clamp(k - i); c.globalAlpha = .94; c.fillStyle = '#f4f6f6'; c.fillRect(i % 2 ? x + w - a : x, y + i * h / n - 8, a, h / n + 16); } c.restore(); }
