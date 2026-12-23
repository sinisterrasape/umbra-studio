// Neón: tubos de vidrio con halo sobre pared de ladrillo; se encienden con parpadeo y se reflejan en el suelo.
import { H, W, hash } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, R, SU, alfa, claro, mezcla, mueve, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#0b0c12', tinta: '#06070b', claro: '#fff4ea', oscuro: '#14151d', rojo: '#ff3a4e', naranja: '#ff8a3a', amarillo: '#ffd84a', verde: '#4affa0', azul: '#38d8ff', morado: '#a86aff', rosa: '#ff5ad0', marron: '#c87a4a', gris: '#8a8ea0', piel: '#ffb08a', pelo: '#ff8a3a' },
  ancho: 8, borde: 'claro', mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Tilt Neon", "Segoe UI", sans-serif', titulo: '"Tilt Neon", "Segoe UI", sans-serif', acabado: [paso.brillo(.5, 26, .65), paso.grano(.05, 12), paso.vineta(.5, .34)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Encendido con parpadeo: 0–1 según el tiempo desde que se enciende. */
export const enciende = (t0, sem = 0) => { const d = K.t - t0; if (d < 0) return 0; if (d > .9) return hash(Math.floor(K.t * 14) + sem * 77) > .985 ? .55 : 1; return hash(Math.floor(d * 22) + sem * 13) < d * 1.2 ? 1 : .08; };
/** Pared de ladrillo con farola y suelo mojado en y. */
export function muro(y = H * .86, o = {}) { const c = K.c; K.forma(R(-W, -H, W * 3, H * 3), o.color ?? '#191318', { borde: false }); const lw = 118, lh = 46; for (let j = 0; j < y / lh; j++) for (let i = -1; i < W / lw + 1; i++) { const q = hash(i * 7 + j * 13); K.forma(R(i * lw + (j % 2) * lw / 2, j * lh, lw - 6, lh - 6, 3), mezcla('#221a20', '#33252b', q), { borde: false }); } for (const [x, yy, r, col] of o.luces ?? [[W * .5, y * .5, W * .6, '#ff5a7a']]) { const g = c.createRadialGradient(x, yy, 0, x, yy, r); g.addColorStop(0, alfa(K.color(col), .26)); g.addColorStop(1, alfa(K.color(col), 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); } K.forma(R(-W, y, W * 3, H), '#08090d', { borde: false }); }
/** Tubo de neón por un trazado: tubo(trazado, 'azul', brillo 0–1, { w }). Apagado se ve el vidrio gris. */
export function tubo(tr, col = 'azul', br = 1, o = {}) { const w = o.w ?? 11, c = K.c; K.en(5, 9, {}, () => K.linea(tr, { w: w * 1.1, color: '#000000', alfa: .5 })); K.linea(tr, { w, color: '#4a4c58' }); if (br <= .02) return; c.save(); c.globalAlpha *= br; c.globalCompositeOperation = 'lighter'; for (const [k, a] of [[7, .07], [4, .13], [2.2, .3]]) K.linea(tr, { w: w * k, color: col, alfa: a }); c.restore(); K.linea(tr, { w: w * 1.05, color: col, alfa: br }); K.linea(tr, { w: w * .45, color: claro(K.color(col), .75), alfa: br }); }
/** Palabra en neón: letrero(texto, x, y, tamaño, color, brillo, { align, trazo: true = solo contorno }). */
export function letrero(s, x, y, size, col, br = 1, o = {}) { const c = K.c, op = { titulo: true, align: o.align ?? 'center', max: o.max }; K.texto(s, x + 5, y + 9, size, { ...op, color: '#000000', alfa: .5, libre: true }); K.texto(s, x, y, size, { ...op, color: '#4a4c58' }); if (br <= .02) return; c.save(); c.globalAlpha *= br; c.shadowColor = K.color(col); for (const b of [size * .5, size * .2]) { c.shadowBlur = b; K.texto(s, x, y, size, { ...op, color: col, libre: true }); } c.shadowBlur = 0; K.texto(s, x, y, size, { ...op, color: claro(K.color(col), .62), libre: true }); c.restore(); }
/** Siluetas propias en tubos, centradas y de alto ≈ 1 (usa mueve(…, x, y, tamaño)). */
export const NEON = {
  gato: [SU([[-.5, .3], [-.3, -.02], [0, -.06], [.24, -.04]]), LIN([.24, -.04], [.2, -.3], [.32, -.2], [.44, -.2], [.54, -.32], [.56, -.06]), SU([[.56, -.06], [.5, .1], [.36, .14], [.3, .3]]), SU([[-.5, .3], [-.66, .1], [-.56, -.2], [-.74, -.36]]), LIN([-.5, .3], [-.36, .3]), LIN([.16, .3], [.3, .3]), SU([[-.36, .3], [-.24, .14], [.04, .14], [.16, .3]])],
  taza: [LIN([-.36, -.1], [-.3, .36], [.2, .36], [.26, -.1], [-.36, -.1]), SU([[.25, -.02], [.46, 0], [.42, .22], [.22, .22]]), SU([[-.2, -.2], [-.12, -.32], [-.22, -.44]]), SU([[.04, -.2], [.12, -.32], [.02, -.44]])],
  corazon: [SU([[0, .4], [-.42, 0], [-.4, -.3], [-.18, -.38], [0, -.18], [.18, -.38], [.4, -.3], [.42, 0]], true)],
  luna: [SU([[.1, -.42], [-.26, -.28], [-.36, .06], [-.16, .36], [.2, .4], [-.02, .16], [-.06, -.14], [.1, -.42]])],
  nota: [LIN([-.14, .3], [-.14, -.36], [.3, -.44], [.3, .2]), E(-.24, .3, .11, .08), E(.2, .2, .11, .08)],
  flecha: [LIN([-.5, 0], [.4, 0]), LIN([.16, -.24], [.44, 0], [.16, .24])],
  copa: [LIN([-.34, -.4], [.34, -.4], [0, 0], [-.34, -.4]), LIN([0, 0], [0, .38]), LIN([-.2, .4], [.2, .4]), LIN([-.2, -.24], [.2, -.24]), E(.2, -.34, .06)],
  telefono: [R(-.22, -.42, .44, .84, .07), LIN([-.06, .32], [.06, .32])],
  rayo: [LIN([.1, -.44], [-.22, .06], [.02, .06], [-.1, .44], [.24, -.1], [0, -.1], [.1, -.44])],
};
/** Pinta una silueta de NEON: signo('gato', x, y, tamaño, color | [colores por trazo], brillo, { espejo, giro }). */
export const signo = (n, x, y, s, col, br = 1, o = {}) => K.en(x, y, { giro: o.giro ?? 0, espejo: o.espejo }, () => (Array.isArray(n) ? n : NEON[n]).forEach((tr, i) => tubo(mueve(tr, 0, 0, s), Array.isArray(col) ? col[i % col.length] : col, br, { w: o.w ?? Math.max(6, s * .03) })));
/** Repite lo dibujado como reflejo en el suelo mojado, por debajo de y. */
export const reflejo = (y = H * .86, k = .5) => { K.pantalla(() => { const c = K.c, h = H - y; c.save(); c.beginPath(); c.rect(0, y, W, h); c.clip(); c.globalAlpha = k; for (let j = 0; j < h; j += 6) { const o = Math.sin(j * .13 + K.t * 1.6) * (3 + j * .05); c.drawImage(c.canvas, 0, Math.max(0, y - j * 1.9 - 12), W, 12, o, y + j, W, 6.5); } c.restore(); const g = c.createLinearGradient(0, y, 0, H); g.addColorStop(0, 'rgba(6,7,11,.1)'); g.addColorStop(1, 'rgba(6,7,11,.92)'); c.fillStyle = g; c.fillRect(0, y, W, h); }); };
