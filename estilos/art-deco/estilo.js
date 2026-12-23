// Art déco: simetría, líneas doradas paralelas, abanicos y rayos sobre negro o verde profundo.
import { H, TAU, W, clamp, elige, eo, hash, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, R, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#0f1a1c', tinta: '#0b1214', claro: '#f3e3b8', oscuro: '#0b1214', rojo: '#a83a2e', naranja: '#c98a3a', amarillo: '#d9ae55', verde: '#1f4a44', azul: '#1c3a4a', morado: '#3a2a44', rosa: '#d9a08a', marron: '#7a5426', gris: '#8a8f86', piel: '#e6c08a', pelo: '#0b1214', oro: '#d9ae55' },
  ancho: 3, borde: 'amarillo', mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Poiret One", Jost, sans-serif', titulo: 'Limelight, Georgia, serif', acabado: [paso.brillo(.72, 12, .35), paso.grano(.05, 0), paso.vineta(.4, .36)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Relleno dorado con brillo que cruza. */
export function oro(tr, o = {}) { const c = K.c; K.recorta(tr, () => { const x = ((K.t * .2 + (o.fase ?? 0)) % 1.5 - .25) * W, d = c.createLinearGradient(x - 500, 0, x + 500, 300); d.addColorStop(0, '#a87a30'); d.addColorStop(.45, '#d9ae55'); d.addColorStop(.5, '#fff0c0'); d.addColorStop(.55, '#d9ae55'); d.addColorStop(1, '#a87a30'); c.fillStyle = d; c.fillRect(-W, -H, W * 3, H * 3); }); }
/** Abanico de láminas: abanico(x, y, radio, u, { desde, hasta (grados, 180–360 = arriba), n }). */
export function abanico(x, y, r, u, o = {}) { const n = o.n ?? 9, a0 = (o.desde ?? 180) * Math.PI / 180, a1 = (o.hasta ?? 360) * Math.PI / 180; for (let i = 0; i < n; i++) { const k = eo(clamp(u * 1.6 - Math.abs(i - (n - 1) / 2) / n)); if (k <= 0) continue; const p = lerp(a0, a1, i / n), q = lerp(a0, a1, (i + 1) / n), R1 = r * k * (o.escalon ? 1 - Math.abs(i - (n - 1) / 2) / n * o.escalon : 1); const tr = PL([[x, y], ...E(x, y, R1, R1, p, q).s[0].p]); K.forma(tr, i % 2 ? o.c1 ?? 'verde' : o.c2 ?? 'azul', { w: 3 }); for (const f of [.62, .7, .94]) K.linea(E(x, y, R1 * f, R1 * f, p, q), { w: 2.4, color: 'oro' }); } }
/** Rayos dorados que se abren desde un punto. */
export const rayos = (x, y, r, u, n = 24, col = 'oro') => { for (let i = 0; i < n; i++) { const a = i * TAU / n, k = eo(clamp(u * 1.4 - (i % 3) * .13)); if (k > 0) K.linea(LIN([x + Math.cos(a) * r * .12, y + Math.sin(a) * r * .12], [x + Math.cos(a) * r * k * (i % 2 ? .8 : 1), y + Math.sin(a) * r * k * (i % 2 ? .8 : 1)]), { w: i % 2 ? 2 : 6, color: col }); } };
/** Marco escalonado que se traza. */
export function marco(u) { const m = elige(46, 42); [0, 14, 34].forEach((d, i) => { const a = m + d, e = 70 + i * 6; K.linea(PL([[a + e, a], [W - a - e, a], [W - a - e, a + e * .5], [W - a - e * .5, a + e * .5], [W - a - e * .5, a + e], [W - a, a + e], [W - a, H - a - e], [W - a - e * .5, H - a - e], [W - a - e * .5, H - a - e * .5], [W - a - e, H - a - e * .5], [W - a - e, H - a], [a + e, H - a], [a + e, H - a - e * .5], [a + e * .5, H - a - e * .5], [a + e * .5, H - a - e], [a, H - a - e], [a, a + e], [a + e * .5, a + e], [a + e * .5, a + e * .5], [a + e, a + e * .5]]), { w: i === 1 ? 6 : 2.4, color: 'oro', u: seg(u, i * .1, .8 + i * .1) }); }); }
/** Rascacielos escalonado y simétrico. */
export function rascacielos(x, y, h, u = 1, o = {}) { const k = eo(u), w = (o.w ?? h * .36); if (k <= 0) return; const n = 4; for (let i = 0; i < n; i++) { const a = w * (1 - i * .23), y0 = y - h * k * [0, .42, .66, .82][i], y1 = y - h * k * [.42, .66, .82, .93][i]; K.forma(R(x - a / 2, y1, a, y0 - y1 + 2), i % 2 ? 'azul' : 'verde', { w: 3 }); const m = 5 - i; for (let j = 0; j < m; j++) { const px = x - a / 2 + a * (j + .5) / m, aw = a / m * .34; K.forma(R(px - aw / 2, y1 + 12, aw, Math.max(1, y0 - y1 - 20)), hash(j + i * 7) > .35 ? 'oro' : 'oscuro', { borde: false }); } } K.linea(LIN([x, y - h * k * .93], [x, y - h * k * 1.12]), { w: 5, color: 'oro' }); }
/** Título en oro con filetes a los lados. */
export function titulo(s, x, y, size, u, o = {}) { if (u <= 0) return; const c = K.c, w = K.mide(s, size, { titulo: true, tracking: 6 }), k = eo(u), e = Math.min(1, elige(1560, 920) / w); K.en(x, y, { escala: e }, () => { const d = c.createLinearGradient(0, -size, 0, 0); d.addColorStop(0, '#fff0c0'); d.addColorStop(.55, '#d9ae55'); d.addColorStop(1, '#9a6c26'); K.texto(s, 0, 0, size, { titulo: true, tracking: 6, align: 'center', color: d, u: k }); for (const f of [size * .32, size * .42]) K.linea(LIN([-w / 2 * k, f], [w / 2 * k, f]), { w: f > size * .35 ? 2 : 5, color: 'oro' }); }); }
