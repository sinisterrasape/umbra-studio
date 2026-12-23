// Sinfonía urbana: panorámicas cinematográficas con bandas negras, letra ancha muy fina y montaje a compás.
import { H, W, clamp, elige, eo, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, R, taller } from './taller.js';
import { tomas } from './tomas.js';
export * from './base.js';
export * from './taller.js';
export * from './tomas.js';
export const K = taller({
  pal: { papel: '#0c0d10', tinta: '#0c0d10', claro: '#f4f0e8', oscuro: '#14161a', rojo: '#d85a48', naranja: '#e8a25c', amarillo: '#f0d49a', verde: '#7a9a84', azul: '#6a8cac', morado: '#84789c', rosa: '#d8a098', marron: '#8a7058', gris: '#a0a4a8', piel: '#d8b098', pelo: '#2a2622' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Jost, "Segoe UI", sans-serif', titulo: 'Jost, "Segoe UI", sans-serif', peso: 400, pesoTitulo: 400,
  acabado: [paso.color({ contraste: 1.08, satura: .82, tinte: '#fff4e4' }), paso.grano(.06, 14), paso.vineta(.4, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const F = tomas(K);
/** Bandas de cine; u las cierra. */
export const bandas = (u = 1) => K.pantalla(() => { const h = elige(118, 150) * u; K.forma(R(0, 0, W, h), '#000000'); K.forma(R(0, H - h, W, h), '#000000'); });
/** Plano con movimiento: plano(nombre | null, () => dibujo, u, 'acerca' | 'aleja' | 'izquierda' | 'derecha' | 'sube'). */
export function plano(n, alt, u, mov = 'acerca', o = {}) { const m = { acerca: { zoom: 1.02 + u * .16 }, aleja: { zoom: 1.2 - u * .16 }, izquierda: { zoom: 1.18, px: .6 - u * .2 }, derecha: { zoom: 1.18, px: .4 + u * .2 }, sube: { zoom: 1.2, py: .62 - u * .24 } }[mov]; F.toma(n, 0, 0, W, H, alt, { ...m, ...o }); }
/** Montaje a compás: compas(t, inicio, [[nombre, () => dibujo, movimiento]…], segundos por plano). Corta limpio; el último se queda. */
export function compas(t, ini, ps, s = .8) { const i = clamp(Math.floor((t - ini) / s), 0, ps.length - 1), [n, alt, m] = ps[i]; plano(n, alt, clamp((t - ini - i * s) / Math.max(s, 3)), m ?? ['acerca', 'derecha', 'sube', 'izquierda'][i % 4]); return i; }
/** Mosaico: varias ventanas a la vez, n columnas: mosaico([[nombre, () => dibujo]…], cols, u). */
export function mosaico(ps, cols, u = 1) { K.forma(R(0, 0, W, H), 'papel'); const f = Math.ceil(ps.length / cols), w = W / cols, h = H / f; ps.forEach(([n, alt], i) => { const k = eo(seg(u, i / ps.length * .6, i / ps.length * .6 + .4)); if (k > 0) F.toma(n, (i % cols) * w + 5, Math.floor(i / cols) * h + 5 + (h - 10) * (1 - k) / 2, w - 10, (h - 10) * k, alt, { zoom: 1.1 + .1 * Math.sin(K.t * .3 + i) }); }); }
/** Letra ancha: ancho(texto, x, y, tamaño, u, { align, color }). Las letras se separan despacio. */
export function ancho(s, x, y, size, u, o = {}) { if (u <= 0) return; const S = String(s).toUpperCase(), sep = size * (.24 + .14 * eo(clamp(u * .7))), e = 1.18, max = (o.max ?? elige(1640, 960)) / e; let z = size, w = K.mide(S, z, { titulo: true }) + sep * S.length; if (w > max) { z *= max / w; } const q = sep * z / size, w2 = (K.mide(S, z, { titulo: true }) + q * (S.length - 1)); K.pantalla(() => { const c = K.c; c.save(); c.translate(x, y); c.scale(e, 1); let X = o.align === 'left' ? 0 : -w2 / 2; for (const l of S) { K.texto(l, X, 0, z, { titulo: true, color: o.color ?? 'claro', alfa: clamp(u * 1.6), sombra: 'rgba(0,0,0,.35)', sx: 0, sy: 3, libre: true }); X += K.mide(l, z, { titulo: true }) + q; } c.restore(); }); }
/** Hora y lugar en una esquina, con línea. */
export const hora = (h, s, u) => K.pantalla(() => { const x = elige(110, 70), y = elige(770, 1150); K.texto(h, x, y, elige(120, 130), { titulo: true, color: 'claro', alfa: clamp(u * 2) }); K.linea(LIN([x, y + 26], [x + elige(420, 420) * eo(clamp(u)), y + 26]), { w: 3, color: 'naranja' }); K.texto(s, x, y + 78, 44, { color: 'claro', alfa: seg(u, .4, 1) }); });
/** Fundido a negro. */
export const negro = (u) => { if (u > 0) K.pantalla(() => K.forma(R(0, 0, W, H), '#000000', { alfa: clamp(u) })); };
