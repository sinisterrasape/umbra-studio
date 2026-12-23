// Maqueta blanca: ciudad de cartón pluma en sala oscura; un sol que gira y luz de color proyectada sobre lo que importa.
import { back, clamp, elige, eo, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, R, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#14161a', tinta: '#14161a', claro: '#f8f6f0', oscuro: '#1c2026', rojo: '#ff5a48', naranja: '#ff9c3c', amarillo: '#ffd070', verde: '#5cd89c', azul: '#4c94ff', morado: '#a07cff', rosa: '#ff94b4', marron: '#a8886c', gris: '#a4a4a0', piel: '#e8d8c8', pelo: '#605850' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Inter, "Segoe UI", sans-serif', titulo: 'Jost, "Segoe UI", sans-serif', peso: 400, pesoTitulo: 400,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: '#14161a', sol: { de: [-8, 7, 4], color: '#ffe8cc', fuerza: 3.4 }, relleno: ['#a8b4d0', '#40404c', .75], foto: true, radio: 26, vineta: .4, niebla: ['#14161a', 34, 80] });
/** Dirección del sol a una hora (6–20): pásala a M.fotograma(fn, sol(17)). invierno: true = sol bajo. */
export const sol = (h, o = {}) => { const a = (h - 13) / 14 * Math.PI, alto = Math.max(.12, Math.cos(a)) * (o.invierno ? .45 : 1), ca = 1 - alto; return { sol: { de: [Math.sin(a) * 12, .8 + alto * 11, 6], color: ca > .6 ? '#ffc890' : '#fff2e0', fuerza: 2.2 + alto * 1.4 } }; };
/** Ciudad procedural en manzanas: ciudad({ n: manzanas por lado, lado, alto: (x, z) => altura | null para dejar hueco, color: (x, z, h) => color, u }) */
export function ciudad(o = {}) { const n = o.n ?? 11, l = o.lado ?? 2.1, s = o.semilla ?? 1; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i - (n - 1) / 2) * l, z = (j - (n - 1) / 2) * l, d = Math.hypot(x, z), q = hash(i * 7.1 + j * 3.7 + s); const parte_ = q > .55 ? [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42]] : q > .25 ? [[-.42, 0], [.42, 0]] : [[0, 0]]; parte_.forEach(([a, b], k) => { const X = x + a * l * .84 * .55, Z = z + b * l * .84 * .55, base = .35 + hash(i * 3 + j * 11 + k + s) * .9 + Math.max(0, 1 - d / (n * l * .32)) * 2.2 * hash(i + j * 5 + k), h = o.alto ? o.alto(X, Z, base) : base; if (h === null || h <= 0) return; const u = o.u === undefined ? 1 : eo(seg(o.u, d / (n * l) * .8, d / (n * l) * .8 + .25)); if (u <= 0) return; const w = parte_.length === 1 ? l * .74 : l * .37, f = parte_.length === 4 ? l * .37 : l * .74; M.caja(X, 0, Z, w, h * u, f, o.color?.(X, Z, h) ?? '#ece8e0'); if (h > 1.3) M.caja(X, h * u, Z, w * .5, .12, f * .5, '#dcd8d0'); }); } }
/** Tablero de la maqueta. */
export const base = (l = 26, col = '#d8d4cc') => { M.caja(0, -.3, 0, l, .3, l, col); M.caja(0, -3, 0, 200, .2, 200, '#1c1e24'); };
/** Luz proyectada en el suelo: proyecta('id', x, z, w, d, (w, h) => dibujo del taller, { u }). Brilla sobre la maqueta. */
export const proyecta = (id, x, z, w, d, fn, o = {}) => M.lamina(id, x, (o.y ?? 0) + .03, z, w, d, fn, { gx: -90, px: o.px ?? 1200, vivo: o.vivo ?? true, luz: true, sombra: false, pie: false });
/** Torre protagonista de color luminoso. */
export const torre = (x, z, w, h, col = 'naranja', o = {}) => { M.caja(x, 0, z, w, h, o.d ?? w, col, { materia: o.materia ?? 'mate' }); M.caja(x, h, z, w * .5, .18, (o.d ?? w) * .5, '#ece8e0'); };
/** Parque: árboles de bola blanca o verde. */
export const parque = (x, z, w, d, n, u = 1, col = 'verde') => { for (let i = 0; i < n; i++) { const k = back(seg(u, i / n * .6, i / n * .6 + .4)); if (k <= 0) continue; const a = x + (hash(i * 1.7 + x) - .5) * w, b = z + (hash(i * 2.9 + z) - .5) * d, r = .22 + hash(i) * .2; M.cilindro(a, 0, b, .05, .3 * k, .05, '#c8c0b4'); M.esfera(a, .32 * k + r * .5, b, r * 2 * k, r * 2 * k, r * 2 * k, col); } };
/** Rótulo de sala: número fino y frase. */
export const dato = (v, s, x, y, u, o = {}) => { const z = o.size ?? elige(190, 200); K.texto(v, x, y, z, { titulo: true, color: o.color ?? 'claro', alfa: clamp(u * 2), align: o.align, sombra: o.sombra }); K.linea(LIN([x - (o.align === 'center' ? 130 : 0), y + z * .2], [x - (o.align === 'center' ? 130 : 0) + 260 * eo(clamp(u)), y + z * .2]), { w: 3, color: o.color ?? 'claro', alfa: .8 }); K.texto(s, x, y + z * .2 + 66, elige(48, 50), { color: 'claro', alfa: seg(u, .4, 1), align: o.align, max: o.max ?? 800, borde: 'tinta', wb: 12 }); };
export const marca = (s, p, u, o = {}) => { if (u <= 0) return; const X = p[0] + (o.dx ?? 110), Y = p[1] + (o.dy ?? -130), z = o.size ?? elige(48, 48), w = K.mide(s, z) + 40; K.linea(LIN([p[0], p[1]], [X, Y]), { w: 2.5, color: 'claro', u: seg(u, 0, .5) }); K.forma(R(X - w / 2, Y - z * 1.2, w, z * 1.6, 6), 'tinta', { alfa: .85 * seg(u, .4, .8) }); K.texto(s, X, Y - z * .1, z, { align: 'center', color: 'claro', alfa: seg(u, .4, .8) }); };
