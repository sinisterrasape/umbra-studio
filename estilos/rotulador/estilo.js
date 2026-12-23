// Rotulador negro: trazo grueso, papel blanco, un solo color de acento.
import { W, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, SU, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#fbfaf6', tinta: '#17171a', claro: '#ffffff', oscuro: '#17171a', rojo: '#e2442f', naranja: '#e2442f', amarillo: '#ffd84a', verde: '#17171a', azul: '#ffffff', morado: '#17171a', rosa: '#ffffff', marron: '#ffffff', gris: '#e4e2dc', piel: '#ffffff', pelo: '#17171a' },
  ancho: 8, mano: 1.5, pincel: 1.15, relleno: 'plano', trazo: 'plano', fuente: 'Caveat, "Segoe Print", cursive', peso: 700, titulo: 'Caveat, "Segoe Print", cursive', figura: 'palo', acabado: [paso.papel(.035)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Suelo con rayitas debajo. */
export const suelo = (y, u = 1, x0 = 0, x1 = W, curva = 0) => { const f = (x) => y - curva * (1 - Math.pow((x - (x0 + x1) / 2) / ((x1 - x0) / 2), 2)), p = Array.from({ length: 30 }, (_, i) => { const x = lerp(x0, x1, i / 29); return [x, f(x)]; }); linea(SU(p, false, 2), { u }); for (let x = x0 + 20; x < lerp(x0, x1, u); x += 38) linea(LIN([x, f(x) + 10], [x - 16, f(x) + 34]), { w: 4 }); };
/** Texto con subrayado a mano. */
export const titular = (s, x, y, size, u, o = {}) => { const r = texto(s, x, y, size, { u: seg(u, 0, .7), max: o.max, align: o.align }); if (r.alto > size * 1.5) r.ancho = r.ultimo; const x0 = o.align === 'center' ? x - r.ancho / 2 : x; if (r.ancho) linea(SU([[x0, y + r.alto - size * .92], [x0 + r.ancho * .5, y + r.alto - size * .98], [x0 + r.ancho, y + r.alto - size * .9]]), { u: seg(u, .7, 1), color: o.color ?? 'rojo', w: 9 }); };
/** Medida entre dos puntos. */
export const medida = (a, b, s, u, o = {}) => { flecha([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], a, { u, w: 5, color: o.color ?? 'rojo' }); flecha([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, { u, w: 5, color: o.color ?? 'rojo' }); texto(s, (a[0] + b[0]) / 2 + (o.dx ?? 0), (a[1] + b[1]) / 2 + (o.dy ?? -26), o.size ?? 74, { align: o.align ?? 'center', color: o.color ?? 'rojo', u: seg(u, .5, 1) }); };
/** Número de paso rodeado. */
export const numero = (n, x, y, u) => { linea(E(x, y, 34), { u, w: 5 }); texto(String(n), x, y + 17, 54, { align: 'center', u: seg(u, .5, 1) }); };
