// Noticia con rótulos: imagen a sangre oscurecida, pantalla partida, cifra gigante y frases sobre bloques de color.
import { H, V, W, back, clamp, elige, eo, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, R, taller } from './taller.js';
import { tomas } from './tomas.js';
export * from './base.js';
export * from './taller.js';
export * from './tomas.js';
export const K = taller({
  pal: { papel: '#141416', tinta: '#0e0e10', claro: '#ffffff', oscuro: '#141416', rojo: '#ff3b30', naranja: '#ff9500', amarillo: '#ffc91f', verde: '#34c472', azul: '#2f80ed', morado: '#8a5ad8', rosa: '#ff7a9a', marron: '#7a5a40', gris: '#a8a8ac', piel: '#e4b898', pelo: '#2a2420' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Inter, "Segoe UI", sans-serif', titulo: 'Inter, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 800,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const F = tomas(K);
/** Fondo a sangre: fondo(nombre | null, () => dibujo, u: paseo 0–1, { oscuro: 0–1, tono, px, py }). */
export function fondo(n, alt, u = 0, o = {}) { F.plano(n, alt, u, o); K.pantalla(() => { const c = K.c, a = o.oscuro ?? .45, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(10,10,12,${a})`); g.addColorStop(.45, `rgba(10,10,12,${a * .55})`); g.addColorStop(1, `rgba(10,10,12,${Math.min(.95, a * 1.8)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }); }
/** Pantalla partida (lado a lado en horizontal, arriba y abajo en vertical): parte([nombre, () => dibujo, tono], [nombre, () => dibujo, tono], u). Devuelve las dos zonas [[x, y, w, h], …]. */
export function parte(a, b, u = 1) { const k = eo(clamp(u)), Z = elige([[0, 0, W / 2, H], [W / 2, 0, W / 2, H]], [[0, 0, W, H / 2], [0, H / 2, W, H / 2]]); [a, b].forEach(([n, alt, tono], i) => { const [x, y, w, h] = Z[i], s = (1 - k) * (i ? 1 : -1); K.en(V ? 0 : s * w, V ? s * h : 0, {}, () => { F.toma(n, x, y, w, h, alt, { zoom: 1.08, tono: tono ?? 'tinta', velo: .5 }); }); }); const l = V ? LIN([W / 2 - W / 2 * k, H / 2], [W / 2 + W / 2 * k, H / 2]) : LIN([W / 2, H / 2 - H / 2 * k], [W / 2, H / 2 + H / 2 * k]); K.linea(l, { w: 8, color: 'amarillo' }); return Z; }
/** Frase por bloques: bloques([['frase normal'], ['resaltada', 'amarillo'], …], x, y, tamaño, u, { align }). Cada elemento es una línea. */
export function bloques(ls, x, y, size, u, o = {}) { ls.forEach(([s, col], i) => { const k = eo(seg(u, i / ls.length * .6, i / ls.length * .6 + .4)); if (k <= 0) return; const w = K.mide(s, size, { titulo: true }) + size * .5, X = o.align === 'center' ? x - w / 2 : x, Y = y + i * size * 1.34; K.recorta(R(X, Y - size, w * k, size * 1.28), () => { K.forma(R(X, Y - size, w, size * 1.28), col ?? 'tinta', { alfa: col ? 1 : .82 }); K.texto(s, X + size * .25, Y, size, { titulo: true, color: col && ['amarillo', 'claro', 'naranja'].includes(col) ? 'tinta' : 'claro', libre: true }); }); }); }
/** Cifra que cuenta: cifra(hasta, x, y, tamaño, u, { color, pre, post, dec, align }). */
export function cifra(n, x, y, size, u, o = {}) { if (u <= 0) return; const v = n * eo(clamp(u * 1.2)), s = (o.pre ?? '') + v.toFixed(o.dec ?? 0).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, n >= 10000 || !o.dec ? ' ' : '') + (o.post ?? ''); K.en(x, y, { escala: lerp(.8, 1, back(clamp(u * 2))), alfa: clamp(u * 4) }, () => K.texto(s, 0, 0, size, { titulo: true, color: o.color ?? 'amarillo', align: o.align, borde: 'tinta', wb: size * .1, tracking: -size * .03 })); }
/** Etiqueta de esquina: tema y fuente. */
export const etiqueta = (s, fuente, u = 1) => K.pantalla(() => { const x = elige(60, 50), y = elige(66, 160), z = 40, w = K.mide(s, z, { titulo: true }) + 34; K.forma(R(x - 300 * (1 - eo(clamp(u))), y, w, 60), 'amarillo'); K.texto(s, x + 17 - 300 * (1 - eo(clamp(u))), y + 44, z, { titulo: true, color: 'tinta', libre: true }); if (fuente) { const q = K.mide(fuente, 34) + 30; K.forma(R(x, y + 66, q, 50), 'tinta', { alfa: .85 * clamp(u) }); K.texto(fuente, x + 15, y + 102, 34, { color: 'claro', alfa: clamp(u) }); } });
/** Barra de comparación apilada. */
export const barra = (x, y, w, h, partes, u) => { let a = 0; const t = partes.reduce((s, p) => s + p[0], 0); partes.forEach(([v, col, s]) => { const q = w * v / t; K.forma(R(x + a * eo(clamp(u)), y, q * eo(clamp(u)), h), col); if (s && u > .7) K.texto(s, x + a + 16, y + h * .66, h * .46, { titulo: true, color: ['amarillo', 'claro'].includes(col) ? 'tinta' : 'claro', alfa: seg(u, .7, 1) }); a += q; }); };
