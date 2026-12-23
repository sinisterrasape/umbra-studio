// Formas puras: retícula de módulos con geometría básica en rojo, azul y amarillo.
import { TAU, clamp, eio, eo, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, PL, R, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f1e9d8', tinta: '#1b1a18', claro: '#fbf6ea', oscuro: '#1b1a18', rojo: '#d63c2a', naranja: '#e2782f', amarillo: '#f0b429', verde: '#2a6f63', azul: '#1f5fa8', morado: '#1f5fa8', rosa: '#eaa38f', marron: '#8a4a2c', gris: '#c9c1ae', piel: '#f0c9a0', pelo: '#1b1a18' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Jost, "Segoe UI", sans-serif', titulo: 'Jost, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 700, acabado: [paso.papel(.07), paso.grano(.03, 0)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Módulos: 'cuarto' | 'medio' | 'circulo' | 'triangulo' | 'rayas' | 'anillos' | 'puntos' | 'lleno' | 'arco' | 'rombo' | 'hojas'. */
export function modulo(tipo, x, y, s, col = 'rojo', o = {}) { const u = o.u ?? 1; if (u <= 0) return; K.en(x + s / 2, y + s / 2, { giro: (o.giro ?? 0) - (1 - eio(u)) * 90, escala: .2 + .8 * eo(u) }, () => { const h = s / 2; if (o.fondo) K.forma(R(-h, -h, s + .6, s + .6), o.fondo); if (tipo === 'lleno') K.forma(R(-h, -h, s, s), col); if (tipo === 'circulo') K.forma(E(0, 0, h * (o.r ?? .8)), col); if (tipo === 'cuarto') K.forma(PL([[-h, h], ...E(-h, h, s, s, -Math.PI / 2, 0).s[0].p]), col); if (tipo === 'medio') K.forma(PL(E(0, h, h, h, Math.PI, TAU).s[0].p), col); if (tipo === 'triangulo') K.forma(PL([[-h, h], [h, h], [-h, -h]]), col); if (tipo === 'rombo') K.forma(PL([[0, -h], [h, 0], [0, h], [-h, 0]]), col); if (tipo === 'rayas') for (let i = 0; i < 5; i++) K.forma(R(-h, -h + i * s / 5, s, s / 10), col); if (tipo === 'anillos') for (let i = 3; i > 0; i--) K.linea(E(0, 0, h * (i * .3 - .06)), { w: s * .07, color: col }); if (tipo === 'puntos') for (let i = 0; i < 16; i++) K.forma(E(-h + s * (i % 4 + .5) / 4, -h + s * (Math.floor(i / 4) + .5) / 4, s * .065), col); if (tipo === 'arco') { const a = E(-h, h, s, s, -Math.PI / 2, 0).s[0].p, b = E(-h, h, h, h, -Math.PI / 2, 0).s[0].p; K.forma(PL([...a, ...b.reverse()]), col); } if (tipo === 'hojas') { K.forma(PL([[-h, h], ...E(-h, h, h, h, -Math.PI / 2, 0).s[0].p]), col); K.forma(PL([[h, -h], ...E(h, -h, h, h, Math.PI / 2, Math.PI).s[0].p]), col); } }); }
/** Retícula entera desde texto: cada letra es un módulo. mosaico(x, y, s, [['cuarto','rojo',90,'azul'], null, …], columnas, u). */
export const mosaico = (x, y, s, celdas, cols, u = 1) => celdas.forEach((c, i) => { if (c) modulo(c[0], x + (i % cols) * s, y + Math.floor(i / cols) * s, s, c[1], { giro: c[2] ?? 0, fondo: c[3], u: seg(u, i / celdas.length * .65, i / celdas.length * .65 + .35) }); });
/** Transforma: círculo → cuadrado → triángulo. f de 0 a 2. */
export function forma3(x, y, r, f, col, giro = 0) { const n = 72, C = [], Q = [], Tt = [], P = (pol, i) => { const L = pol.length, q = i / n * L, k = Math.floor(q) % L, z = q - Math.floor(q); return [lerp(pol[k][0], pol[(k + 1) % L][0], z), lerp(pol[k][1], pol[(k + 1) % L][1], z)]; }; for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI * .75; C.push([Math.cos(a) * r, Math.sin(a) * r]); Q.push(P([[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => [x * .9, y * .9]), i)); Tt.push(P([[0, -r * 1.1], [r * 1.12, r * .85], [-r * 1.12, r * .85]], i + 0)); } const a = f < 1 ? C : Q, b = f < 1 ? Q : Tt, k = eio(clamp(f < 1 ? f : f - 1)); K.en(x, y, { giro }, () => K.forma(PL(a.map((p, i) => [lerp(p[0], b[i][0], k), lerp(p[1], b[i][1], k)])), col)); }
/** Barra que crece. */
export const barra = (x, y, w, h, col, u, giro = 0) => K.en(x, y, { giro }, () => K.forma(R(0, 0, w * eio(u), h), col));
