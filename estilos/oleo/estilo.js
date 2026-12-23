// Óleo a espátula: manchas de color y luz; el acabado las convierte en pinceladas con relieve.
import { H, W, azar, clamp, eo } from './base.js';
import { paso } from './gpu.js';
import { alfa, claro, mezcla, oscuro, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#6d5a72', tinta: '#2c2438', claro: '#fbe3b0', oscuro: '#2c2438', rojo: '#c23b2c', naranja: '#e8893a', amarillo: '#f6c24d', verde: '#4f7a57', azul: '#3e5f96', morado: '#6a4f86', rosa: '#dd8b7c', marron: '#7a4a32', gris: '#8b8494', piel: '#e2aa82', pelo: '#3a2620' },
  ancho: 0, borde: null, mano: 3, relleno: 'gouache', trazo: 'pincel', volumen: .24, fuente: '"Cormorant Garamond", Georgia, serif', titulo: '"Cormorant Garamond", Georgia, serif', peso: 700, pesoTitulo: 700,
  acabado: [paso.oleo(6), paso.oleo(4), paso.relieve(.62), paso.color({ satura: 1.2, contraste: 1.08 }), paso.vineta(.3, .38)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Cielo en pinceladas entre colores: cielo(['#2c2f55', '#b0587a', '#f3a24c'], hasta y, t). */
export function cielo(cols, y1, t = 0, n = 520) { const c = K.c, q = azar(17), g = c.createLinearGradient(0, 0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); c.save(); c.fillStyle = g; c.fillRect(-W, -H, W * 3, H + y1); for (let i = 0; i < n; i++) { const y = q() * y1, f = clamp(y / y1 + (q() - .5) * .22) * (cols.length - 1), j = Math.min(cols.length - 2, Math.floor(f)), k = mezcla(cols[j], cols[j + 1], f - j), x = (q() * (W + 500) + t * (4 + q() * 10)) % (W + 500) - 250; c.strokeStyle = q() > .5 ? claro(k, .14) : oscuro(k, .1); c.lineWidth = 8 + q() * 20; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 50, y - 12, x + 90 + q() * 130, y + (q() - .5) * 16); c.stroke(); } c.restore(); }
/** Suelo o agua con reflejos: reflejos(y0, y1, base, [[x, color, ancho]…], t). */
export function reflejos(y0, y1, base, luces, t) { const c = K.c, q = azar(23); c.save(); c.fillStyle = K.color(base); c.fillRect(-200, y0, W + 400, y1 - y0); for (let i = 0; i < 420; i++) { const f = q(), y = y0 + f * f * (y1 - y0), w = 40 + f * 130; c.fillStyle = q() > .5 ? claro(K.color(base), .1 * q()) : oscuro(K.color(base), .18 * q()); c.fillRect(q() * (W + 200) - 100, y, w, 4 + f * 12); } for (const [x, col, an] of luces) for (let i = 0; i < 46; i++) { const f = i / 46, y = y0 + f * (y1 - y0) * .92, w = (an ?? 60) * (.5 + f * .8) * (.4 + .6 * q()); c.globalAlpha = (1 - f) * .85; c.fillStyle = K.color(col); c.fillRect(x - w / 2 + Math.sin(t * 2.4 + i * 1.3) * (4 + f * 16), y, w, 5 + f * 7); } c.restore(); }
/** Resplandor de una luz. */
export function luz(x, y, r, col = 'amarillo', a = .75) { const c = K.c, h = K.color(col), d = c.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, alfa(h, a)); d.addColorStop(.35, alfa(h, a * .4)); d.addColorStop(1, alfa(h, 0)); c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = d; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
/** Título nítido encima del cuadro. */
export const titulo = (s, x, y, size, u, o = {}) => K.nitido(() => K.texto(s, x, y, size, { titulo: true, color: 'claro', alfa: eo(u), align: 'center', borde: '#2c243899', wb: 8, ...o }));
