// Dibujo de los sesenta: la mancha de color no coincide con la línea, formas de bumerán, mostaza, turquesa y coral.
import { H, W, back, elige, eo, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, SU, estrella, oscuro, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f3e6cc', tinta: '#33261f', claro: '#fff8e8', oscuro: '#33261f', rojo: '#e2603f', naranja: '#ec8b3a', amarillo: '#e9b53c', verde: '#8fa84a', azul: '#4a9aa0', morado: '#7a5a80', rosa: '#f0a58e', marron: '#8f5a36', gris: '#cdbfa4', piel: '#f3c69c', pelo: '#5a3322' },
  ancho: 0, borde: null, mano: 1.4, relleno: 'grano', base: .82, trazo: 'plano', volumen: false, fuente: 'Jost, "Segoe UI", sans-serif', titulo: 'Lobster, Georgia, serif', peso: 700, figura: 'manguera', acabado: [paso.papel(.12), paso.grano(.05, 0)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Color y línea desplazados: mancha(trazado, 'rojo', { dx, dy, u }). */
export const mancha = (tr, col, o = {}) => { K.en(o.dx ?? 9, o.dy ?? 7, {}, () => K.forma(tr, col, { u: o.u })); K.linea(tr, { w: o.w ?? 4.5, u: o.u }); };
/** Fondo de época: bumeranes, estrellas de cinco líneas y rombos. */
export function decorado(col = 'papel', o = {}) { K.pantalla(() => { K.c.fillStyle = K.color(col); K.c.fillRect(0, 0, W, H); const cs = o.cols ?? ['gris', 'amarillo', 'rosa', 'azul']; for (let i = 0; i < elige(9, 9); i++) { const x = hash(i * 3 + 1) * W, y = hash(i * 5 + 2) * H, g = hash(i) * 360 + Math.sin(K.t * .5 + i) * 6, s = .8 + hash(i + 8) * .9; K.en(x, y, { giro: g, escala: s, alfa: o.alfa ?? .5 }, () => { if (i % 3 === 0) K.forma(SU([[-110, 10], [-60, -50], [0, -64], [70, -44], [116, 16], [80, 18], [40, -12], [0, -20], [-46, -8], [-78, 24]], true, 6), cs[i % cs.length]); else if (i % 3 === 1) for (let j = 0; j < 4; j++) { const a = j * Math.PI / 4; K.linea(LIN([Math.cos(a) * -40, Math.sin(a) * -40], [Math.cos(a) * 40, Math.sin(a) * 40]), { w: 4, color: cs[i % cs.length] }); K.forma(E(Math.cos(a) * 42, Math.sin(a) * 42, 6), cs[i % cs.length]); } else K.forma(PL([[0, -70], [26, 0], [0, 70], [-26, 0]]), cs[i % cs.length]); }); } }); }
/** Paso numerado en un círculo de color: paso1(n, x, y, r, 'Conéctalo', u, () => dibujo). El dibujo tiene origen en el centro y radio ~100. */
export function numero(n, x, y, r, s, u, fn, o = {}) { if (u <= 0) return; K.en(x, y, { escala: back(u) * r / 100 }, () => { mancha(E(0, 0, 100), o.color ?? ['azul', 'amarillo', 'verde', 'rojo'][(n - 1) % 4]); fn?.(); K.en(-74, -74, {}, () => { K.forma(E(0, 0, 34), 'tinta'); K.texto(String(n), 0, 15, 44, { align: 'center', color: 'claro' }); }); if (s) K.texto(s, 0, 162, o.size ?? 44, { align: 'center', max: 330, alto: 46 }); }); }
/** Cinta ondulante con texto. */
export function cinta(s, x, y, size, u, col = 'rojo') { if (u <= 0) return; const w = K.mide(s, size) / 2 + size * .9, k = eo(u), o = (q) => Math.sin(q * 3 + K.t * 2) * size * .08, A = [], B = []; for (let i = 0; i <= 16; i++) { const q = -1 + i / 8; A.push([q * w * k, -size * .85 + o(q)]); B.push([q * w * k, size * .5 + o(q)]); } K.en(x, y, {}, () => { for (const d of [-1, 1]) K.forma(PL([[d * w * k * .9, -size * .5], [d * (w * k + size * 1.1), -size * .5], [d * (w * k + size * .6), size * .15], [d * (w * k + size * 1.1), size * .8], [d * w * k * .9, size * .8]]), oscuro(K.color(col), .2)); K.forma(PL([...A, ...B.reverse()]), col); K.texto(s, 0, size * .2, size, { align: 'center', color: 'claro', u: seg(u, .4, 1) }); }); }
/** Estallido de anuncio con texto. */
export const estallido = (s, x, y, r, u, col = 'amarillo') => { if (u > 0) K.en(x, y, { escala: back(u), giro: Math.sin(K.t * 2) * 3 }, () => { mancha(estrella(0, 0, r, 16, .78), col); K.texto(s, 0, r * .12, Math.min(r * .5, r * 1.3 / K.mide(s, 1, { titulo: true })), { titulo: true, align: 'center' }); }); };
