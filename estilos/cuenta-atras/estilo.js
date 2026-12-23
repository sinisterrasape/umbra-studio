// Cuenta atrás: sala de control con ventanas de cámara, barras de datos y T menos corriendo en naranja.
import { H, V, W, clamp, eio, elige, eo, lerp, seg, ss } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, R, taller } from './taller.js';
import { tomas } from './tomas.js';
export * from './base.js';
export * from './taller.js';
export * from './tomas.js';
export const K = taller({
  pal: { papel: '#090b0e', tinta: '#090b0e', claro: '#f0f3f5', oscuro: '#13171c', rojo: '#ff4438', naranja: '#ff6a1f', amarillo: '#ffc23c', verde: '#3cd08a', azul: '#4a9cff', morado: '#8c80e8', rosa: '#ff94a8', marron: '#8a6448', gris: '#7f8a94', piel: '#e0b090', pelo: '#2c2420' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"IBM Plex Sans", "Segoe UI", sans-serif', titulo: '"Big Shoulders Display", Impact, sans-serif', peso: 700, pesoTitulo: 700, acabado: [paso.grano(.03, 14)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const F = tomas(K);
export const sala = () => K.forma(R(-W, -H, W * 3, H * 3), 'papel');
/** Reparto de ventanas: ZONAS.grande, .a, .b, .datos, .reloj, .texto (cada una [x, y, w, h]). El borde inferior queda para subtítulos. */
export const ZONAS = elige({ grande: [30, 30, 1180, 560], a: [1230, 30, 660, 270], b: [1230, 320, 660, 270], datos: [30, 610, 760, 250], reloj: [810, 610, 1080, 250], texto: [30, 610, 760, 250] }, { grande: [30, 150, 1020, 520], a: [30, 690, 500, 290], b: [550, 690, 500, 290], datos: [30, 1000, 500, 260], reloj: [550, 1000, 500, 260], texto: [30, 1000, 500, 260] });
/** Mezcla dos zonas para que una ventana crezca: entre(ZONAS.a, ZONAS.grande, u). */
export const entre = (a, b, u) => a.map((v, i) => lerp(v, b[i], eio(clamp(u))));
/** Ventana de cámara: camara_(zona, 'CÁM 1', 'torre', nombre | null, () => dibujo, { u, vivo, zoom, seg }). */
export function ventana(z, id, s, n, alt, o = {}) { const u = eo(clamp(o.u ?? 1)); if (u <= 0) return; const [x, y, w, h] = z; K.recorta(R(x, y + h * (1 - u) / 2, w, h * u), () => { F.toma(n, x, y, w, h, alt, { zoom: 1.04, ...o }); const c = K.c; for (let i = 0; i < h; i += 5) { c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(x, y + i, w, 2); } const q = 34, a = K.mide(id, q) + 62, b = s ? K.mide(s, q, { peso: 400 }) + 24 : 0; K.forma(R(x + 14, y + 14, a + b, 50, 4), 'papel', { alfa: .85 }); K.forma(E(x + 36, y + 39, 8), o.vivo === false ? 'gris' : 'naranja', { alfa: o.vivo === false ? 1 : .55 + .45 * Math.sin(K.t * 5) }); K.texto(id, x + 54, y + 51, q, { color: 'naranja' }); if (s) K.texto(s, x + a + 4, y + 51, q, { color: 'claro', peso: 400 }); }); K.linea(R(x, y, w, h), { w: 2.5, color: o.alerta ? 'naranja' : '#2a3138' }); }
/** Reloj: reloj(segundos que faltan (negativo = ya pasó), { zona, titulo, total }). */
export function reloj(s, o = {}) { const [x, y, w, h] = o.zona ?? ZONAS.reloj, n = Math.abs(s), mm = Math.floor(n / 60), ss = Math.floor(n % 60), d = Math.floor(n * 10 % 10), txt = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`; K.forma(R(x, y, w, h), 'oscuro'); K.texto(o.titulo ?? 'TIEMPO', x + 26, y + 50, 34, { color: 'gris' }); const z = Math.min(h * .68, w / 3.7), pre = s > 0 ? 'T−' : 'T+'; K.texto(pre, x + 24, y + h * .9, z, { titulo: true, color: 'naranja' }); const a = K.mide(pre, z, { titulo: true }); K.texto(txt, x + 34 + a, y + h * .9, z, { titulo: true, color: s <= 10 && s > 0 && K.t * 2 % 1 < .5 ? 'naranja' : 'claro' }); K.texto('.' + d, x + 40 + a + K.mide(txt, z, { titulo: true }), y + h * .9, z * .45, { titulo: true, color: 'gris' }); if (o.total) { K.forma(R(x, y + h - 9, w, 9), '#232a31'); K.forma(R(x, y + h - 9, w * clamp(1 - s / o.total), 9), 'naranja'); } }
/** Barras de datos: datos('Empuje', [['Cohete A', 880, '880 t'], …], u, { zona, resalta: índice }). */
export function datos(tit, fs, u, o = {}) { const [x, y, w, h] = o.zona ?? ZONAS.datos, m = Math.max(...fs.map((f) => f[1])), a = (h - 70) / fs.length; K.forma(R(x, y, w, h), 'oscuro'); K.texto(tit, x + 26, y + 50, 34, { color: 'gris' }); fs.forEach(([s, v, t], i) => { const yy = y + 66 + i * a, k = eo(seg(u, i * .2, i * .2 + .6)), on = i === (o.resalta ?? 0), z = Math.min(44, a * .5), lw = elige(210, 0), bw = (w - 52 - lw - K.mide(t, z) - 20) * v / m; if (!V) K.texto(s, x + 26, yy + a * .5 + z * .1, z, { color: on ? 'claro' : 'gris', max: 200 }); else K.texto(s, x + 26, yy + z * .62, z * .76, { color: on ? 'claro' : 'gris' }); const by = V ? yy + z * .78 : yy + a * .14; K.forma(R(x + 26 + lw, by, Math.max(4, bw * k), V ? a * .36 : a * .56), on ? 'naranja' : '#5a646e'); K.texto(t, x + 40 + lw + bw * k, by + (V ? a * .18 : a * .28) + z * .34, z, { color: on ? 'claro' : 'gris', alfa: k }); }); }
/** Lista de comprobación: lista([['Combustible', true], …], u, { zona }). */
export function lista(fs, u, o = {}) { const [x, y, w, h] = o.zona ?? ZONAS.datos, a = (h - 20) / fs.length; K.forma(R(x, y, w, h), 'oscuro'); fs.forEach(([s, ok], i) => { const k = seg(u, i / fs.length, (i + .6) / fs.length), yy = y + 10 + i * a, z = Math.min(46, a * .6); K.texto(s, x + 26, yy + a * .5 + z * .34, z, { color: 'claro', peso: 400 }); if (k > 0) K.texto(ok ? 'LISTO' : 'ESPERA', x + w - 26, yy + a * .5 + z * .34, z, { align: 'right', color: ok ? 'verde' : 'amarillo', alfa: k }); K.linea(LIN([x + 26, yy + a], [x + w - 26, yy + a]), { w: 1.5, color: '#2a3138' }); }); }
export const titular = (s, x, y, size, u, o = {}) => K.texto(s, x, y, size, { titulo: true, color: 'claro', u, borde: 'papel', wb: size * .1, ...o });
