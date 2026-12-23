// Siluetas y ritmo: figura negra, fondo de color puro que salta a cada golpe, un detalle blanco.
import { H, TAU, W, back, clamp, elige, eo, hash, lerp } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, R, SU, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#ff2e88', tinta: '#0b0b0d', claro: '#ffffff', oscuro: '#0b0b0d', rojo: '#ff3b30', naranja: '#ff8a00', amarillo: '#ffe100', verde: '#19d36b', azul: '#14a8ff', morado: '#8b3dff', rosa: '#ff2e88', marron: '#0b0b0d', gris: '#ffffff', piel: '#0b0b0d', pelo: '#0b0b0d' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Archivo Black", Impact, sans-serif', titulo: '"Archivo Black", Impact, sans-serif', figura: 'silueta',
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const GOLPE = .5;
export const COLORES = ['rosa', 'amarillo', 'verde', 'azul', 'naranja', 'morado'];   // 120 golpes por minuto
/** Número de golpe y avance dentro de él. */
export const golpe = (t = K.t, d = GOLPE) => ({ n: Math.floor(t / d), f: t / d % 1, p: Math.pow(1 - t / d % 1, 3) });
/** Fondo de color que cambia cada n golpes, con onda de choque. */
export function pista(cada = 4, o = {}) { const g = golpe(), i = Math.floor(g.n / cada), c = K.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = K.color(o.color ?? COLORES[(i + (o.desde ?? 0)) % 6]); c.fillRect(0, 0, W, H); const f = (K.t % (GOLPE * cada)) / .45; if (f < 1 && !o.color) { c.fillStyle = K.color(COLORES[(i + (o.desde ?? 0) + 5) % 6]); c.beginPath(); c.rect(0, 0, W, H); c.arc(o.x ?? W / 2, o.y ?? H / 2, eo(f) * Math.hypot(W, H) * .8, 0, TAU, true); c.fill(); } c.restore(); }
const PASOS = [{ d: [150, 40], i: [-60, -90], pd: [24, -30], pi: [-20, 0], inc: 8, cab: -10 }, { d: [70, 100], i: [-120, -40], pd: [6, 0], pi: [-38, -30], inc: -10, cab: 12 }, { d: [110, -60], i: [-150, -20], pd: [40, -62], pi: [-6, 0], inc: -6, cab: -6 }, { d: [30, 110], i: [-30, -110], pd: [28, -20], pi: [-28, 20], inc: 4, cab: 10 }, { d: [165, 5], i: [-165, -5], pd: [14, -10], pi: [-30, -50], inc: 12, cab: 0 }, { d: [95, 60], i: [95, 40], pd: [34, -44], pi: [-24, -6], inc: 16, cab: 8 }];
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map((q) => [q, Array.isArray(a[q]) ? a[q].map((v, i) => lerp(v, b[q][i], k)) : lerp(a[q], b[q], k)]));
/** Silueta que baila al golpe: bailarin(x, y, alto, { fase, pelo, vestido, color, detalle: 'claro' }). */
export function bailarin(x, y, h, o = {}) { const g = golpe(K.t + .06), i = g.n + (o.fase ?? 0), k = back(clamp(g.f * 2.6)), p = mix(PASOS[(i * 5) % 6], PASOS[((i + 1) * 5) % 6], k); K.persona(x, y - Math.sin(g.f * Math.PI) * h * .045, h, { color: o.color ?? 'tinta', pose: p, vestido: o.vestido, pelo: o.pelo, espejo: Math.floor(i / 4) % 2 === 1, melena: o.melena, cabezaExtra: o.detalle === false ? undefined : (r, y0) => { K.linea(E(0, y0, r * 1.12, r * 1.1, Math.PI * 1.06, TAU - .2), { w: r * .2 * K.k, color: 'claro' }); K.forma(R(-r * .22, y0 - r * .3, r * .5, r * .8, r * .2), 'claro'); } }); }
/** Atardecer en silueta: cielo en llamas, medio sol y agua con reflejos. y = horizonte. */
export function atardecer(y = elige(640, 960), o = {}) { const c = K.c, t = K.t, m = o.x ?? W * .58; const d = c.createLinearGradient(0, 0, 0, y); [[0, '#6a2a8a'], [.3, '#e0407a'], [.65, '#ff7a4a'], [1, '#ffd060']].forEach(([p, q]) => d.addColorStop(p, q)); c.fillStyle = d; c.fillRect(-W, -H, W * 3, y + H); for (let i = 0; i < 16; i++) K.forma(E(((hash(i) * W * 1.4 + t * (6 + i)) % (W * 1.4)) - W * .2, y * (.1 + hash(i + 5) * .72), 170 + hash(i + 3) * 260, 7 + hash(i) * 13), i % 2 ? '#ff9a5c' : '#a8327e', { alfa: .5 }); K.recorta(R(-W, -H, W * 3, y + H), () => { K.forma(E(m, y, elige(280, 260) + golpe().p * 14), '#fff2b8'); }); const a = c.createLinearGradient(0, y, 0, H); a.addColorStop(0, '#ffb850'); a.addColorStop(.35, '#e4507a'); a.addColorStop(1, '#4a1a6a'); c.fillStyle = a; c.fillRect(-W, y, W * 3, H * 2); for (let i = 0; i < 40; i++) { const q = i / 40, yy = y + 8 + q * q * (H - y), w = (90 + q * 420) * (.5 + hash(i) * .7); K.forma(E(m + Math.sin(t * 1.6 + i) * 22 + (hash(i + 7) - .5) * 160, yy, w, 3 + q * 7), '#ffe9a0', { alfa: .55 * (1 - q * .7) }); } }
/** Ave en silueta que aletea al golpe: ave(x, y, alto, { fase, color }). */
export function ave(x, y, h, o = {}) { const col = o.color ?? 'tinta', f = Math.sin(K.t * TAU + (o.fase ?? 0)), a = -.25 + f * .85; K.en(x, y, { escala: h / 100, espejo: o.espejo, giro: -6 }, () => { K.linea(SU([[24, 2], [48, -14], [66, -10], [84, -22], [96, -20]]), { w: 5 * K.k, color: col }); K.forma(PL([[94, -26], [108, -19], [116, -8], [104, -14], [93, -16]]), col); K.forma(SU([[-40, 8], [-8, -8], [30, -4], [34, 6], [4, 14]], true, 5), col); K.linea(LIN([-34, 8], [-108, 20]), { w: 3 * K.k, color: col }); for (const s of [1, .72]) K.forma(SU([[-14, 0], [-34 * s, -46 * a * s - 10], [-58 * s, -92 * a * s - 6], [-30 * s, -78 * a * s], [16, -30 * a * s], [22, 2]], true, 5), col); }); }
/** Palabra gigante que late. */
export const palabra = (s, x, y, size, o = {}) => { const g = golpe(); K.en(x, y, { escala: 1 + g.p * .07, giro: o.giro ?? 0 }, () => K.texto(s, 0, 0, size, { titulo: true, align: 'center', color: o.color ?? 'claro', max: o.max, alto: size * .96 })); };
/** Barras de volumen. */
export const barras = (y, n, alto, col = 'tinta') => { const w = W / n; for (let i = 0; i < n; i++) { const g = golpe(K.t + hash(i) * .2), h = alto * (.18 + .82 * Math.abs(Math.sin(K.t * (3 + hash(i + 2) * 5) + i)) * (.5 + .5 * g.p)); K.forma(R(i * w + w * .14, y - h, w * .72, h), col); } };
/** Discos concéntricos que laten. */
export const altavoz = (x, y, r, col = 'claro') => { const g = golpe(); for (const [f, c] of [[1, 'tinta'], [.84, col], [.78, 'tinta'], [.42 + g.p * .1, col], [.18, 'tinta']]) K.forma(E(x, y, r * f), c); };
