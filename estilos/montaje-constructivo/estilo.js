// Montaje constructivo: crema, negro y rojo; fotos en gris recortadas, cuñas diagonales y números gigantes a corte seco.
import { H, W, clamp, eo, lerp } from './base.js';
import { paso } from './gpu.js';
import { PL, R, taller } from './taller.js';
import { tomas } from './tomas.js';
export * from './base.js';
export * from './taller.js';
export * from './tomas.js';
export const K = taller({
  pal: { papel: '#ebe2cc', tinta: '#161412', claro: '#f7f1e0', oscuro: '#161412', rojo: '#d62a1c', naranja: '#d8642c', amarillo: '#dca43c', verde: '#4c6448', azul: '#34506c', morado: '#5c4a5c', rosa: '#d88c7c', marron: '#6c5440', gris: '#8c867a', piel: '#c8a88c', pelo: '#2a2420' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Big Shoulders Display", Impact, sans-serif', titulo: 'Anton, Impact, sans-serif', peso: 700, pesoTitulo: 400, acabado: [paso.papel(.12, 1), paso.grano(.05, 8)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const F = tomas(K);
export const lienzo_ = (col = 'papel') => K.forma(R(-W, -H, W * 3, H * 3), col);
/** Foto en blanco y negro con marco negro grueso, inclinada y con llegada en golpe: foto_(nombre | null, x, y, w, h, () => dibujo, u, { giro, desde: 'izquierda' | 'derecha' | 'arriba' | 'abajo', tono }). x, y = centro. */
export function retrato(n, x, y, w, h, alt, u, o = {}) { if (u <= 0) return; const k = eo(clamp(u * 1.6)), [dx, dy] = { izquierda: [-W, 0], derecha: [W, 0], arriba: [0, -H], abajo: [0, H] }[o.desde ?? 'derecha']; K.en(x + dx * (1 - k), y + dy * (1 - k), { giro: o.giro ?? 0 }, () => { const m = o.marco ?? 14; if (m) K.forma(R(-w / 2 - m, -h / 2 - m, w + m * 2, h + m * 2), 'tinta'); F.toma(n, -w / 2, -h / 2, w, h, alt, { gris: 1, contraste: 1.35, luz: 1.08, zoom: 1.05 + clamp((K.t % 100) * .004), tono: o.tono ?? '#c8b080', velo: o.velo ?? .16, ...o }); }); }
/** Foto recortada con una forma (círculo, cuña…): recorte(trazado, nombre | null, () => dibujo, [x, y, w, h]). */
export const recorte = (tr, n, alt, z, o = {}) => K.recorta(tr, () => F.toma(n, ...z, alt, { gris: 1, contraste: 1.4, luz: 1.08, tono: '#c8b080', velo: .16, ...o }));
/** Cuña o franja diagonal que entra: franja(x, y, largo, grosor, ángulo, color, u). (x, y) = centro. */
export const franja = (x, y, l, g, ang, col, u) => { if (u <= 0) return; const k = eo(clamp(u)); K.en(x, y, { giro: ang }, () => K.forma(R(-l / 2, -g / 2, l * k, g), col ?? 'rojo')); };
export const cuna = (x, y, l, g, ang, col, u) => { if (u <= 0) return; const k = eo(clamp(u)); K.en(x, y, { giro: ang }, () => K.forma(PL([[0, -g / 2], [l * k, 0], [0, g / 2]]), col ?? 'rojo')); };
/** Palabra enorme que entra a golpe, ajustada a un ancho: golpe('410', x, y, ancho, u, { color, alto máximo, giro }). (x, y) = izquierda, línea base. Devuelve el alto. */
export function golpe(s, x, y, w, u, o = {}) { const z = Math.min(o.alto ?? 600, w / K.mide(s, 1, { titulo: true })); if (u > 0) K.en(x, y, { giro: o.giro ?? 0, escala: lerp(1.5, 1, eo(clamp(u * 3))), alfa: clamp(u * 6) }, () => K.texto(s, 0, 0, z, { titulo: true, color: o.color ?? 'tinta' })); return z; }
/** Etiqueta negra o roja. */
export const tira = (s, x, y, size, u, o = {}) => { if (u <= 0) return; const w = K.mide(s, size) + size * .7; K.en(x, y, { giro: o.giro ?? 0 }, () => K.recorta(R(0, -size, w * eo(clamp(u * 1.6)), size * 1.4), () => { K.forma(R(0, -size, w, size * 1.4), o.color ?? 'tinta'); K.texto(s, size * .35, size * .06, size, { color: 'claro', libre: true }); })); };
/** Engranaje, rayos o círculos de fondo. */
export const rayos = (x, y, r, n = 18, col = 'rojo', a = 1) => { for (let i = 0; i < n; i++) K.en(x, y, { giro: i * 360 / n + K.t * 3 }, () => K.forma(PL([[r * .35, -r * .02], [r, -r * .07], [r, r * .07], [r * .35, r * .02]]), col, { alfa: a })); };
