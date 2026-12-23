// Apuntes visuales: tinta negra, gris a rayitas y un amarillo. La página entera es el mapa del tema.
import { H, W, back, eo, seg } from './base.js';
import { paso } from './gpu.js';
import { PL, R, fijo, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#fdfcf8', tinta: '#1d1d1f', claro: '#ffffff', oscuro: '#4a4a4e', rojo: '#f7b928', naranja: '#f7b928', amarillo: '#f7b928', verde: '#d9d9d6', azul: '#d9d9d6', morado: '#c4c4c2', rosa: '#ececea', marron: '#c4c4c2', gris: '#d9d9d6', piel: '#ffffff', pelo: '#1d1d1f' },
  ancho: 4.4, mano: 1, relleno: 'plano', trazo: 'plano', volumen: 1, sombreado: { color: 'tinta', materia: 'rayado', alfa: .28 }, fuente: '"Patrick Hand", "Segoe UI", sans-serif', titulo: 'Bangers, Impact, sans-serif', cabezon: true, figura: 'chibi',
  fondo(g) { fijo(g, 'puntos', (c) => { c.fillStyle = '#fdfcf8'; c.fillRect(0, 0, W, H); c.fillStyle = '#d8d6ce'; for (let y = 27; y < H; y += 40) for (let x = 20; x < W; x += 40) { c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill(); } }); }, acabado: [paso.papel(.03)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Banderola con título. */
export function banderola(s, x, y, size, u, o = {}) { if (u <= 0) return; const w = mide(s, size, { titulo: true, tracking: 2 }) + size * 1.2, h = size * 1.35, k = eo(seg(u, 0, .6)), a = w * k / 2; for (const d of [-1, 1]) forma(PL([[x + d * (a - 30), y - h * .28], [x + d * (a + 70 * k), y - h * .28], [x + d * (a + 40 * k), y + h * .22], [x + d * (a + 70 * k), y + h * .72], [x + d * (a - 30), y + h * .72]]), 'gris'); forma(R(x - a, y - h * .55, a * 2, h), o.color ?? 'claro', { volumen: false }); texto(s, x, y + size * .3, size, { titulo: true, align: 'center', tracking: 2, u: seg(u, .5, 1) }); }
/** Viñeta numerada con título: vineta(n, 'Título', x, y, w, h, u, () => dibujo con el origen en su centro). */
export function vineta(n, s, x, y, w, h, u, fn) { if (u <= 0) return; forma(R(x, y, w, h, 22), 'claro', { u: seg(u, 0, .6), volumen: false }); const t = `${n}  ${s}`, tw = mide(t, 46, { titulo: true, tracking: 1 }) + 44, k = back(seg(u, .3, .7)); en(x + w / 2, y, { escala: k }, () => { forma(R(-tw / 2, -30, tw, 60, 8), 'amarillo', { volumen: false }); texto(t, 0, 17, 46, { titulo: true, tracking: 1, align: 'center' }); }); if (u > .45) { const c = K.c; c.save(); c.globalAlpha *= seg(u, .45, .7); en(x + w / 2, y + h / 2, {}, fn); c.restore(); } }
/** Flecha gorda entre viñetas (ang en grados). */
export const paso2 = (x, y, u, ang = 0) => en(x, y, { giro: ang, escala: back(u) }, () => forma(PL([[-32, -13], [4, -13], [4, -32], [38, 0], [4, 32], [4, 13], [-32, 13]]), 'amarillo', { volumen: false }));
/** Dato rodeado de marcador. */
export function dato(s, x, y, size, u, o = {}) { const w = mide(s, size, { titulo: true, tracking: 2 }), c = K.c; if (u > .4) { c.save(); c.globalAlpha *= .85; c.fillStyle = PAL.amarillo; c.beginPath(); c.roundRect(x - w / 2 - 18, y - size * .52, (w + 36) * seg(u, .4, 1), size * .62, 12); c.fill(); c.restore(); } texto(s, x, y, size, { titulo: true, tracking: 2, align: 'center', u: seg(u, 0, .5) }); if (o.nota) texto(o.nota, x, y + size * .62, o.ns ?? 44, { align: 'center', u: seg(u, .6, 1), max: o.max }); }
