// Investigación visual: fondo casi negro, prueba grande a un lado, ficha sobria, línea de tiempo y marcas rojas finas.
import { H, MATERIAL, W, clamp, elige, eo, imagen, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, R, taller } from './taller.js';
import { hay, tomas } from './tomas.js';
export * from './base.js';
export * from './taller.js';
export * from './tomas.js';
export const K = taller({
  pal: { papel: '#0b0c0e', tinta: '#0b0c0e', claro: '#f0efeb', oscuro: '#16181b', rojo: '#e5484d', naranja: '#e8924c', amarillo: '#e6c65c', verde: '#5cb88a', azul: '#5a94d8', morado: '#8c80b8', rosa: '#d8949c', marron: '#8a7460', gris: '#8c9096', piel: '#d4b09c', pelo: '#2a2624' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Inter, "Segoe UI", sans-serif', titulo: 'Inter, "Segoe UI", sans-serif', peso: 400, pesoTitulo: 800, acabado: [paso.grano(.035, 10)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const F = tomas(K);
export const mesa = () => K.forma(R(-W, -H, W * 3, H * 3), 'papel');
/** Zonas: PRUEBA (imagen) y FICHA (texto). */
export const PRUEBA = elige([60, 60, 1120, 720], [40, 160, 1000, 660]);
export const FICHA = elige([1240, 60, 620, 720], [60, 860, 960, 330]);
/**
 * Prueba con acercamiento: prueba(nombre | null, () => dibujo, { foco: [x, y] 0–1, zoom: 1–5, u, gris, zona }). Devuelve pos(x, y) → pantalla para señalar puntos de la imagen (0–1).
 */
export function prueba(n, alt, o = {}) { const [x, y, w, h] = o.zona ?? PRUEBA, u = eo(clamp(o.u ?? 1)), f = o.foco ?? [.5, .5], z = Math.max(1.001, o.zoom ?? 1); K.recorta(R(x, y, w, h * u), () => F.toma(n, x, y, w, h, alt, { gris: o.gris ?? 1, contraste: 1.1, luz: .95, zoom: z, px: f[0], py: f[1] })); K.linea(R(x, y, w, h * u), { w: 1.5, color: '#34383e' }); const m = n && hay(n) ? MATERIAL[n] : null, iw = m?.w ?? W, ih = m?.h ?? H, e = Math.max(w / iw, h / ih) * z, a = w / e, b = h / e, sx = clamp(f[0] * iw - a / 2, 0, iw - a), sy = clamp(f[1] * ih - b / 2, 0, ih - b); return (px, py) => [x + (px * iw - sx) * e, y + (py * ih - sy) * e]; }
/** Marco de detalle rojo con etiqueta. (x, y) = centro en pantalla. */
export const detalle = (x, y, w, h, s, u, o = {}) => { if (u <= 0) return; const k = lerp(1.25, 1, eo(clamp(u * 1.5))), col = o.color ?? 'rojo'; K.en(x, y, { escala: k, alfa: clamp(u * 3) }, () => { K.linea(R(-w / 2, -h / 2, w, h), { w: 4, color: col }); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) K.linea(LIN([a * w / 2, b * h / 2], [a * (w / 2 + 20), b * (h / 2 + 20)]), { w: 4, color: col }); }); if (s) { const z = o.size ?? 42, q = K.mide(s, z, { peso: 700 }) + 32, Y = y + (o.abajo ? h / 2 + 34 : -h / 2 - 34 - z * 1.3); K.forma(R(x - q / 2, Y, q, z * 1.4), col, { alfa: seg(u, .4, .7) }); K.texto(s, x, Y + z * 1.02, z, { align: 'center', peso: 700, color: 'tinta', alfa: seg(u, .4, .7) }); } };
/** Ficha: sello pequeño, título y párrafos cortos. ficha('PRUEBA 1', 'Título', ['línea', …], u). */
export function ficha(sello, tit, ls, u, o = {}) { const [x, y, w] = FICHA; let Y = y + 36; K.texto(sello, x, Y, 36, { color: 'rojo', peso: 700, tracking: 4, alfa: clamp(u * 3) }); const z = o.size ?? elige(84, 84), m = K.texto(tit, x, Y + z * 1.15, z, { titulo: true, color: 'claro', max: w, alfa: seg(u, .1, .4) }), n = Math.max(1, Math.round((m?.alto ?? z) / (z * 1.14))); Y += z * (1.15 + (n - 1) * 1.14) + 50; K.linea(LIN([x, Y], [x + w * eo(seg(u, .3, .7)), Y]), { w: 1.5, color: '#3c4148' }); ls.forEach((s, i) => K.texto(s, x, Y + 66 + i * elige(66, 60), elige(44, 44), { color: i ? 'gris' : 'claro', max: w, alfa: seg(u, .45 + i * .12, .7 + i * .12) })); }
/** Línea de tiempo: tiempo([['18:21', 'llega'], …], actual (índice con decimales), { y }). */
export function tiempo(fs, k, o = {}) { const x = elige(100, 90), w = W - x * 2, y = o.y ?? elige(840, 1260), n = fs.length; K.linea(LIN([x, y], [x + w, y]), { w: 3, color: '#3c4148' }); K.linea(LIN([x, y], [x + w * clamp(k / (n - 1)), y]), { w: 5, color: 'rojo' }); fs.forEach(([h, s], i) => { const X = x + w * i / (n - 1), on = k >= i - .02, al = i === 0 ? 'left' : i === n - 1 ? 'right' : 'center', dx = i === 0 ? -8 : i === n - 1 ? 8 : 0; K.forma(E(X, y, on ? 11 : 8), on ? 'rojo' : '#5c626a'); K.texto(h, X + dx, y - 26, 42, { align: al, peso: 700, color: on ? 'claro' : 'gris' }); if (s && o.textos !== false && Math.round(k) === i) K.texto(s, X + dx, y + 54, 38, { align: al, color: 'claro' }); }); }
/** Plano esquemático: planta((w, h) => dibujo con líneas finas, zona). */
export const planta = (fn, u = 1, zona = PRUEBA) => { const [x, y, w, h] = zona; K.forma(R(x, y, w, h), 'oscuro'); for (let i = 1; i < w / 60; i++) K.linea(LIN([x + i * 60, y], [x + i * 60, y + h]), { w: 1, color: '#22262b' }); for (let i = 1; i < h / 60; i++) K.linea(LIN([x, y + i * 60], [x + w, y + i * 60]), { w: 1, color: '#22262b' }); K.recorta(R(x, y, w, h), () => K.en(x, y, { alfa: clamp(u * 2) }, () => fn(w, h))); };
/** Veredicto: CONFIRMADO, NO CUADRA, SIN PROBAR. */
export const veredicto = (s, x, y, u, col = 'verde') => { if (u <= 0) return; const z = elige(60, 64), w = K.mide(s, z, { titulo: true }) + 60; K.recorta(R(x, y - z, w * eo(clamp(u * 1.5)), z * 1.6), () => { K.forma(R(x, y - z, w, z * 1.6), col); K.texto(s, x + 30, y + z * .16, z, { titulo: true, color: 'tinta', libre: true }); }); };
