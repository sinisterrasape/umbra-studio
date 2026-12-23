// Una sola línea: la pluma no se levanta. Un color de acento para lo que importa.
import { clamp, eio, lerp } from './base.js';
import { paso } from './gpu.js';
import { PL, SU, enRuta, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f1ebdf', tinta: '#23211f', rojo: '#c2362b', claro: '#f1ebdf' }, ancho: 5, mano: .5, relleno: 'plano', trazo: 'plano', fuente: 'Caveat, "Segoe Print", cursive', titulo: 'Caveat, "Segoe Print", cursive', peso: 700,
  acabado: [paso.papel(.09), paso.vineta(.22, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
const N = 420;
/** Convierte puntos en una línea suave de N pasos iguales (créala fuera de dibujar). */
export function hilo(pts, suave = true) { const p = (suave ? SU(pts, false, 10) : PL(pts, false)).s[0].p, L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const o = []; let j = 1; for (let i = 0; i <= N; i++) { const d = L.at(-1) * i / N; while (j < p.length - 1 && L[j] < d) j++; const f = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1); o.push([lerp(p[j - 1][0], p[j][0], f), lerp(p[j - 1][1], p[j][1], f)]); } return o; }
/** La línea se transforma de un dibujo en otro: funde(hiloA, hiloB, u). */
export const funde = (a, b, u) => { const k = eio(u); return a.map((p, i) => { const r = clamp(k * 1.5 - i / N * .5), e = r * r * (3 - 2 * r); return [lerp(p[0], b[i][0], e), lerp(p[1], b[i][1], e)]; }); };
/** Dibuja la línea hasta u, con la pluma en la punta. o: { w, color, acento: [desde, hasta, color] (0–1), pluma: false }. */
export function traza(h, u = 1, o = {}) { if (u <= 0) return; linea(PL(h, false), { u, w: o.w ?? 5, color: o.color, mano: o.mano }); if (o.acento) { const [a, b, c] = o.acento, i = Math.floor(a * N), j = Math.floor(Math.min(b, u) * N); if (j > i + 1) linea(PL(h.slice(i, j + 1), false), { w: (o.w ?? 5) + 2, color: c ?? 'rojo' }); } if (u < 1 && o.pluma !== false) { const [x, y] = enRuta(PL(h, false), u), c = K.c; c.save(); c.translate(x, y); c.rotate(.62); c.fillStyle = 'rgba(60,45,30,.12)'; c.beginPath(); c.ellipse(60, -80, 26, 170, .5, 0, 7); c.fill(); c.fillStyle = '#2c2a28'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-13, -42); c.lineTo(-15, -250); c.lineTo(15, -250); c.lineTo(13, -42); c.closePath(); c.fill(); c.fillStyle = '#b98b3e'; c.fillRect(-14, -64, 28, 9); c.fillStyle = '#d9d5cc'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -26); c.lineTo(7, -26); c.closePath(); c.fill(); c.restore(); } }
/** Mueve o escala un hilo. */
export const lleva = (h, x, y, e = 1) => h.map((p) => [x + p[0] * e, y + p[1] * e]);
