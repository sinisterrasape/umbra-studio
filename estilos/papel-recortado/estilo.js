// Papel recortado: un solo papel de color, calados y simetrías. Las piezas se despliegan como al abrir el pliego.
import { TAU, W, back, clamp, elige, eo, seg } from './base.js';
import { paso } from './gpu.js';
import { E, PL, SU, estrella, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f6ecd9', tinta: '#b5161a', claro: '#f6ecd9', oscuro: '#8d0f14', rojo: '#c4171c', naranja: '#c4171c', amarillo: '#d9a441', verde: '#a51318', azul: '#8d0f14', morado: '#a51318', rosa: '#d8453f', marron: '#8d0f14', gris: '#d8453f', piel: '#f6ecd9', pelo: '#8d0f14' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Playfair Display", Georgia, serif', titulo: '"Playfair Display", Georgia, serif', peso: 700, pesoTitulo: 700, figura: 'silueta', acabado: [paso.papel(.1), paso.vineta(.14, .5)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Hoja de papel con sombra suave debajo. Dentro de fn, dibuja con forma(…, 'claro') para calar. */
export function hoja(tr, col = 'rojo', o = {}) { const c = K.c; c.save(); c.shadowColor = 'rgba(70,10,6,.34)'; c.shadowBlur = o.sombra ?? 16; c.shadowOffsetX = 5; c.shadowOffsetY = o.alto ?? 9; K.forma(tr, col, { alfa: o.alfa }); c.restore(); }
/** Repite un dibujo n veces en círculo, con su espejo: simetria(n, (i) => …, radio inicial en y negativa). */
export const simetria = (n, fn, espejo = true) => { for (let i = 0; i < n; i++) { K.en(0, 0, { giro: i * 360 / n }, () => fn(i)); if (espejo) K.en(0, 0, { giro: i * 360 / n, espejo: true }, () => fn(i)); } };
/** Rosetón calado que se despliega. u 0→1. */
export function roseton(x, y, r, u, o = {}) { if (u <= 0) return; const n = o.n ?? 8, k = eo(u), c = K.c; K.en(x, y, { giro: (1 - k) * 90 + (o.giro ?? 0), escala: .3 + .7 * k }, () => { const p = []; for (let i = 0; i < n * 24; i++) { const a = i / (n * 24) * TAU, f = Math.abs(Math.sin(a * n / 2)); p.push([Math.cos(a) * r * (.84 + .16 * Math.pow(f, .6)), Math.sin(a) * r * (.84 + .16 * Math.pow(f, .6))]); } c.save(); c.beginPath(); const ab = clamp(k * 1.05) * TAU; c.moveTo(0, 0); c.arc(0, 0, r * 1.2, -Math.PI / 2, -Math.PI / 2 + ab); c.closePath(); if (u < 1) c.clip(); hoja(PL(p), o.color ?? 'rojo'); simetria(n, () => { forma(SU([[0, -r * .8], [r * .09, -r * .66], [0, -r * .5], [-r * .09, -r * .66]], true, 5), 'claro'); forma(SU([[r * .16, -r * .7], [r * .24, -r * .6], [r * .17, -r * .5], [r * .13, -r * .6]], true, 5), 'claro'); forma(PL([[r * .03, -r * .44], [r * .13, -r * .36], [r * .03, -r * .3]]), 'claro'); forma(E(r * .2, -r * .4, r * .025), 'claro'); }); if (o.centro !== false) forma(E(0, 0, r * .25), 'claro'); o.dentro?.(r * .24); c.restore(); }); }
/** Pareja de motivos enfrentados. */
export const frente = (x, y, sep, fn) => { K.en(x - sep, y, {}, () => fn(0)); K.en(x + sep, y, { espejo: true }, () => fn(1)); };
/** Guirnalda de banderines calados. */
export function guirnalda(y, u, n = elige(9, 6), h = 120) { const w = W / n; K.linea(SU([[-20, y], [W / 2, y + 30], [W + 20, y]]), { w: 5, u, color: 'oscuro' }); for (let i = 0; i < n; i++) { const k = back(seg(u, i / n * .7, i / n * .7 + .3)), x = (i + .5) * w, y0 = y + 30 * (1 - Math.pow((x - W / 2) / (W / 2), 2)); K.en(x, y0, { escala: k, giro: Math.sin(K.t * 2 + i) * 3 }, () => { hoja(PL([[-w * .42, 0], [w * .42, 0], [w * .42, h * .72], ...Array.from({ length: 7 }, (_, j) => [w * (.42 - (j + .5) * .12), h * (j % 2 ? .72 : 1)]), [-w * .42, h * .72]]), i % 2 ? 'rosa' : 'rojo'); forma(estrella(0, h * .38, h * .2), 'claro'); for (const s of [-1, 1]) forma(SU([[s * w * .3, h * .16], [s * w * .22, h * .36], [s * w * .3, h * .56], [s * w * .36, h * .36]], true, 5), 'claro'); }); } }
