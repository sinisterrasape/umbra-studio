// Lápices de color: capas de rayado sobre papel con grano, sin contorno negro. Lámina de naturaleza con corte del terreno.
import { W, azar, elige, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, SU, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f7f3e8', tinta: '#4b4038', claro: '#fffaf0', oscuro: '#3f3831', rojo: '#c94f3d', naranja: '#dd8a3d', amarillo: '#ecc04f', verde: '#5f9447', azul: '#5a96c4', morado: '#8468a0', rosa: '#e39a9a', marron: '#946038', gris: '#8f8e88', piel: '#eebf98', cielo: '#a9cfe6', tierra: '#a8703f', hierba: '#7fae4e' },
  ancho: 2.6, mano: 1.2, relleno: 'lapiz', trazo: 'lapiz', base: .42, volumen: .22, fuente: '"Patrick Hand", "Segoe UI", sans-serif', titulo: '"Patrick Hand", "Segoe UI", sans-serif', escala: 1.25, letra: 'grano',
  acabado: [paso.papel(.17, 1.3), paso.color({ satura: 1.12, contraste: 1.04 })],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Franja que cruza la pantalla con borde irregular (cielo, colina, suelo): franja(y, alto, color, semilla). */
export function franja(y, h, col, s = 1, amp = 26, x0 = -200, x1 = W + 200) { const p = []; for (let x = x0; x <= x1; x += 90) p.push([x, y + Math.sin(x * .004 + s) * amp + (hash(x * .1 + s) - .5) * amp * .7]); forma(PL([...SU(p, false, 4).s[0].p, [x1, y + h], [x0, y + h]]), col, { borde: false, volumen: false }); }
/** Raíces que crecen desde (x, y) hacia abajo. */
export function raices(x, y, alto, u, o = {}) { const q = azar(o.semilla ?? 4), rama = (x, y, a, l, n, u0) => { if (n < 0 || l < 14) return; const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, k = seg(u, u0, u0 + .3); linea(SU([[x, y], [(x + x1) / 2 + (q() - .5) * l * .4, (y + y1) / 2], [x1, y1]], false, 5), { w: 3 + n * 3.4, color: o.color ?? 'claro', u: k }); for (const s of [-1, 1]) rama(x1, y1, a + s * (.25 + q() * .5), l * (.6 + q() * .2), n - 1, u0 + .17); }; for (const a of [.5, 1.1, 1.57, 2.05, 2.65]) rama(x, y, a, alto * .32, 3, 0); }
/** Etiqueta de lámina con línea recta. */
export const etiqueta = (s, x, y, px, py, u, o = {}) => { linea(LIN([px, py], [x, y - 14]), { u: seg(u, 0, .5), w: 3 }); forma(E(px, py, 7), 'tinta', { u: seg(u, 0, .2) }); texto(s, x + (o.align === 'right' ? -12 : 12), y, o.size ?? elige(48, 54), { u: seg(u, .4, 1), align: o.align, borde: 'papel', wb: 10 }); };
