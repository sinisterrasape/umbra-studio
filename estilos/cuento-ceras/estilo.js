// Cuento de ceras: papel de color, cera que deja ver el papel, dibujo que respira y caras sencillas.
import { H, W, hash } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, SU, estrella, fijo, oscuro, taller, trama } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#2f3d86', tinta: '#2a2140', claro: '#fff4dc', oscuro: '#2a2140', rojo: '#d8483a', naranja: '#ee8b3c', amarillo: '#f8cc46', verde: '#5fa35a', azul: '#5b8edb', morado: '#8a63b8', rosa: '#f2a0a4', marron: '#8f5a37', gris: '#a9a6b8', piel: '#f6c9a4', pelo: '#5b3524' },
  ancho: 6, mano: 2.6, vivo: 5, relleno: 'cera', base: .62, trazo: 'cera', letra: 'plano', fuente: 'Fredoka, "Segoe UI", sans-serif', titulo: 'Fredoka, "Segoe UI", sans-serif', peso: 700, figura: 'chibi', escala: 1.5,
  fondo(g, t, K) { const p = K.papel ?? '#2f3d86'; fijo(g, `cera${p}`, (c) => { c.fillStyle = oscuro(p, .16); c.fillRect(0, 0, W, H); c.fillStyle = trama(p, 'cera', c); c.save(); c.scale(2.2, 2.2); c.fillRect(0, 0, W, H); c.restore(); }); }, acabado: [paso.papel(.13), paso.vineta(.25, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Color del papel de esta escena (llámala lo primero): hoja('#2f3d86'). */
export function hoja(c) { K.papel = c; K.cfg.fondo(K.g, K.t, K); }
/** Cielo de estrellas que parpadean. */
export const estrellas = (n, t, y1 = H * .6) => { for (let i = 0; i < n; i++) { const r = 9 + hash(i) * 12, b = .75 + .25 * Math.sin(t * 2 + i * 1.7); forma(estrella(hash(i + 7) * W, 40 + hash(i + 31) * y1, r * b), 'claro', { borde: false }); } };
/** Astro con cara (luna, sol, nube…): cara: 'dormido' | 'despierto' | 'feliz' | 'triste'. */
export function carita(x, y, r, col, gesto = 'despierto', o = {}) { forma(E(x, y, r), col, { borde: o.borde ?? false }); for (const s of [-1, 1]) { const ex = x + s * r * .36, ey = y - r * .08; if (gesto === 'dormido') linea(SU([[ex - r * .14, ey], [ex, ey + r * .08], [ex + r * .14, ey]]), { w: 7 }); else if (gesto === 'feliz') linea(SU([[ex - r * .14, ey], [ex, ey - r * .1], [ex + r * .14, ey]]), { w: 7 }); else { forma(E(ex, ey, r * .13, r * .15), 'claro', { w: 4 }); forma(E(ex + (o.mx ?? 0) * r * .05, ey + (o.my ?? 0) * r * .05, r * .065), 'tinta', { borde: false }); if (gesto === 'triste') linea(LIN([ex - r * .14, ey - r * (s < 0 ? .2 : .28)], [ex + r * .14, ey - r * (s < 0 ? .28 : .2)]), { w: 6 }); } forma(E(x + s * r * .56, y + r * .22, r * .11), 'rosa', { borde: false, alfa: .8 }); } const m = gesto === 'triste' ? -.1 : gesto === 'dormido' ? .04 : .12; linea(SU([[x - r * .16, y + r * .34], [x, y + r * (.34 + m)], [x + r * .16, y + r * .34]]), { w: 7 }); }
