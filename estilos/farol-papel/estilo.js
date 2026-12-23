// Farol de papel: capas de papel con luz detrás; lo cercano es oscuro, lo lejano arde.
import { H, W } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, R, SU, alfa, mezcla, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#1c0f1e', tinta: '#2a0f1a', claro: '#ffe9b8', oscuro: '#1d0c18', rojo: '#c8321f', naranja: '#e8722a', amarillo: '#ffc35a', verde: '#5e3a34', azul: '#4a2848', morado: '#5b2a4c', rosa: '#e8876a', marron: '#7a2c22', gris: '#8a4a3c', piel: '#3a1420', pelo: '#1d0c18' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Cormorant Garamond", Georgia, serif', titulo: '"Cormorant Garamond", Georgia, serif', peso: 700, pesoTitulo: 700, figura: 'silueta',
  acabado: [paso.papel(.15, .8), paso.brillo(.62, 26, .55), paso.vineta(.5, .32)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Resplandor. */
export const luz = (x, y, r, col = 'amarillo', a = .8) => { const c = K.c, h = K.color(col), d = c.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, alfa(h, a)); d.addColorStop(.45, alfa(h, a * .4)); d.addColorStop(1, alfa(h, 0)); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = d; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
/** Fondo encendido: de naranja vivo en el centro a noche en los bordes. fuerza 0–1. */
export function encendido(x, y, fuerza = 1) { const c = K.c, v = fuerza * (.95 + .05 * Math.sin(K.t * 7) * Math.sin(K.t * 3.1)), d = c.createRadialGradient(x, y, 0, x, y, Math.hypot(W, H) * .62); const m = (h) => mezcla('#140a18', h, v); d.addColorStop(0, m('#ffd87a')); d.addColorStop(.25, m('#f6a03c')); d.addColorStop(.55, m('#c4452a')); d.addColorStop(1, m('#4a1828')); c.fillStyle = d; c.fillRect(-W, -H, W * 3, H * 3); }
/** Capa de papel recortado con su sombra y su canto de luz: papel(trazado, prof 0 lejos – 1 cerca). */
export function papel(tr, prof = .5, o = {}) { const c = K.c, col = o.color ? K.color(o.color) : mezcla('#d9562c', '#1d0c18', prof); c.save(); c.shadowColor = 'rgba(20,4,12,.55)'; c.shadowBlur = 22; c.shadowOffsetY = 10; K.forma(tr, col, { borde: false }); c.restore(); K.linea(tr, { w: 2.5, color: '#ffce7a', alfa: .35 * (1 - prof * .6), mano: 0 }); }
/** Farolillo colgante con luz viva. */
export function farolillo(x, y, h, o = {}) { const v = Math.sin(K.t * 1.2 + x) * 4, on = o.on ?? 1; K.en(x, y, { giro: v }, () => { K.linea(LIN([0, -300], [0, 0]), { w: 3, color: 'oscuro' }); if (on) luz(0, h * .5, h * 1.5, o.color ?? 'naranja', .6 * on); K.forma(E(0, h * .5, h * .42, h * .46), mezcla('#5a1c1c', K.color(o.color ?? '#ff8a34'), .25 + .75 * on)); for (const f of [-.75, -.35, 0, .35, .75]) K.linea(SU([[f * h * .2, h * .06], [f * h * .42, h * .5], [f * h * .2, h * .94]]), { w: 2.4, color: '#7a2416', alfa: .6 }); K.forma(R(-h * .2, -2, h * .4, h * .09), 'oscuro'); K.forma(R(-h * .2, h * .92, h * .4, h * .08), 'oscuro'); for (let i = -2; i < 3; i++) K.linea(LIN([i * 6, h], [i * 7 + v, h * 1.28]), { w: 2.4, color: 'rojo' }); }); }
/** Greca de ondas o nubes de lado a lado. */
export const cenefa = (y, prof, amp = 60, s = 1, o = {}) => { const p = []; for (let x = -160; x <= W + 160; x += 20) p.push([x, y - Math.abs(Math.sin(x * .009 * (o.f ?? 1) + s + K.t * (o.v ?? 0))) * amp]); papel(PL([...p, [W + 160, H + 200], [-160, H + 200]]), prof, o); };
