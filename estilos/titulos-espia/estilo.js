// Títulos de espías: papel recortado a tijera, bandas que barren, siluetas y luces de linterna.
import { H, W, clamp, eo, hash, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { PL, R, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#e4532a', tinta: '#14110f', claro: '#f5ead2', oscuro: '#14110f', rojo: '#c92a1f', naranja: '#e4532a', amarillo: '#f0b63a', verde: '#2f7a72', azul: '#1f4e66', morado: '#4a2a4a', rosa: '#f0a487', marron: '#6a3420', gris: '#b8ab92', piel: '#14110f', pelo: '#14110f' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Bebas Neue", Impact, sans-serif', titulo: 'Anton, Impact, sans-serif', figura: 'silueta', acabado: [paso.papel(.09), paso.grano(.07, 0)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Polígono cortado a tijera: lados rectos con esquinas algo torcidas. */
export const corte = (x, y, w, h, s = 1, k = .09) => { const j = (n) => (hash(n + s * 7.7) - .5) * 2 * k; return PL([[x + j(1) * w, y + j(2) * h], [x + w * (1 + j(3)), y + j(4) * h], [x + w * (1 + j(5)), y + h * (1 + j(6))], [x + j(7) * w, y + h * (1 + j(8))]]); };
export const papel = (col) => { const c = K.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = K.color(col); c.fillRect(0, 0, W, H); c.restore(); };
/** Bandas que cruzan y tapan la pantalla: bandas(u, ['tinta','rojo'], ángulo). A 0,5 cubren todo: cambia ahí de escena. */
export function bandas(u, cols = ['tinta', 'rojo', 'amarillo'], ang = -14, n = 7) { if (u <= 0 || u >= 1) return; K.pantalla(() => K.en(W / 2, H / 2, { giro: ang }, () => { const D = Math.hypot(W, H) * 1.2, h = D / n; for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1, k = clamp(u * 1.5 - hash(i + 3) * .25, 0, 1.25), x = lerp(-D * 1.6, D * 1.6, clamp(k / 1.25)) * d; K.forma(R(x - D * .85, -D / 2 + i * h - 1, D * 1.7, h + 3), cols[i % cols.length]); } })); }
/** Línea que cruza disparada y se queda. */
export const tajo = (x0, y0, x1, y1, w, col, u) => { const k = eo(u); if (k > 0) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2; K.forma(PL([[x0 + nx, y0 + ny], [x0 + dx * k + nx * .3, y0 + dy * k + ny * .3], [x0 + dx * k - nx * .3, y0 + dy * k - ny * .3], [x0 - nx, y0 - ny]]), col); } };
/** Haz de linterna o foco. */
export const haz = (x, y, ang, l, ab, col = 'amarillo') => { const a = ang * Math.PI / 180, b = ab * Math.PI / 360; K.forma(PL([[x, y], [x + Math.cos(a - b) * l, y + Math.sin(a - b) * l], [x + Math.cos(a + b) * l, y + Math.sin(a + b) * l]]), col); };
/** Agente con sombrero y gabardina. */
export function agente(x, y, h, o = {}) { const col = o.color ?? 'tinta', a = o.anda !== undefined ? Math.sin(o.anda) * 24 : 8; K.en(x, y, { escala: h / 300, espejo: o.espejo, giro: o.giro }, () => { for (const s of [-1, 1]) K.en(s * 9, -130, { giro: -a * s }, () => K.forma(PL([[-15, 0], [15, 0], [11, 122], [30, 130], [-10, 130]]), col)); K.forma(PL([[-34, -236], [30, -240], [44, -150], [62 + a * .5, -66], [-58 - a * .5, -60], [-46, -150]]), col); K.en(-26, -226, { giro: a * .9 }, () => K.forma(PL([[-14, 0], [12, 0], [6, 96], [-14, 96]]), col)); K.en(24, -228, { giro: o.apunta ? -86 : -a * .9 }, () => { K.forma(PL([[-12, 0], [14, 0], [14, 98], [-6, 98]]), col); o.lleva?.(); }); K.forma(PL([[-20, -236], [-30, -262], [4, -250], [34, -266], [24, -236]]), col); K.forma(PL([[-18, -252], [-20, -286], [20, -288], [26, -268], [16, -248]]), o.cara ?? 'rosa'); K.forma(PL([[-54, -284], [58, -298], [60, -290], [-52, -274]]), col); K.forma(PL([[-26, -286], [-22, -326], [20, -334], [30, -294]]), col); if (o.cinta !== false) K.forma(PL([[-26, -288], [-25, -298], [29, -306], [30, -296]]), 'rojo'); }); }
/** Título en papeles desiguales, una palabra por papel. */
export function titulo(ls, x, y, size, u, o = {}) { ls.forEach((s, i) => { const k = eo(seg(u, i / ls.length * .6, i / ls.length * .6 + .35)); if (k <= 0) return; const w = K.mide(s, size, { titulo: true, tracking: 2 }) + size * .5, d = i % 2 ? 1 : -1; K.en(x + (o.dx ?? 40) * (i % 2) + (1 - k) * d * W, y + i * size * 1.22, { giro: (hash(i + size) - .5) * 5 }, () => { K.forma(corte(0, -size * 1.02, w, size * 1.2, i + 2, .035), (o.cols ?? ['tinta', 'claro', 'rojo'])[i % (o.cols?.length ?? 3)]); K.texto(s, size * .25, 0, size, { titulo: true, tracking: 2, color: ['claro', 'tinta', 'claro'][i % 3] }); }); }); }
