// Mapa explicado: relieve sombrío con costas reales, rutas de luz dorada, distancias y letra ancha.
import { clamp, elige, eo, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, SU, enRuta, taller } from './taller.js';
import { km, ruta, traza } from './mundo.js';
import { relieve } from './relieve.js';
export * from './base.js';
export * from './taller.js';
export * from './mundo.js';
export * from './relieve.js';
export const K = taller({
  pal: { papel: '#06161e', tinta: '#06120f', claro: '#f8f2e4', oscuro: '#0a1c22', rojo: '#ff5a3c', naranja: '#ffa040', amarillo: '#ffd890', verde: '#7aa870', azul: '#4a9ab8', morado: '#9a84b8', rosa: '#f0a890', marron: '#a88858', gris: '#a8b0a4', piel: '#e0b898', pelo: '#2a2420' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"IBM Plex Sans", "Segoe UI", sans-serif', titulo: '"Big Shoulders Display", Impact, sans-serif', pesoTitulo: 700, acabado: [paso.brillo(.78, 18, .55), paso.grano(.035, 12), paso.vineta(.45, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Mapa a pantalla completa. */
export const mapa = (v, o) => relieve(K, v, o);
/** Resalta un país: borde de luz y velo. */
export const resalta = (n, v, u, col = 'amarillo') => { if (u <= 0) return; const q = traza(n, v); K.forma(q, col, { alfa: .22 * clamp(u) }); K.linea(q, { w: 5, color: col, alfa: clamp(u) }); };
/** Ruta de luz por puntos [lon, lat]: luz([[lon, lat]…], v, u, { color, w, barcos: 0–8, recta: true }). */
export function luz(ps, v, u, o = {}) { if (u <= 0) return; const tr = o.recta ? LIN(...ps.map((p) => v.punto(p).slice(0, 2))) : SU(ps.map((p) => v.punto(p).slice(0, 2)), false, 10), col = o.color ?? 'naranja', w = o.w ?? 9; K.linea(tr, { w: w * 3.6, color: col, alfa: .16, u }); K.linea(tr, { w: w * 1.9, color: col, alfa: .4, u }); K.linea(tr, { w, color: '#fff0c8', u }); for (let i = 0; i < (o.barcos ?? 5); i++) { const q = (K.t * (o.vel ?? .08) + i / (o.barcos ?? 5)) % 1; if (q > u) continue; const [x, y, g] = enRuta(tr, q); K.en(x, y, { giro: g * 57.3 }, () => K.forma(PL([[-20, -7], [14, -7], [26, 0], [14, 7], [-20, 7]]), '#ffffff')); } }
/** Arco aéreo entre dos lugares. */
export const vuelo = (a, b, v, u, o = {}) => { const r = ruta(a, b, v, o.alto ?? .22); K.linea(r, { w: 16, color: o.color ?? 'naranja', alfa: .25, u }); K.linea(r, { w: 5, color: '#fff0c8', u }); };
/** Lugar con punto y nombre: lugar([lon, lat], 'Panamá', v, u, { dx, dy, size, tipo: 'ciudad' | 'mar' | 'pais' }). */
export const lugar = (ll, s, v, u, o = {}) => { if (u <= 0) return; const [x, y] = v.punto(ll), ti = o.tipo ?? 'ciudad', z = o.size ?? (ti === 'ciudad' ? elige(46, 46) : elige(64, 60)); if (ti === 'ciudad') { K.forma(E(x, y, 10), 'claro', { alfa: u }); K.linea(E(x, y, 20 + Math.sin(K.t * 3) * 3), { w: 3, color: 'claro', alfa: u * .8 }); } K.texto(s, x + (o.dx ?? (ti === 'ciudad' ? 34 : 0)), y + (o.dy ?? z * .34), z, { titulo: ti !== 'mar', color: ti === 'mar' ? 'azul' : 'claro', align: o.align ?? (ti === 'ciudad' ? 'left' : 'center'), tracking: ti === 'ciudad' ? 1 : z * .16, alfa: u, borde: '#06120f', wb: z * .16 }); };
/** Distancia real con línea fina: distancia([lon, lat], [lon, lat], v, u, { texto }). */
export const distancia = (a, b, v, u, o = {}) => { if (u <= 0) return; const A = v.punto(a), B = v.punto(b), n = km(a, b), s = o.texto ?? `${Math.round(n >= 1000 ? n / 10 : n) * (n >= 1000 ? 10 : 1)}`.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' km', z = o.size ?? elige(76, 76); K.linea(LIN(A.slice(0, 2), B.slice(0, 2)), { w: 3.5, color: 'claro', guion: [16, 12], u: eo(clamp(u)) }); K.texto(s, (A[0] + B[0]) / 2 + (o.dx ?? 30), (A[1] + B[1]) / 2 + (o.dy ?? 0), z, { titulo: true, color: 'claro', alfa: seg(u, .4, 1), align: o.align, borde: '#06120f', wb: z * .16 }); };
/** Cifra grande con frase. */
export const cifra = (v, s, x, y, u, o = {}) => { const z = o.size ?? elige(230, 230); K.texto(v, x, y, z, { titulo: true, color: o.color ?? 'amarillo', alfa: clamp(u * 2), align: o.align, borde: '#06120f', wb: z * .08 }); K.texto(s, x, y + z * .32, elige(50, 52), { color: 'claro', alfa: seg(u, .4, 1), align: o.align, max: o.max ?? 900, peso: 700, borde: '#06120f', wb: 10 }); };
