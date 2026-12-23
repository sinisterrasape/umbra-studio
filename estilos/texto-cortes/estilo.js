// Texto a golpes: cada palabra ocupa la pantalla lo que dura al decirse; fondo, letra y encuadre cambian en seco.
import { H, T, W, clamp, elige, eo, hash, lerp } from './base.js';
import { paso } from './gpu.js';
import { LIN, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#0c0c0e', tinta: '#0c0c0e', claro: '#f7f5ef', oscuro: '#0c0c0e', rojo: '#ff2a2a', naranja: '#ff6a00', amarillo: '#f5ff3c', verde: '#00d26a', azul: '#2b4bff', morado: '#8a2be2', rosa: '#ff5fa8', marron: '#4a2a1a', gris: '#8c8c92', piel: '#f0c39a', pelo: '#0c0c0e' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: .3, fuente: 'Anton, Impact, sans-serif', titulo: 'Anton, Impact, sans-serif', acabado: [paso.grano(.09, 15)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
const L = [['Anton', 1], ['"Playfair Display"', .82], ['"Archivo Black"', .72], ['"Bebas Neue"', 1.12], ['"Alfa Slab One"', .7], ['Shrikhand', .8], ['"Courier Prime"', .8], ['Anton', 1]], F = [['oscuro', 'claro'], ['claro', 'oscuro'], ['rojo', 'claro'], ['oscuro', 'amarillo'], ['azul', 'claro'], ['claro', 'rojo'], ['amarillo', 'oscuro'], ['oscuro', 'claro']];
/** Reparte una frase en palabras con su tiempo, según la voz: palabras(línea) → [{ s, a, b }]. */
export function palabras(i, frase = T[i].texto) { const w = frase.replace(/[«»"]/g, '').split(/\s+/).filter(Boolean), t0 = T[i].inicio, t1 = T[i].fin, v = T[i].palabras ?? [], tot = w.reduce((a, s) => a + s.length + 2, 0); let ac = 0; return w.map((s, j) => { const a = v.length === w.length ? v[j][0] : t0 + (t1 - t0) * ac / tot; ac += s.length + 2; return { s, a, b: t0 + (t1 - t0) * ac / tot }; }).map((p, j, q) => ({ ...p, b: q[j + 1]?.a ?? t1 })); }
export const fondo = (c1) => { const c = K.c; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = K.color(c1); c.fillRect(0, 0, W, H); c.restore(); };
/** Una palabra a pantalla completa. n elige letra, colores y encuadre; o: { letra, fondo, color, imagen: () => … } */
export function golpe(s, n, a, o = {}) { const t = K.t, f = Math.max(0, t - a), [fu, ef] = L[o.letra ?? n % L.length], [bg, fg] = [o.fondo ?? F[n % F.length][0], o.color ?? F[n % F.length][1]]; fondo(f < .05 && o.destello !== false ? fg : bg); o.imagen?.(f); const wm = elige(1640, 940), hm = elige(690, 860), w100 = K.mide(s, 100, { font: `${fu}, Impact, sans-serif`, peso: fu.includes('Playfair') || fu.includes('Courier') ? 700 : 400 }), z = Math.min(hm * ef, wm / w100 * 100), g = [0, 0, -5, 0, 3, -4, 0, 0][n % 8], e = lerp(1.16, 1, eo(clamp(f / .16))) + f * .035; K.en(W / 2 + (f < .1 ? (hash(n + Math.floor(t * 30)) - .5) * 34 : 0), elige(470, 740), { escala: e, giro: g }, () => K.texto(s, 0, z * .37, z, { font: `${fu}, Impact, sans-serif`, peso: fu.includes('Playfair') || fu.includes('Courier') ? 700 : 400, align: 'center', color: f < .05 && o.destello !== false ? bg : fg })); }
/** Toda una línea a golpes de palabra. Devuelve la palabra en curso. Junta las muy cortas con la siguiente. */
export function frase(i, o = {}) { let p = palabras(i, o.texto), q = []; for (const x of p) { const u = q.at(-1); if (u && (u.s.length < 4 || u.b - u.a < (o.min ?? .2))) { u.s += ' ' + x.s; u.b = x.b; } else q.push({ ...x }); } const j = Math.max(0, q.findLastIndex((x) => K.t >= x.a)); const x = q[j], s = (o.may === false ? x.s : x.s.toUpperCase()).replace(/[.,;:]$/, ''); golpe(s, j + (o.desde ?? i * 3), x.a, { ...o, ...(o.en?.[j] ?? {}) }); return { ...x, n: j }; }
/** Columna de la misma palabra que sube. */
export function repetida(s, u, o = {}) { fondo(o.fondo ?? 'oscuro'); const z = Math.min(elige(260, 230), elige(1700, 1000) / K.mide(s, 100, { titulo: true }) * 100), n = Math.ceil(H / z) + 2, d = (K.t * (o.v ?? 420)) % (z * 1.02), k = Math.floor(n / 2); for (let i = 0; i < n; i++) K.texto(s, W / 2, i * z * 1.02 - d + z * .4, z, { titulo: true, align: 'center', color: i === k ? o.color ?? 'rojo' : 'claro', alfa: i === k ? 1 : .22, libre: true }); }
/** Recuadro de encuadre y contador, como en una sala de montaje. */
export const mira = (col = 'claro') => { const m = elige(70, 60), l = 60; for (const [x, y, a, b] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) K.linea(LIN([x + a * l, y], [x, y], [x, y + b * l]), { w: 5, color: col }); };
