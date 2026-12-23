// Libro desplegable: escenarios de cartulina que se levantan al abrir el libro, con canto blanco y sombra real.
import { TAU, back, clamp, eio, elige, eo } from './base.js';
import { paso } from './gpu.js';
import { LIN, PL, R, oscuro, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#fbf0d8', tinta: '#5a3a28', claro: '#fffaf0', oscuro: '#5a3a28', rojo: '#e0503c', naranja: '#f0943c', amarillo: '#f8c848', verde: '#7ab850', azul: '#6cb8d8', morado: '#9878c0', rosa: '#f4a4b0', marron: '#a87448', gris: '#c0b4a4', piel: '#fbd0a8', pelo: '#6a4028' },
  ancho: 5, borde: 'tinta', mano: 0, relleno: 'plano', trazo: 'plano', volumen: .12, fuente: 'Fredoka, "Segoe UI", sans-serif', titulo: 'Lobster, Fredoka, cursive', peso: 700, figura: 'chibi',
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: ['#e8c898', '#c89a64'], sol: { de: [-5, 9, 8], color: '#fff0d4', fuerza: 2.6 }, relleno: ['#fff4e0', '#c89a6a', 1.5], reflejos: .08, brillo: .05, desenfoque: .3, radio: 14, ao: .6 });
/** Dobla: 0 = tumbado, 1 = de pie, con un poco de rebote. */
export const sube = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.cos(eo(u) * Math.PI * .5) + Math.sin(u * Math.PI * 2) * .06 * (1 - u));
/** Pieza de cartulina que se levanta del libro: recorte('id', x, z, ancho, alto, (w, h) => dibujo, { u, giro, y, vivo }). El borde blanco de cartón sale solo. */
export function recorte(id, x, z, w, h, fn, o = {}) { const k = sube(o.u ?? 1); if (k <= .01) return; const px = Math.round(clamp(w * 150, 260, 1400)); M.en(x, o.y ?? .12, z, { giro: o.giro, gx: -(1 - k) * 88 }, () => { M.lamina(`rb_${id}`, 0, 0, -.03, w, h, (a, b) => { const c = K.c, q = document.createElement('canvas'); q.width = a; q.height = b; K.dibujaEn(q.getContext('2d'), () => fn(a, b)); const s = Math.max(5, px * .012); for (let i = 0; i < 16; i++) c.drawImage(q, Math.cos(i * TAU / 16) * s, Math.sin(i * TAU / 16) * s); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, a, b); c.globalCompositeOperation = 'source-over'; }, { px, vivo: o.vivo, clave: o.clave ?? 1 }); M.lamina(`rc_${id}`, 0, 0, 0, w, h, fn, { px, vivo: o.vivo, clave: o.clave ?? 1, sombra: false }); }); }
/** Objeto del taller recortado. */
export const cosa = (n, x, z, h, o = {}) => recorte(o.id ?? `${n}${x}_${z}`, x, z, h * (o.ancho ?? 1.15), h, (w, a) => K.objeto(n, w / 2, a * .97, a * .88, o), o);
export const gente = (id, x, z, h, o = {}) => recorte(id, x, z, h * .85, h, (w, a) => K.persona(w / 2, a * .97, a * .88, { t: Math.floor(K.t * 8) / 8, ...o }), { vivo: true, u: o.u, y: o.y });
/** Libro abierto: libro(u, { w, d, izquierda: (w, h) => dibujo, derecha, pasa: 0–1 pasa la página, clave }). u abre la tapa. */
export function libro(u = 1, o = {}) { const w = o.w ?? 6.4, d = o.d ?? 6.4, a = eio(clamp(u)); M.caja(0, -.9, 0, 80, .5, 80, o.mesa ?? '#b8804c'); const hoja = (id, s, fn, g = 0) => M.en(0, .02 + s * .001, 0, { gz: g }, () => { M.caja(s * w / 2, -.24, 0, w, .28, d, 'papel'); M.caja(s * w / 2, -.36, 0, w + .3, .1, d + .3, 'rojo'); M.lamina(`pg_${id}`, s * w / 2, .055, 0, w * .985, d * .985, (x, y) => { K.forma(R(0, 0, x, y), 'verde', { borde: false, volumen: false }); fn?.(x, y); const c = K.c, q = c.createLinearGradient(s > 0 ? 0 : x, 0, s > 0 ? x * .12 : x * .88, 0); q.addColorStop(0, 'rgba(70,40,20,.4)'); q.addColorStop(1, 'rgba(70,40,20,0)'); c.fillStyle = q; c.fillRect(0, 0, x, y); }, { gx: -90, pie: false, px: 900, clave: o.clave ?? 1, sombra: false }); }); hoja('d', 1, o.derecha); hoja('i', -1, o.izquierda, -(1 - a) * 178); const p = o.pasa ?? 0; if (p > 0 && p < 1) M.en(0, .1, 0, { gz: eio(p) * 178 }, () => { for (let i = 0; i < 12; i++) { const q = i / 12, b = Math.sin(p * Math.PI) * Math.sin(q * Math.PI) * .7; M.caja((i + .5) * w / 12, b, 0, w / 12 + .02, .03, d * .98, 'claro'); } }); }
/** Cinta con título clavada en la escena (2D, encima). */
export const cinta = (s, x, y, size, u, o = {}) => { if (u <= 0) return; const w = Math.min(elige(1500, 960), K.mide(s, size, { titulo: true }) + size * 1.4), z = Math.min(size, (w - size * .8) / K.mide(s, 1, { titulo: true })), h = size * 1.6, c = o.color ?? 'rojo'; K.en(x, y - (1 - back(clamp(u))) * 260, { giro: Math.sin(K.t * 1.6) * .8 }, () => { for (const k of [-.36, .36]) K.linea(LIN([w * k, -h / 2], [w * k, -900]), { w: 4 }); for (const k of [-1, 1]) K.forma(PL([[k * w * .47, -h * .24], [k * (w * .5 + h * .5), -h * .24], [k * (w * .5 + h * .3), h * .2], [k * (w * .5 + h * .5), h * .66], [k * w * .47, h * .66]]), oscuro(K.color(c), .16)); K.forma(R(-w / 2, -h / 2, w, h, 16), c); K.linea(R(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 10), { w: 3, color: 'claro' }); K.texto(s, 0, z * .32, z, { titulo: true, align: 'center', color: 'claro' }); }); };
