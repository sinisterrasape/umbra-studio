// Manual de montaje: una sola línea de tinta, caras planas y la pieza nueva en amarillo. Mundo en cm: x, y (arriba), z. 
import { H, W, back, clamp, elige, eo, lienzo, rotular, seg } from './base.js';
import * as M from './manual.js';
export * from './base.js';
export * from './manual.js';
export const g = lienzo(), FUENTE = 'Inter, "Segoe UI", sans-serif', PAL = M.PAL;
/** Vista del mundo: vista({ cx, cy: píxeles donde cae el (0,0,0), ancho: cm que caben en la zona útil, az }). Al terminar: v.flush(g). */
export const vista = (o = {}) => M.makeView({ cx: o.cx ?? W / 2, cy: o.cy ?? elige(640, 980), s: o.s ?? elige(900, 880) / (o.ancho ?? 150), az: o.az ?? 45, el: o.el ?? 35.264 });
export function empezar() { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.setLineDash([]); g.fillStyle = PAL.paper; g.fillRect(0, 0, W, H); M.setLW(elige(3.2, 3.8)); M.setGrow(1); M.setGhost(0); M.setFillOverride(null); }
export function acabar() {}
export function letra(s, x, y, size, o = {}) { return rotular(g, s, x, y, { size, font: FUENTE, peso: o.peso ?? 600, color: o.color ?? PAL.ink, ...o }); }
/** Número de paso, enorme, arriba a la izquierda. */
export function paso(n, u = 1, o = {}) { if (u <= 0) return; const k = back(u, 1.4); g.save(); g.globalAlpha *= clamp(u * 3); letra(String(n), o.x ?? elige(110, 80), (o.y ?? elige(230, 330)) + (1 - k) * 30, elige(200, 240), { peso: 800, tracking: -8 }); g.restore(); }
/** «4×» junto a una pieza. */
export function cuantos(n, x, y, u = 1, size = elige(58, 72)) { if (u > 0) letra(`${n}×`, x, y, size, { peso: 800, alfa: clamp(u * 2) }); }
/** Recuadro redondeado (detalle, aviso, lista de piezas). fn(x, y, w, h) dibuja dentro, recortado. */
export function recuadro(x, y, w, h, u, fn, o = {}) { if (u <= 0) return; const k = back(u, 1.2); g.save(); g.translate(x + w / 2, y + h / 2); g.scale(k, k); g.translate(-x - w / 2, -y - h / 2); M.roundRect(g, x, y, w, h, o.r ?? 26, o.fondo ?? '#FFFFFF', o.lw ?? elige(3.6, 4.2)); g.beginPath(); g.roundRect(x, y, w, h, o.r ?? 26); g.clip(); fn?.(x, y, w, h); g.restore(); }
/** Globo de lupa: círculo con detalle y línea hasta el punto. */
export function lupa(px, py, x, y, r, u, fn) { if (u <= 0) return; const k = back(seg(u, .3, 1), 1.3) * r; M.dashed(g, [px, py], [x, y], { p: seg(u, 0, .5), dash: [], lw: 3 }); if (k <= 0) return; g.save(); g.beginPath(); g.arc(x, y, k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); g.translate(x, y); g.scale(k / r, k / r); fn(r); g.restore(); g.lineWidth = 4; g.strokeStyle = PAL.ink; g.stroke(); g.restore(); }
/** Persona del manual: redonda, sin cara detallada. pies en (x, y) de pantalla, h = alto. gesto: 'normal' | 'duda' | 'bien'. */
export function persona(x, y, h, gesto = 'normal', o = {}) {
  const s = h / 100, L = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); }; g.save(); g.translate(x, y); g.scale(s * (o.espejo ? -1 : 1), s); g.lineJoin = g.lineCap = 'round'; const tinta = elige(3, 3.6) / s, miembro = (p) => { L(p); g.strokeStyle = PAL.ink; g.lineWidth = 13 + tinta * 2; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 13; g.stroke(); };
  miembro([[-8, -38], [-10, -6]]); miembro([[8, -38], [10, -6]]); miembro(gesto === 'duda' ? [[-15, -68], [-28, -54], [-16, -44]] : [[-15, -68], [-24, -52], [-24, -38]]); g.beginPath(); g.roundRect(-20, -76, 40, 44, 15); g.fillStyle = '#fff'; g.strokeStyle = PAL.ink; g.lineWidth = tinta; g.fill(); g.stroke();
  miembro(gesto === 'bien' ? [[15, -68], [30, -78], [30, -96]] : gesto === 'duda' ? [[15, -68], [27, -72], [16, -84]] : [[15, -68], [24, -52], [24, -38]]); g.fillStyle = '#fff'; g.strokeStyle = PAL.ink; g.lineWidth = tinta; g.beginPath(); g.arc(0, -90, 15, 0, 7); g.fill(); g.stroke(); g.fillStyle = PAL.ink; for (const q of [-4, 6]) { g.beginPath(); g.arc(q, -92, 1.8, 0, 7); g.fill(); } g.beginPath(); if (gesto === 'duda') { g.moveTo(-3, -83); g.lineTo(6, -84); } else g.arc(1, -88, 6, .3, 2.6); g.lineWidth = tinta * .8; g.stroke(); g.restore();
  if (gesto === 'duda') letra('?', x + (o.espejo ? -.36 : .3) * h, y - h * 1.05, h * .34, { peso: 800 });
}
/** Mueve un punto 3D de «suelto» a «puesto» con frenado: entra(u, [0, 40, 0]) = desplazamiento que falta. */
export const entra = (u, d) => d.map((v) => v * (1 - eo(u)));
