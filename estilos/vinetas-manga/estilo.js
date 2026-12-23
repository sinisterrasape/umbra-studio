// Viñetas manga: tinta negra, tramas de puntos, viñetas cortadas en diagonal y un solo acento rojo.
import { H, TAU, W, back, clamp, eo, hash, lerp } from './base.js';
import { paso } from './gpu.js';
import { PL, taller, trama } from './taller.js';
import { rostro } from './rostro.js';
export * from './base.js';
export * from './taller.js';
export * from './rostro.js';
export const K = taller({
  pal: { papel: '#fbfaf6', tinta: '#111111', claro: '#ffffff', oscuro: '#111111', rojo: '#e0261c', naranja: '#8c8c8c', amarillo: '#e6e6e4', verde: '#b4b4b2', azul: '#6a6a6a', morado: '#4a4a4a', rosa: '#d8d8d6', marron: '#5a5a5a', gris: '#a4a4a2', piel: '#ffffff', pelo: '#111111' },
  ancho: 5, borde: 'tinta', mano: 0, pincel: 1.15, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Bangers, "Segoe UI", sans-serif', titulo: 'Bangers, Impact, sans-serif', acabado: [paso.papel(.05)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Trama de puntos dentro de un trazado: k = 0,1 (clara) a 0,8 (oscura). Con degradado: { a: 0.7 } termina en otra densidad (de arriba abajo). */
export function puntos(tr, k = .3, o = {}) { const p = tr.s.flatMap((s) => s.p), x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[0])), y0 = Math.min(...p.map((q) => q[1])), y1 = Math.max(...p.map((q) => q[1])), s = o.paso ?? 13, c = K.c; K.recorta(tr, () => { c.fillStyle = K.color(o.color ?? 'tinta'); c.beginPath(); for (let j = 0, y = y0; y < y1 + s; y += s / 2, j++) { const d = lerp(k, o.a ?? k, (y - y0) / (y1 - y0 || 1)), r = Math.sqrt(clamp(d)) * s * .56; if (r > .6) for (let x = x0 + (j % 2) * s / 2; x < x1 + s; x += s) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } } c.fill(); }); }
/** Viñeta: vineta([[x, y]…4 esquinas], u, () => dibujo, { trama }). Entra desde su lado y recorta lo de dentro. */
export function vineta(ps, u, fn, o = {}) { if (u <= 0) return; const tr = PL(ps), k = eo(u), d = o.desde ?? [0, -1]; K.en(d[0] * (1 - k) * W, d[1] * (1 - k) * H, {}, () => { K.forma(tr, o.fondo ?? 'claro', { borde: false }); if (o.trama) puntos(tr, o.trama, { a: o.trama2 }); K.recorta(tr, fn); K.linea(tr, { w: 9, pincel: false }); }); }
/** Líneas de acción: radiales hacia (x, y) dejando libre el radio r, u horizontales con { recta: true }. */
export function accion(x, y, r, o = {}) { const n = o.n ?? 90, f = Math.floor(K.t * 12), col = o.color ?? 'tinta', L = Math.hypot(W, H); for (let i = 0; i < n; i++) { if (o.recta) { const yy = hash(i + f) * H, l = W * (.3 + hash(i) * .7), xx = hash(i + f + 3) * W * 1.4 - W * .2; K.forma(PL([[xx, yy], [xx + l, yy - 2 - hash(i) * 6], [xx + l, yy + 2 + hash(i) * 6]]), col, { borde: false }); } else { const a = (i + hash(i + f) * .7) * TAU / n, q = r * (1 + hash(i * 3 + f) * .5), w = .004 + hash(i + 5) * .018, e = o.elipse ?? 1; K.forma(PL([[x + Math.cos(a) * q * e, y + Math.sin(a) * q], [x + Math.cos(a - w) * L, y + Math.sin(a - w) * L], [x + Math.cos(a + w) * L, y + Math.sin(a + w) * L]]), col, { borde: false }); } } }
/** Onomatopeya enorme torcida. */
export const grito = (s, x, y, size, u, o = {}) => { if (u > 0) K.en(x + (hash(Math.floor(K.t * 14)) - .5) * 8, y, { giro: o.giro ?? -9, escala: lerp(2.2, 1, eo(clamp(u * 1.6))) }, () => K.texto(s, 0, 0, size, { titulo: true, align: 'center', color: o.color ?? 'rojo', borde: 'claro', wb: size * .2 }) && K.texto(s, 0, 0, size, { titulo: true, align: 'center', color: o.color ?? 'rojo', borde: 'tinta', wb: size * .06, libre: true })); };
/** Bocadillo ovalado o de pinchos ({ grita: true }). */
export const bocadillo = (s, x, y, size, o = {}) => { const u = o.u ?? 1; if (u <= 0) return; if (!o.grita) { K.globo(s, x, y, size, o); return; } const w = Math.min(o.max ?? 520, K.mide(s, size)), n = Math.ceil(K.mide(s, size) / w), rx = w * .5 + size * 1.5, ry = n * size * .62 + size * 1.1, p = []; for (let i = 0; i < 26; i++) { const a = i * TAU / 26, q = i % 2 ? .82 : 1 + hash(i) * .16; p.push([Math.cos(a) * rx * q, Math.sin(a) * ry * q]); } K.en(x, y, { escala: back(u) }, () => { K.forma(PL(p), 'claro', { w: 6 }); K.texto(s, 0, size * .36 - (n - 1) * size * .57, size, { align: 'center', max: o.max ?? 520 }); }); };
