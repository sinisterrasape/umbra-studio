// Acuarela húmeda: el color florece desde un punto, se seca con borde y los planos lejanos se pierden en niebla.
import { H, TAU, W, eio, eo, hash } from './base.js';
import { paso } from './gpu.js';
import { LIN, PL, SU, alfa, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f4f1e8', tinta: '#33413f', claro: '#fbf9f1', oscuro: '#2f4a48', rojo: '#c56a56', naranja: '#dba06a', amarillo: '#e6cd86', verde: '#5d8f74', azul: '#6b9db5', morado: '#8d86ad', rosa: '#dcaba5', marron: '#8f7359', gris: '#a8b0ab', piel: '#e6c3a6', bruma: '#dfe6df' },
  ancho: 0, borde: null, mano: 4, relleno: 'agua', trazo: 'agua', aguada: true, fuente: '"Cormorant Garamond", Georgia, serif', titulo: '"Cormorant Garamond", Georgia, serif', peso: 700, escala: 1.5,
  acabado: [paso.acuarela(1), paso.papel(.13)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Lo que se dibuja dentro aparece como agua que se extiende desde (x, y): florece(x, y, radio final, u, () => …). */
export function florece(x, y, r, u, fn) { if (u <= 0) return; if (u >= 1) return fn(); const n = 26, k = eo(u) * r; K.recorta(SU(Array.from({ length: n }, (_, i) => { const a = i * TAU / n, d = k * (.8 + .34 * hash(i * 3.1) + .06 * Math.sin(K.t * 3 + i)); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }), true, 6), fn); }
/** Cordillera, bosque o costa lejana: silueta de lado a lado. tipo: 'montes' | 'bosque' | 'dunas'. */
export function lejania(y, alto, col, s = 1, tipo = 'montes', o = {}) { const p = []; for (let x = -200; x <= W + 200; x += tipo === 'bosque' ? 34 : 70) { const b = tipo === 'dunas' ? (Math.sin(x * .0035 + s) + 1) / 2 : tipo === 'bosque' ? .35 + .3 * Math.sin(x * .006 + s) + hash(x + s) * .4 : (Math.sin(x * .0052 + s * 2.1) * .5 + Math.sin(x * .013 + s) * .25 + hash(x + s) * .3 + .55) * .75; p.push([x, y - alto * b]); } forma(PL([...(tipo === 'bosque' ? p : SU(p, false, 4).s[0].p), [W + 200, y + (o.fondo ?? 1400)], [-200, y + (o.fondo ?? 1400)]]), col, { borde: false, alfa: o.alfa ?? .8 }); }
/** Aguada suave de un color a transparente (niebla, cielo). */
export function aguada(y0, y1, col, a = .6) { const c = K.c, h = K.color(col), d = c.createLinearGradient(0, y0, 0, y1); d.addColorStop(0, alfa(h, a)); d.addColorStop(1, alfa(h, 0)); c.save(); c.fillStyle = d; c.fillRect(-300, Math.min(y0, y1), W + 600, Math.abs(y1 - y0)); c.restore(); }
/** Lluvia fina. */
export const lluvia = (t, n = 120, a = .35) => { for (let i = 0; i < n; i++) { const x = hash(i) * (W + 200) - 100, f = (t * (1.1 + hash(i + 5) * .5) + hash(i + 9)) % 1, y = f * (H + 160) - 80; linea(LIN([x, y], [x - 10, y + 46]), { color: 'azul', w: 3, alfa: a, mano: 0 }); } };
/** Texto nítido con línea fina debajo. */
export const lema = (s, x, y, size, u, o = {}) => K.nitido(() => { const r = K.texto(s, x, y, size, { titulo: true, u: eio(u), color: 'oscuro', ...o }), x0 = o.align === 'center' ? x - r.ancho / 2 : x; if (r.ancho && o.sub !== false) K.linea(LIN([x0, y + r.alto - size * .8], [x0 + r.ancho * eo(u), y + r.alto - size * .8]), { w: 2.5, color: 'oscuro', mano: 0, materia: 'plano' }); });
