// Escáner láser: el terreno es una nube de puntos; se colorea por altura, se quitan capas y aparece lo escondido.
import { H, TAU, W, clamp, elige, hash, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, alfa, taller } from './taller.js';
import { puntos } from './puntos.js';
export * from './base.js';
export * from './taller.js';
export * from './puntos.js';
export const K = taller({
  pal: { papel: '#04080a', tinta: '#04080a', claro: '#e6f4ee', oscuro: '#0a1214', rojo: '#ff6a4a', naranja: '#ffa03c', amarillo: '#ffd86a', verde: '#6ae0a0', azul: '#5ac0e8', morado: '#9a90e8', rosa: '#ff9ab0', marron: '#a88460', gris: '#7a9490', piel: '#d8c0a8', pelo: '#203030' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"B612 Mono", Consolas, monospace', titulo: '"Big Shoulders Display", Impact, sans-serif', pesoTitulo: 700, acabado: [paso.brillo(.6, 10, .4), paso.vineta(.4, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const P = puntos(K);
export const fondo = () => K.pantalla(() => { const c = K.c, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a1618'); g.addColorStop(.5, '#04080a'); g.addColorStop(1, '#020405'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
const RAMPAS = { frio: [[40, 110, 120], [80, 210, 170], [210, 255, 230]], altura: [[50, 90, 190], [40, 170, 160], [240, 210, 100], [230, 90, 60]], tierra: [[120, 78, 50], [235, 160, 84], [255, 235, 180]], gris: [[50, 62, 62], [140, 160, 155], [235, 245, 240]] };
/** Color por altura: porAltura(y0, y1, 'altura' | 'frio' | 'tierra' | 'gris', { barrido: z actual del haz, alfa }). */
export const porAltura = (y0, y1, r = 'frio', o = {}) => { const l = RAMPAS[r]; return (x, y, z, i) => { const k = clamp((y - y0) / (y1 - y0)) * (l.length - 1), n = Math.min(l.length - 2, Math.floor(k)), f = k - n; let a = (o.alfa ?? .75) * (.55 + hash(i * .3) * .45), q = [0, 1, 2].map((j) => lerp(l[n][j], l[n + 1][j], f)); if (o.barrido !== undefined) { const d = o.barrido - z; if (d < 0) return [0, 0, 0, 0]; if (d < .5) { q = [230, 255, 240]; a = 1; } } return [...q, a]; }; };
/** Bosque: lista de árboles repartidos por el terreno. Devuelve una sola nube. */
export const bosque = (id, n, t, alt, o = {}) => P.libre(id, n * 130, (i) => { const k = Math.floor(i / 130), x = (hash(k * 1.31) - .5) * t, z = (hash(k * 2.17 + 5) - .5) * t; if (o.evita?.(x, z)) return null; const h = 1.1 + hash(k + 7) * 1.4, a = hash(i * 1.9) * TAU, e = Math.acos(2 * hash(i * 2.7) - 1), r = h * .42 * (.6 + hash(i * 3.1) * .5); return [x + Math.sin(e) * Math.cos(a) * r, alt(x, z) + h * .7 + Math.cos(e) * r, z + Math.sin(e) * Math.sin(a) * r]; });
/** Rótulo técnico con línea a un punto del terreno. */
export const marca = (p, s, det, u, o = {}) => { if (u <= 0) return; const [x, y] = P.punto(p), X = x + (o.dx ?? 150), Y = y + (o.dy ?? -190), i = (o.dx ?? 150) < 0; K.linea(LIN([x, y], [X, Y], [X + (i ? -30 : 30), Y]), { w: 2.5, color: 'naranja', u: seg(u, 0, .5) }); K.linea(E(x, y, 16 + Math.sin(K.t * 5) * 3), { w: 3, color: 'naranja' }); K.texto(s, X + (i ? -42 : 42), Y + 14, o.size ?? elige(76, 76), { titulo: true, color: 'claro', align: i ? 'right' : 'left', alfa: seg(u, .4, 1) }); if (det) K.texto(det, X + (i ? -42 : 42), Y + 62, elige(38, 38), { color: 'gris', align: i ? 'right' : 'left', alfa: seg(u, .5, 1) }); };
/** Cabecera con lugar y datos, y dato grande. */
export const cabecera = (s, det, u) => { const m = elige(80, 60), y = elige(110, 190); K.texto(s, m, y, elige(64, 70), { titulo: true, color: 'claro', u }); K.texto(det, m, y + 54, elige(36, 36), { color: 'gris', u: seg(u, .4, 1) }); };
export const dato = (v, s, x, y, u, o = {}) => { K.texto(v, x, y, o.size ?? elige(210, 220), { titulo: true, color: o.color ?? 'naranja', alfa: clamp(u * 2), align: o.align }); K.texto(s, x, y + 64, elige(42, 44), { color: 'claro', alfa: seg(u, .4, 1), align: o.align }); };
