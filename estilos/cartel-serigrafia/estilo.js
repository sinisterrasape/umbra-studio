// Cartel de serigrafía: planos de color sin línea, sombras de una tinta más oscura y marco de cartel.
import { H, V, W, clamp, eio, elige, eo, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { E, PL, R, fijo, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f2e3c3', tinta: '#1f2f3a', claro: '#f7ecd2', oscuro: '#1f2f3a', rojo: '#d2492a', naranja: '#e88a34', amarillo: '#f3bd4e', verde: '#2f6b5e', azul: '#2f6f8a', morado: '#5c4a6a', rosa: '#eaa27c', marron: '#8a4a30', gris: '#8fa39c', piel: '#eab98c', pelo: '#1f2f3a', cielo: '#9cc3b8' },
  ancho: 0, borde: null, mano: 0, relleno: 'grano', trazo: 'plano', volumen: .55, fuente: '"Bebas Neue", Impact, sans-serif', titulo: '"Bebas Neue", Impact, sans-serif', escala: 1.8, acabado: [paso.papel(.11), paso.registro(1.4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Zona del cartel (dentro del marco). */
export const CARTEL = V ? { x: 60, y: 90, w: 960, h: 1260 } : { x: 70, y: 56, w: 1780, h: 846 };
/** Una tinta que se estampa: barre de arriba abajo con la rasqueta. estampa(u, () => …). */
export function estampa(u, fn) { if (u <= 0) return; const c = K.c, q = CARTEL; if (u >= 1) return fn(); const y = q.y + q.h * eio(u); c.save(); c.beginPath(); c.rect(-50, -50, W + 100, y + 50); c.clip(); fn(); c.restore(); K.pantalla(() => { K.forma(R(q.x - 30, y - 16, q.w + 60, 34, 4), 'marron', { volumen: false }); K.forma(R(q.x - 20, y + 16, q.w + 40, 14), 'tinta', { volumen: false }); }); }
/** Montaña facetada con cara al sol y cara en sombra. */
export function cumbre(x, y, w, h, col, som, o = {}) { const s = o.semilla ?? 1, iz = [], de = [], n = 6; for (let i = 0; i <= n; i++) { const f = i / n; iz.push([x - w / 2 * (1 - f) + (hash(i + s) - .5) * w * .07, y - h * f]); de.push([x + w / 2 * (1 - f) + (hash(i + s + 9) - .5) * w * .07, y - h * f]); } iz[n] = de[n] = [x + w * .03, y - h]; K.forma(PL([...iz, ...de.slice(0, -1).reverse()]), col, { volumen: false }); const m = Array.from({ length: n + 1 }, (_, i) => [x + w * .03 + (hash(i * 3 + s) - .4) * w * .17 * (1 - i / n), y - h * i / n]); K.forma(PL([...m, ...de.slice(0, -1).reverse()]), som, { volumen: false }); if (o.nieve) { const k = 1 - o.nieve, a = iz.filter((p) => p[1] < y - h * k), b = de.filter((p) => p[1] < y - h * k); K.forma(PL([...a, ...b.slice(0, -1).reverse(), [x + w * .08, y - h * (k + .08)], [x + w * .02, y - h * (k - .05)], [x - w * .05, y - h * (k + .1)]]), 'claro', { volumen: false }); } }
/** Fondo de cielo a franjas planas desde un sol. */
export function franjas(x, y, cols, paso1, u = 1) { const q = CARTEL; K.recorta(R(q.x, q.y, q.w, q.h), () => { K.forma(R(q.x, q.y, q.w, q.h), cols.at(-1), { volumen: false }); for (let i = cols.length - 2; i >= 0; i--) K.forma(E(x, y, (i + 1) * paso1 * eo(clamp(u * 1.5 - i * .1))), cols[i], { volumen: false }); }); }
/** Rótulo de cartel: titular enorme y línea pequeña debajo. */
export function rotulo(s, sub, u, o = {}) { const q = CARTEL, y = o.y ?? q.y + elige(190, 230), z = o.size ?? elige(190, 210), w = K.mide(s, z, { titulo: true, tracking: 4 }), e = Math.min(1, (q.w - 80) / w); K.en(o.x ?? q.x + q.w / 2, y, { escala: e, alfa: u }, () => K.texto(s, 0, (1 - eo(u)) * -40, z, { titulo: true, tracking: 4, align: 'center', color: o.color ?? 'claro' })); if (sub) K.texto(sub, o.x ?? q.x + q.w / 2, y + z * .36, z * .24, { tracking: 8, align: 'center', color: o.color ?? 'claro', alfa: seg(u, .5, 1) }); }
/** Marco de papel con filete: ponlo al final. */
export function marco() { fijo(K.g, 'marco', (c) => { const q = CARTEL; c.save(); c.beginPath(); c.rect(0, 0, W, H); c.rect(q.x, q.y, q.w, q.h); c.clip('evenodd'); c.fillStyle = PAL.papel; c.fillRect(0, 0, W, H); c.restore(); c.strokeStyle = PAL.tinta; c.lineWidth = 6; c.strokeRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6); }); }
