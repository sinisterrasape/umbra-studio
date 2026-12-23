// Xilografía: negro que domina, luz abierta con la gubia y una tinta roja.
import { H, TAU, W, azar, clamp, eo, seg } from './base.js';
import { paso } from './gpu.js';
import { PL, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#e8dcc0', tinta: '#15110d', claro: '#e8dcc0', oscuro: '#15110d', rojo: '#b3271a', naranja: '#b3271a', amarillo: '#e8dcc0', verde: '#15110d', azul: '#15110d', morado: '#15110d', rosa: '#b3271a', marron: '#15110d', gris: '#e8dcc0', piel: '#e8dcc0', pelo: '#15110d' },
  ancho: 7, mano: 2.6, pincel: 1.1, relleno: 'plano', trazo: 'plano', volumen: 1, sombreado: { color: 'tinta', materia: 'gubia', alfa: 1 }, fuente: '"IM Fell English", Georgia, serif', titulo: 'Rye, Georgia, serif', acabado: [paso.tiembla(1.6, .06, 4), paso.papel(.16, 1.2), paso.vineta(.2, .45)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Cielo o fondo negro abierto con golpes de gubia que rodean un punto de luz. */
export function tallado(x, y, r, o = {}) { const c = K.c, q = azar(o.semilla ?? 4), R0 = Math.hypot(W, H); c.save(); c.fillStyle = K.color(o.fondo ?? 'tinta'); c.fillRect(-W, -H, W * 3, H * 3); c.fillStyle = K.color(o.color ?? 'papel'); for (let k = r; k < R0; k += o.sep ?? 25) { const n = Math.floor(k * TAU / (o.largo ?? 104)); for (let i = 0; i < n; i++) { const a = (i + q()) * TAU / n + K.t * .01 * (o.v ?? 1), l = (.3 + q() * .5) * TAU / n, w = (o.w ?? 9) * clamp(1.5 - (k - r) / (R0 * (o.alcance ?? .62))) * (.5 + q() * .7); if (w < .7) continue; c.beginPath(); for (let j = 0; j <= 6; j++) { const f = j / 6, z = k + Math.sin(f * Math.PI) * w * .5; c.lineTo(x + Math.cos(a + l * f) * z, y + Math.sin(a + l * f) * z); } for (let j = 6; j >= 0; j--) { const f = j / 6, z = k - Math.sin(f * Math.PI) * w * .5; c.lineTo(x + Math.cos(a + l * f) * z, y + Math.sin(a + l * f) * z); } c.fill(); } } c.restore(); }
/** Golpes de gubia claros dentro de una forma negra, siguiendo un ángulo. */
export function vetas(tr, ang = 0, o = {}) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of tr.s) for (const [x, y] of s.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const q = azar(o.semilla ?? 5), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = Math.hypot(x1 - x0, y1 - y0) / 2, s = o.sep ?? 17; K.recorta(tr, () => K.en(cx, cy, { giro: ang }, () => { for (let y = -d; y < d; y += s) for (let x = -d; x < d; x += 60 + q() * 60) { const l = 24 + q() * 62, w = (o.w ?? 5) * (.4 + q()); if (q() > (o.dens ?? .62)) continue; K.forma(PL([[x, y], [x + l * .5, y - w / 2], [x + l, y], [x + l * .5, y + w / 2]]), o.color ?? 'papel', { borde: false, volumen: false }); } })); }
/** Forma negra tallada: bloque(trazado, ángulo de la veta). */
export const bloque = (tr, ang = 0, o = {}) => { K.forma(tr, o.color ?? 'tinta', { borde: o.borde ?? 'papel', w: o.wb ?? 5, volumen: false }); vetas(tr, ang, o); };
/** Título tallado: letra clara en banda negra. */
export function titulo(s, x, y, size, u, o = {}) { if (u <= 0) return; const w = K.mide(s, size, { titulo: true }) + size, k = eo(u); K.en(x, y, { escala: 1, alfa: u * 3 }, () => { K.forma(PL([[-w / 2 * k, -size * .92], [w / 2 * k, -size * 1], [w / 2 * k + 12, size * .4], [-w / 2 * k - 10, size * .34]]), o.color ?? 'tinta', { volumen: false, borde: 'papel', w: 5 }); K.texto(s, 0, 0, size, { titulo: true, align: 'center', color: 'papel', u: seg(u, .3, 1) }); }); }
