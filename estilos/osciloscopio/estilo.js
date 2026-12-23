// Osciloscopio: un punto de fósforo verde que dibuja ondas y figuras con estela; retícula y lecturas.
import { H, TAU, W, clamp, elige, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, R, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#030a06', tinta: '#030a06', claro: '#d8ffe4', oscuro: '#071a0f', rojo: '#ff7a5a', naranja: '#ffb45a', amarillo: '#f4ff8a', verde: '#5cff94', azul: '#7ae8ff', morado: '#b8a8ff', rosa: '#ff9cc0', marron: '#8a9a5a', gris: '#4f8a68', piel: '#a8ffc4', pelo: '#2a7a4a' },
  ancho: 4, borde: 'verde', mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Share Tech Mono", Consolas, monospace', titulo: '"Cormorant Garamond", Georgia, serif', pesoTitulo: 700, acabado: [paso.brillo(.3, 16, .85), paso.tubo(.3, .05), paso.vineta(.45, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Pantalla con retícula. */
export const reticula = (o = {}) => { K.forma(R(-W, -H, W * 3, H * 3), 'papel', { borde: false }); const s = o.paso ?? 90, x0 = (W / 2) % s, y0 = elige(H / 2, 760) % s; for (let x = x0; x < W; x += s) K.linea(LIN([x, 0], [x, H]), { w: 1.3, color: '#1c5a36', alfa: .55 }); for (let y = y0; y < H; y += s) K.linea(LIN([0, y], [W, y]), { w: 1.3, color: '#1c5a36', alfa: .55 }); if (o.ejes !== false) { const cy = elige(H / 2, 760); K.linea(LIN([0, cy], [W, cy]), { w: 2, color: '#2f8a55' }); for (let x = x0 % 18; x < W; x += 18) K.linea(LIN([x, cy - 5], [x, cy + 5]), { w: 1.3, color: '#2f8a55' }); } };
/** Haz que recorre una curva p(s) (s de 0 a 1) con estela: haz(p, u, { n, color, w, cola: 0–1, punto }). */
export function haz(p, u = 1, o = {}) { const n = o.n ?? 500, col = o.color ?? 'verde', cola = o.cola ?? 1, w = o.w ?? 5; if (u <= 0) return; const tramos = 10; for (let k = 0; k < tramos; k++) { const a = Math.max(0, u - cola * (1 - k / tramos)), b = Math.max(0, u - cola * (1 - (k + 1) / tramos)), m = Math.ceil((b - a) * n); if (m < 1) continue; const q = []; for (let i = 0; i <= m; i++) q.push(p(a + (b - a) * i / m)); K.linea({ s: [{ p: q, c: false }] }, { w, color: col, alfa: cola >= 1 && u >= 1 ? .95 : .25 + .75 * (k + 1) / tramos }); } if (o.punto !== false && (u < 1 || o.punto)) { const [x, y] = p(clamp(u)); K.forma(E(x, y, w * 1.9), 'claro', { borde: false }); } }
/** Onda que avanza: onda(f(x en vueltas), { x, y, w, h, vueltas, fase, u, color }). f devuelve −1…1. */
export const onda = (f, o = {}) => { const x = o.x ?? 0, y = o.y ?? elige(H / 2, 760), w = o.w ?? W, h = o.h ?? 200, v = o.vueltas ?? 3, fa = o.fase ?? K.t * .5; haz((s) => [x + s * w, y - f(s * v - fa) * h], o.u ?? 1, { n: 700, color: o.color, w: o.ancho, punto: o.punto }); };
export const seno = (x) => Math.sin(x * TAU);
/** Suma de armónicos impares: con más términos, más cuadrada. */
export const cuadrada = (terminos) => (x) => { let s = 0; for (let k = 0; k < terminos; k++) { const m = 2 * k + 1, a = clamp(terminos - k); s += a * Math.sin(m * x * TAU) / m; } return s * 4 / Math.PI * .8; };
/** Círculos encadenados que generan la onda: epiciclos(x, y, r, términos) → [x, y] de la punta. */
export function epiciclos(x, y, r, n, fase = K.t * .5) { for (let k = 0; k < n; k++) { const m = 2 * k + 1, a = clamp(n - k), R0 = r * a * 4 / Math.PI * .8 / m, g = m * fase * TAU; K.linea(E(x, y, R0), { w: 2.5, color: 'gris' }); const X = x + Math.cos(g) * R0, Y = y - Math.sin(g) * R0; K.linea(LIN([x, y], [X, Y]), { w: 4, color: 'claro' }); x = X; y = Y; } K.forma(E(x, y, 9), 'claro', { borde: false }); return [x, y]; }
/** Figura de Lissajous: dos frecuencias en cruz. */
export const lissajous = (a, b, x, y, rx, ry = rx, o = {}) => haz((s) => [x + Math.sin(s * TAU * a + (o.fase ?? K.t * .3)) * rx, y + Math.sin(s * TAU * b) * ry], o.u ?? 1, { n: 900, ...o });
/** Fórmula en letra de libro: formula('sen x', x, y, tamaño, u). Admite ^{…} y _{…}. */
export function formula(s, x, y, size, u = 1, o = {}) { if (u <= 0) return; const ps = [...s.matchAll(/\^\{([^}]*)\}|_\{([^}]*)\}|([^\^_]+)/g)].map((m) => (m[1] !== undefined ? [m[1], .6, -.42] : m[2] !== undefined ? [m[2], .6, .22] : [m[3], 1, 0])), an = ps.reduce((a, [q, k]) => a + K.mide(q, size * k, { titulo: true, italica: true }) + size * .04, 0); let cx = x - (o.align === 'center' ? an / 2 : 0); K.recorta(R(cx - 20, y - size * 1.6, (an + 40) * clamp(u), size * 2.4), () => { for (const [q, k, d] of ps) { K.texto(q, cx, y + d * size, size * k, { titulo: true, italica: true, color: o.color ?? 'claro' }); cx += K.mide(q, size * k, { titulo: true, italica: true }) + size * .04; } }); }
/** Lecturas del aparato: lectura(x, y, [['f', '440 Hz'], …], u). */
export const lectura = (x, y, l, u = 1) => l.forEach(([a, b], i) => { const z = elige(46, 46); K.texto(a.padEnd(6, ' ') + b, x, y + i * z * 1.3, z, { color: 'verde', u: seg(u, i * .15, .5 + i * .15), libre: u < 1 }); });
