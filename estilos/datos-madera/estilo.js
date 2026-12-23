// Datos en madera: nogal torneado, bloques pintados y latón sobre papel cálido; el número siempre es un objeto.
import { TAU, clamp, elige, eo, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, R, SU, claro, oscuro, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#d9cbb8', tinta: '#2e241c', claro: '#f6efe2', oscuro: '#2e241c', rojo: '#c4553a', naranja: '#d98a4a', amarillo: '#d0a03c', verde: '#5c8a70', azul: '#5fa8a4', morado: '#7c647c', rosa: '#d8a08c', marron: '#6e4a30', gris: '#a08c74', piel: '#d8a07c', pelo: '#3a2a20' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"IBM Plex Sans", "Segoe UI", sans-serif', titulo: '"Libre Baskerville", Georgia, serif', pesoTitulo: 700,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: '#d9cbb8', sol: { de: [-6, 9, 4], color: '#fff0d8', fuerza: 2.9 }, relleno: ['#fff4e2', '#b89878', 1.1], foto: true, radio: 14, vineta: .25 });
export const mesa = (col = 'papel') => M.caja(0, -.5, 0, 90, .5, 90, col);
/** Veta de madera para una lámina: veta(w, h, color). */
export const veta = (w, h, col = 'marron', s = 1) => { K.forma(R(0, 0, w, h), col); const q = K.color(col); for (let i = 0; i < 90; i++) { const y = hash(i + s) * h * 1.2 - h * .1, a = hash(i + s + 3) * 14; K.linea(SU(Array.from({ length: 9 }, (_, j) => [w * j / 8, y + Math.sin(j * .8 + i * .3 + s) * a])), { w: 1 + hash(i) * 4, color: i % 3 ? oscuro(q, .35) : claro(q, .2), alfa: .1 + hash(i + 7) * .16 }); } };
/** Bloque de madera pintado con su valor grabado: bloque(x, z, alto, color, { w, u, texto, giro, y }). La altura es el dato. */
export function bloque(x, z, h, col, o = {}) { const u = eo(clamp(o.u ?? 1)); if (u <= 0) return; const w = o.w ?? 1, y = (o.y ?? 0) + (1 - u) * 4; M.en(x, y, z, { giro: o.giro ?? 0 }, () => { M.redonda(0, 0, 0, w, h, w, col, { radio: .05 }); if (o.texto) M.lamina(`bq_${o.texto}_${w}`, 0, h * .5 - w * .36, w / 2 + .012, w * .94, w * .7, (a, b) => { const q = Math.min(b * .66, a * .92 / K.mide(o.texto, 1, { titulo: true })); K.texto(o.texto, a / 2, b / 2 + q * .34, q, { titulo: true, align: 'center', color: o.letra ?? 'claro' }); }, { sombra: false, clave: 1, px: 400, pie: false }); }); }
/** Fila de cubos apilados: pila(x, z, cuántos, color, { u, lado }). Cada cubo es una unidad. */
export const pila = (x, z, n, col, o = {}) => { const l = o.lado ?? .8; for (let i = 0; i < n; i++) { const u = eo(seg(o.u ?? 1, i / n * .8, i / n * .8 + .2)); if (u > 0) M.redonda(x + (hash(i + x) - .5) * .06, i * (l + .02) + (1 - u) * 3, z + (hash(i + z + 3) - .5) * .06, l, l, l, col, { radio: .05, giro: (hash(i * 3 + x) - .5) * 9 }); } };
/** Disco torneado con años u horas grabados en el borde: disco(x, z, radio, ['2015', …], { giro }). Devuelve posicion(i, distancia) → [x, z, giro]. */
export function disco(x, z, r, marcas, o = {}) { const n = marcas.length, g0 = o.giro ?? 0; M.torno(`dis_${r}`, [[0, 0], [r, 0], [r, .3], [r * .97, .42], [r * .84, .42], [r * .82, .32], [0, .32]], 'marron', x, 0, z); M.lamina(`dv_${r}_${n}`, x, .335, z, r * 1.62, r * 1.62, (w, h) => { K.recorta(E(w / 2, h / 2, w / 2), () => veta(w, h, '#7c5538', 5)); for (const q of [.3, .55, .8]) K.linea(E(w / 2, h / 2, w / 2 * q), { w: 3, color: '#4a3220', alfa: .5 }); }, { gx: -90, giro: g0, clave: 1, px: 1200, sombra: false, pie: false }); M.cilindro(x, .32, z, r * .42, .22, r * .42, 'amarillo', { materia: 'metal' }); const pos = (i, d) => { const a = (i / n) * TAU + g0 * Math.PI / 180; return [x + Math.sin(a) * d, z + Math.cos(a) * d, a * 180 / Math.PI]; }; marcas.forEach((s, i) => { const [a, b, g] = pos(i, r * .905); M.lamina(`dm_${s}`, a, .44, b, r * .26, r * .11, (w, h) => K.texto(s, w / 2, h * .8, h * .8, { align: 'center', color: 'claro', peso: 700 }), { gx: -90, giro: g, clave: 1, px: 300, sombra: false, pie: false }); }); return pos; }
/** Título de libro de arte y dato con filete. */
export const titulo = (s, sub, x, y, size, u, o = {}) => { K.texto(s, x, y, size, { titulo: true, u, align: o.align, max: o.max }); if (sub) K.texto(sub, x, y + size * .8 + (o.baja ?? 0), size * .42, { alfa: seg(u, .5, 1), align: o.align, color: 'marron', peso: 700, max: o.max }); };
export const nota = (s, p, x, y, u, o = {}) => { if (u <= 0) return; const z = o.size ?? elige(60, 60); K.linea(LIN([p[0], p[1]], [x, y + 18]), { w: 3, color: o.color ?? 'rojo', u: seg(u, 0, .6) }); K.forma(E(p[0], p[1], 8), o.color ?? 'rojo'); K.texto(s, x, y, z, { color: o.color ?? 'rojo', peso: 700, align: o.align ?? 'center', alfa: seg(u, .4, .9) }); };
