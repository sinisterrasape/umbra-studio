// Pictogramas: figuras de señalética en movimiento, un color de fondo rotundo y blanco.
import { H, W, back, clamp, eo } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, R, SU, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f5c518', tinta: '#141414', claro: '#ffffff', oscuro: '#141414', rojo: '#d7261e', naranja: '#141414', amarillo: '#f5c518', verde: '#0b7a4b', azul: '#0a57a6', morado: '#141414', rosa: '#ffffff', marron: '#141414', gris: '#ffffff', piel: '#141414', pelo: '#141414' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Inter, "Segoe UI", sans-serif', titulo: 'Inter, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 700, figura: 'silueta',
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Fondo de la señal: panel('verde'). */
export const panel = (col) => { const c = K.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = K.color(col); c.fillRect(0, 0, W, H); c.restore(); };
/** Persona de pictograma (cabeza separada, extremidades redondas): picto(x, y, alto, { pose, color, anda, espejo, d, i, pd, pi, inc, falda }). Los pies en (x, y). Ángulos como en persona(). */
export function picto(x, y, h, o = {}) {
  const P = { normal: [[6, 2], [-6, -2], [3, 0], [-3, 0], 0], senala: [[95, 0], [-6, 0], [3, 0], [-3, 0], 0], corre: [[60, 85], [-50, 70], [58, -46], [-34, -62], 14], celebra: [[158, 8], [-158, -8], [12, 0], [-12, 0], 0], sentado: [[40, 40], [34, 44], [88, -88], [84, -84], 0], cae: [[130, 20], [-130, -20], [46, -40], [-30, -40], -30], piensa: [[42, 118], [-8, 0], [3, 0], [-3, 0], 0], lleva: [[58, 34], [50, 40], [3, 0], [-3, 0], 0], empuja: [[84, 6], [78, 8], [30, -8], [-36, -8], 18] }[o.pose ?? 'normal'];
  let [d, i, pd, pi, inc] = P; if (o.anda !== undefined) { const s = Math.sin(o.anda), a = o.pose === 'corre' ? 1.7 : 1; pd = [s * 30 * a, -Math.max(0, Math.cos(o.anda)) * 34 * a]; pi = [-s * 30 * a, -Math.max(0, -Math.cos(o.anda)) * 34 * a]; if (!o.pose || o.pose === 'normal' || o.pose === 'corre') { d = [-s * 28 * a, 14 + 18 * a]; i = [s * 28 * a, 14 + 18 * a]; } } d = o.d ?? d; i = o.i ?? i; pd = o.pd ?? pd; pi = o.pi ?? pi; inc = o.inc ?? inc;
  const col = o.color ?? 'claro', q = Math.PI / 180, pt = (x, y, a, l) => [x + Math.sin(a * q) * l, y + Math.cos(a * q) * l], z = { doble: false, pincel: false, color: col, materia: 'plano' }, tr = (s, a, l1, l2, w) => { const c = pt(s[0], s[1], a[0], l1), m = pt(c[0], c[1], a[0] + a[1], l2); K.linea(LIN(s, c, m), { ...z, w: w * K.k }); return m; };
  K.en(x, y, { escala: h / 100, espejo: o.espejo, giro: o.giro, alfa: o.alfa }, () => K.en(0, o.pose === 'sentado' ? 20 : 0, {}, () => { tr([-5, -48], pi, 22, 22, 9.4); tr([5, -48], pd, 22, 22, 9.4); K.en(0, -48, { giro: inc }, () => { K.forma(o.falda ? PL([[-10, -30], [10, -30], [20, 12], [-20, 12]]) : R(-10, -31, 20, 35, 5), col); tr([-11, -26], i, 15, 15, 6.6); const m = tr([11, -26], d, 15, 15, 6.6); K.forma(E(0, -43, 8.6), col); if (o.lleva) K.en(m[0], m[1], { giro: -inc }, o.lleva); }); }));
}
/** Señal con forma: 'cuadro' | 'circulo' | 'prohibido' | 'aviso'. fn dibuja dentro con origen en el centro y radio ~100. */
export function senal(tipo, x, y, r, u, fn, o = {}) { if (u <= 0) return; K.en(x, y, { escala: back(u) * r / 120, giro: o.giro }, () => { const col = o.color ?? { cuadro: 'azul', circulo: 'azul', prohibido: 'claro', aviso: 'amarillo' }[tipo]; if (tipo === 'cuadro') { K.forma(R(-124, -124, 248, 248, 26), 'claro'); K.forma(R(-114, -114, 228, 228, 18), col); } else if (tipo === 'aviso') { K.forma(SU([[0, -140], [134, 96], [-134, 96]], true, 2), 'tinta'); K.forma(PL([[0, -112], [108, 80], [-108, 80]]), col); } else { K.forma(E(0, 0, 124), 'claro'); K.forma(E(0, 0, 114), col); } fn?.(); if (tipo === 'prohibido') { K.linea(E(0, 0, 104), { w: 24 * K.k, color: 'rojo' }); K.linea(LIN([-74, -74], [74, 74]), { w: 24 * K.k, color: 'rojo' }); } }); }
/** Flecha gruesa de señal. */
export const flechon = (x, y, r, giro, u = 1, col = 'claro') => K.en(x, y, { giro, escala: back(u) * r / 100 }, () => K.forma(PL([[-90, -18], [22, -18], [-18, -60], [28, -60], [92, 0], [28, 60], [-18, 60], [22, 18], [-90, 18]]), col));
/** Rótulo de señalética: texto y raya. */
export const rotulo = (s, x, y, size, u, o = {}) => { const c = K.c; c.save(); c.beginPath(); c.rect(-W, y - size * 1.1, W * 3, size * (o.lineas ?? 1) * 1.14 + size * .35); c.clip(); K.texto(s, x, y + (1 - eo(clamp(u))) * size * 1.4, size, { titulo: true, tracking: -size * .025, color: 'claro', ...o }); c.restore(); };
