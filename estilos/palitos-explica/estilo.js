// Figuras y redes: línea fina geométrica, dos tintas, tipografía limpia. Muchos muñecos iguales que forman la idea.
import { clamp, eo } from './base.js';
import { paso } from './gpu.js';
import { E, SU, enRuta, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f3efe6', tinta: '#22252d', claro: '#fbf9f3', oscuro: '#22252d', rojo: '#e4502e', naranja: '#e4502e', amarillo: '#e4502e', verde: '#22252d', azul: '#7b808a', morado: '#7b808a', rosa: '#f0b8a6', marron: '#a9adb5', gris: '#c9c5ba', piel: '#f3efe6' },
  ancho: 5, mano: 0, relleno: 'plano', trazo: 'plano', fuente: 'Jost, "Segoe UI", sans-serif', titulo: 'Jost, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 700, figura: 'palo',
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Titular a dos tintas: 'Seis pasos hasta *cualquiera*'. */
export function titular(s, x, y, size, u, o = {}) { const c = K.c; c.save(); c.font = `700 ${size}px ${K.cfg.titulo}`; const esp = c.measureText(' ').width; let l = [[]], w = 0, ac = false; const max = o.max ?? 1e9, ws = s.split(' ').map((p) => { if (p[0] === '*') ac = true; const r = [p.replaceAll('*', ''), ac]; if (p.replace(/[.,?!]$/, '').endsWith('*')) ac = false; return r; }); for (const p of ws) { const a = c.measureText(p[0]).width; if (w + a > max && l.at(-1).length) { l.push([]); w = 0; } l.at(-1).push([...p, w, a]); w += a + esp; } c.restore(); let n = 0; l.forEach((r, i) => { const an = r.at(-1)[2] + r.at(-1)[3], x0 = o.align === 'center' ? x - an / 2 : o.align === 'right' ? x - an : x; for (const [p, k, dx] of r) { const v = eo(clamp(u * (ws.length * .5 + 1) - n++ * .5)); if (v > 0) texto(p, x0 + dx, y + i * size * 1.08 + (1 - v) * 26, size, { color: k ? 'rojo' : 'tinta', alfa: v, titulo: true }); } }); }
/** Nodo de una red: figura con su círculo. */
export const nodo = (x, y, h, u, o = {}) => persona(x, y, h * eo(u), { color: o.activo ? 'rojo' : o.color, cabeza: o.activo ? 'rojo' : o.lleno ?? 'papel', pose: o.pose ?? 'normal', w: o.w, t: o.t, ...o });
/** Lazo curvo entre dos puntos, con un pulso que viaja (p 0–1). */
export function lazo(a, b, u, o = {}) { const tr = SU([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (o.alto ?? 60)], b], false, 14); linea(tr, { u, color: o.color, w: o.w ?? 5, discontinua: o.discontinua }); if (o.p > 0 && o.p < 1) { const [x, y] = enRuta(tr, o.p); forma(E(x, y, 13), 'rojo', { borde: false }); } }
/** Rótulo pequeño espaciado. */
export const pie = (s, x, y, u, o = {}) => texto(s.toUpperCase(), x, y, o.size ?? 30, { tracking: 5, color: o.color ?? 'azul', align: o.align ?? 'center', alfa: u });
