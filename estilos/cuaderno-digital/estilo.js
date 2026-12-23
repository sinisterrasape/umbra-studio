// Cuaderno digital: lápiz fino sobre papel crema y color que entra después, un poco fuera de la línea.
import { elige, seg } from './base.js';
import { paso } from './gpu.js';
import { R, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f5efe2', tinta: '#38302b', claro: '#fdf8ee', oscuro: '#5a4a40', rojo: '#cf4b3c', naranja: '#e39347', amarillo: '#f0c257', verde: '#7ba35f', azul: '#6f9fbd', morado: '#9a7fae', rosa: '#e9aaa0', marron: '#8a5a3c', gris: '#b9b2a6', piel: '#f0c8a8' },
  ancho: 3.4, mano: 1.1, vivo: 0, doble: true, relleno: 'gouache', trazo: 'lapiz', fuente: 'Caveat, "Segoe Print", cursive', peso: 700, titulo: 'Caveat, "Segoe Print", cursive', volumen: .13, escala: .7,
  acabado: [paso.papel(.07), paso.vineta(.12, .45)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Dibujo en dos tiempos: primero la línea, luego el color corrido. boceto(trazado, color, u, desvío). */
export function boceto(tr, col, u = 1, dx = 7, dy = 6) { if (u <= 0) return; en(dx, dy, { alfa: seg(u, .5, .9) }, () => forma(tr, col, { borde: false })); linea(tr, { u: seg(u, 0, .6) }); }
/** Palabra con rotulador por detrás. */
export function marcada(s, x, y, size, u, col = 'amarillo') { const w = mide(s, size); if (u > .3) { const c = K.c; c.save(); c.globalAlpha = .75; c.fillStyle = PAL[col] ?? col; c.beginPath(); c.roundRect(x - 8, y - size * .56, (w + 16) * seg(u, .3, 1), size * .62, 10); c.fill(); c.restore(); } texto(s, x, y, size, { u: seg(u, 0, .6) }); return w; }
/** Muestras de color con nombre: gama([['verde', 'crudo'], …], x, y, u). */
export const gama = (l, x, y, u, s = 74) => l.forEach(([c, n], i) => { const k = seg(u, i / l.length * .7, i / l.length * .7 + .3); forma(R(x + i * (s + elige(46, 60)), y, s, s, 8), c, { u: k }); texto(n, x + i * (s + elige(46, 60)) + s / 2, y + s + 40, 38, { align: 'center', u: k }); });
/** Nota pequeña con flecha curva a lo que señala. */
export const nota = (s, x, y, px, py, u, o = {}) => { const w = mide(s, o.size ?? 46); texto(s, x, y, o.size ?? 46, { u: seg(u, 0, .6), color: o.color, align: o.align }); flecha([x + (o.align === 'right' ? -w * .5 : w * .5), y + (py > y ? 18 : -46)], [px, py], { curva: o.curva ?? 40, u: seg(u, .5, 1), w: 3, color: o.color }); };
