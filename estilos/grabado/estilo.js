// Grabado antiguo: se pinta en grises con volumen y el acabado lo convierte en líneas de buril.
import { W, elige, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, claro, oscuro, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f4f4f4', tinta: '#101010', claro: '#fafafa', oscuro: '#2a2a2a', rojo: '#6a6a6a', naranja: '#a0a0a0', amarillo: '#d2d2d2', verde: '#7c7c7c', azul: '#8c8c8c', morado: '#5a5a5a', rosa: '#c0c0c0', marron: '#5e5e5e', gris: '#9c9c9c', piel: '#dedede', pelo: '#383838' },
  ancho: 5, mano: .6, relleno: 'plano', trazo: 'plano', volumen: .5, fuente: '"IM Fell English", Georgia, serif', titulo: '"IM Fell English", Georgia, serif',
  acabado: [paso.buril(6.4, .5, '#1d1712', '#ecdfc4', 1), paso.papel(.13), paso.vineta(.26, .42)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Sombra suave (se convierte en rayado): sombra(x, y, rx, ry, fuerza). */
export function sombra(x, y, rx, ry, k = .6) { const c = K.c; c.save(); c.translate(x, y); c.scale(1, ry / rx); const d = c.createRadialGradient(0, 0, 0, 0, 0, rx); d.addColorStop(0, `rgba(0,0,0,${k})`); d.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = d; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore(); }
/** Volumen redondo dentro de un trazado: luz arriba a la izquierda, sombra abajo a la derecha. */
export function modela(tr, tono = '#b0b0b0', k = .75, o = {}) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of tr.s) for (const [x, y] of q.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const c = K.c; K.recorta(tr, () => { const w = x1 - x0, h = y1 - y0, r = Math.max(w, h), d = o.lineal ? c.createLinearGradient(x0, 0, x1, 0) : c.createRadialGradient(x0 + w * .32, y0 + h * .28, 0, x0 + w * .42, y0 + h * .4, r * .78), h0 = K.color(tono); d.addColorStop(0, claro(h0, .7 * k)); d.addColorStop(o.lineal ? .3 : .35, h0); d.addColorStop(.85, oscuro(h0, .85 * k)); d.addColorStop(1, oscuro(h0, .6 * k)); c.fillStyle = d; c.fillRect(x0 - 5, y0 - 5, w + 10, h + 10); }); K.linea(tr, { w: o.w ?? 4.5 }); }
/** Texto grabado, nítido, con la tinta del papel. */
export const letra = (s, x, y, size, o = {}) => K.nitido(() => K.texto(s, x, y, size, { color: '#1d1712', ...o }));
/** Título de lámina con número y filetes. */
export function lamina(num, s, u, o = {}) { K.nitido(() => { const y = o.y ?? elige(146, 220), n = o.size ?? elige(76, 78); K.texto(num, W / 2, y - n * .95, n * .46, { align: 'center', color: '#1d1712', alfa: u, italica: true }); K.texto(s, W / 2, y, n, { align: 'center', color: '#1d1712', u, max: elige(1500, 940), alto: n }); }); }
/** Llamada con letra: referencia(x, y, px, py, 'a. caldera', u). */
export function referencia(x, y, px, py, s, u, o = {}) { K.nitido(() => { K.linea(LIN([px, py], [x, y - 12]), { w: 2.6, color: '#1d1712', u: seg(u, 0, .5), mano: 0 }); K.texto(s, x + (o.align === 'right' ? -10 : 10), y, o.size ?? elige(46, 50), { color: '#1d1712', italica: true, align: o.align, u: seg(u, .4, 1), borde: '#ecdfc4', wb: 9 }); }); }
