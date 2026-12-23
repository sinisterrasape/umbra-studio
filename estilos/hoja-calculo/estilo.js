// Hoja de cálculo: todo son celdas. Se escriben, se colorean, se suman y acaban dibujando.
import { H, W, clamp, elige, eo, hash, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, R, mezcla, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#ffffff', tinta: '#1f2328', claro: '#ffffff', oscuro: '#1f2328', rojo: '#e5484d', naranja: '#f5a04a', amarillo: '#ffe08a', verde: '#2f9e64', azul: '#3b6fd8', morado: '#8a63d2', rosa: '#f7b6c2', marron: '#a5744a', gris: '#d5d9de', piel: '#f4c9a4', pelo: '#4a2f22' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Inter, "Segoe UI", sans-serif', titulo: 'Inter, "Segoe UI", sans-serif', peso: 400, pesoTitulo: 700,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Medidas de la hoja (en celdas): columnas × filas visibles. */
export const HOJA = { x: 62, y: elige(150, 190), cw: elige(116, 112), ch: 54, cols: elige(16, 9), filas: elige(16, 31) };
export const NOMBRE = (c) => (c > 25 ? String.fromCharCode(64 + Math.floor(c / 26)) : '') + String.fromCharCode(65 + (c % 26));
/** Esquina de una celda (columna, fila) desde 0. */
export const celda = (c, f) => [HOJA.x + c * HOJA.cw, HOJA.y + f * HOJA.ch];
/** Hoja vacía con barra de fórmulas: hoja('=SUMA(B2:B9)', 'B10', { nombre }). u anima lo escrito en la barra. */
export function hoja(form = '', ref = 'A1', o = {}) { const { x, y, cw, ch } = HOJA; K.forma(R(-W, -H, W * 3, H * 3), 'papel'); const nc = Math.ceil((W - x) / cw), nf = Math.ceil((H - y) / ch); for (let i = 0; i <= nc; i++) K.linea(LIN([x + i * cw, y], [x + i * cw, H]), { w: 1.5, color: '#e3e6ea' }); for (let j = 0; j <= nf; j++) K.linea(LIN([x, y + j * ch], [W, y + j * ch]), { w: 1.5, color: '#e3e6ea' }); o.tras?.(); K.forma(R(0, 0, W, y - 46), '#f3f5f7'); K.forma(R(0, 0, W, elige(46, 80)), 'verde'); K.texto(o.nombre ?? 'Hoja sin título', 28, elige(33, 60), elige(26, 34), { color: 'claro', peso: 700 }); const by = elige(56, 90), z = elige(30, 32); K.forma(R(18, by, 130, 40, 6), 'claro'); K.texto(ref, 83, by + 30, z, { align: 'center', libre: true }); K.forma(R(160, by, W - 180, 40, 6), 'claro'); const s = form.slice(0, Math.floor(form.length * clamp(o.u ?? 1))); K.texto('fx', 176, by + 29, z * .9, { color: '#9aa1a9', italica: true, libre: true }); K.texto(s, 222, by + 30, z, { libre: true }); K.forma(R(0, y - 46, W, 46), '#eceff2'); K.forma(R(0, y - 46, x, H), '#eceff2'); const m = /^([A-Z]+)(\d+)/.exec(ref), rc = m ? [...m[1]].reduce((a, q) => a * 26 + q.charCodeAt(0) - 64, 0) - 1 : -1, rf = m ? m[2] - 1 : -1; for (let i = 0; i < nc; i++) { if (i === rc) K.forma(R(x + i * cw, y - 46, cw, 46), '#cfe3d8'); K.texto(NOMBRE(i), x + (i + .5) * cw, y - 14, 26, { align: 'center', color: '#69717a', libre: true }); } for (let j = 0; j < nf; j++) { if (j === rf) K.forma(R(0, y + j * ch, x, ch), '#cfe3d8'); K.texto(String(j + 1), x / 2, y + j * ch + 36, 24, { align: 'center', color: '#69717a', libre: true }); } }
/** Pinta una celda: pinta(c, f, color, u) — crece desde el centro. */
export const pinta = (c, f, col, u = 1, w = 1, h = 1) => { if (u <= 0) return; const [x, y] = celda(c, f), k = eo(clamp(u)), a = HOJA.cw * w - 1.5, b = HOJA.ch * h - 1.5; K.forma(R(x + .8 + a * (1 - k) / 2, y + .8 + b * (1 - k) / 2, a * k, b * k), col); };
/** Escribe en una celda: valor('Alquiler', 1, 2, u, { negrita, align, color, ancho: celdas, size }). */
export const valor = (s, c, f, u = 1, o = {}) => { if (u <= 0) return; const [x, y] = celda(c, f), w = HOJA.cw * (o.ancho ?? 1), z = o.size ?? 30, al = o.align ?? (/^[-+]?[\d., ]+\s?[€$%]?$/.test(s) ? 'right' : 'left'); K.texto(String(s).slice(0, Math.ceil(String(s).length * clamp(u))), al === 'right' ? x + w - 12 : al === 'center' ? x + w / 2 : x + 12, y + HOJA.ch * (o.alto ?? 1) / 2 + z * .36, z, { align: al, peso: o.negrita ? 700 : 400, color: o.color ?? 'tinta', libre: u < 1 }); };
/** Marco de selección con su esquina. */
export const seleccion = (c, f, w = 1, h = 1, u = 1, col = 'verde') => { const [x, y] = celda(c, f); if (u <= 0) return; const a = HOJA.cw * lerp(1, w, eo(u)), b = HOJA.ch * lerp(1, h, eo(u)); K.forma(R(x, y, a, b), col, { alfa: .09 }); K.linea(R(x, y, a, b), { w: 5, color: col }); K.forma(R(x + a - 8, y + b - 8, 15, 15), col); };
/** Dibujo hecho con celdas pequeñas: mosaico(['..rr..', …], columna, fila, { r: 'rojo' }, u, tamaño px). Con u las celdas se van pintando. */
export function mosaico(filas, c, f, cols, u = 1, tam = null) { const [x, y] = celda(c, f), n = filas.length * filas[0].length; let i = 0; filas.forEach((l, j) => [...l].forEach((k, q) => { i++; if (!cols[k]) return; const s = eo(seg(u, hash(i) * .5 + i / n * .4, hash(i) * .5 + i / n * .4 + .1)); if (s <= 0) return; const a = tam ?? HOJA.cw, b = tam ?? HOJA.ch; K.forma(R(x + q * a + a * (1 - s) / 2, y + j * b + b * (1 - s) / 2, a * s - 1.5, b * s - 1.5), cols[k]); })); }
/** Gráfico de columnas hecho de celdas: columnas([3, 5, 8], c0, filaBase, u, color). Cada valor = celdas de alto. */
export const columnas = (vs, c, f, u, col = 'verde') => vs.forEach((v, i) => { for (let j = 0; j < v; j++) pinta(c + i, f - j, typeof col === 'function' ? col(i, j, v) : mezcla(K.color(col), '#ffffff', .35 - j / v * .35), seg(u, (i + j * .5) / (vs.length + 5), (i + j * .5) / (vs.length + 5) + .25)); });
/** Hoja a la vista con una etiqueta grande encima, para titulares. */
export const titular = (s, c, f, w, h, u, o = {}) => { if (u <= 0) return; pinta(c, f, o.fondo ?? 'verde', u, w, h); const [x, y] = celda(c, f), a = HOJA.cw * w, b = HOJA.ch * h, z = Math.min(b * .62, a * .9 / K.mide(s, 1, { titulo: true })); K.texto(s, x + a / 2, y + b / 2 + z * .35, z, { titulo: true, align: 'center', color: o.color ?? 'claro', alfa: seg(u, .5, 1), tracking: -z * .03 }); };
