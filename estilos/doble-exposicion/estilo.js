// Doble exposición: siluetas llenas de paisaje, blanco y negro con un velo de color, grano y luz que respira.
import { H, W, clamp, eo, hash } from './base.js';
import { paso } from './gpu.js';
import { E, PL, R, SU, alfa, mezcla, mueve, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#0c0e12', tinta: '#08090c', claro: '#f2efe8', oscuro: '#0c0e12', rojo: '#b8584a', naranja: '#c98a58', amarillo: '#e0c890', verde: '#6a7f74', azul: '#5a7690', morado: '#6a6480', rosa: '#c0988c', marron: '#6a5a4c', gris: '#8c9096', piel: '#d8d4cc', pelo: '#1a1c22' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Cormorant Garamond", Georgia, serif', titulo: '"Cormorant Garamond", Georgia, serif', peso: 700, pesoTitulo: 700, figura: 'silueta', acabado: [paso.brillo(.6, 24, .5), paso.color({ satura: .5, contraste: 1.05 }), paso.grano(.1, 12), paso.vineta(.6, .3)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
let lam, capa1; const lienzoAux = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
/** Pinta «mundo» solo dentro de lo que dibuje «silueta»: dentro(() => persona(…), () => paisaje(), { alfa, borde: 0–1 luz en el contorno }). */
export function dentro(silueta, mundo, o = {}) { lam ??= lienzoAux(); capa1 ??= lienzoAux(); for (const g of [lam, capa1]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); } K.dibujaEn(capa1, silueta); K.dibujaEn(lam, mundo); lam.setTransform(1, 0, 0, 1, 0, 0); lam.globalCompositeOperation = 'destination-in'; lam.drawImage(capa1.canvas, 0, 0); K.pantalla(() => { const c = K.c; c.globalAlpha = o.alfa ?? 1; if (o.halo !== 0) { c.save(); c.shadowColor = `rgba(240,235,220,${o.halo ?? .5})`; c.shadowBlur = 40; c.drawImage(lam.canvas, 0, 0); c.restore(); } c.drawImage(lam.canvas, 0, 0); }); }
/** Cielo con degradado, nubes largas y luna o sol. */
export function cielo(o = {}) { const c = K.c, d = c.createLinearGradient(0, 0, 0, H); (o.tonos ?? ['#12161e', '#2c3642', '#6a7480']).forEach((q, i, l) => d.addColorStop(i / (l.length - 1), q)); c.fillStyle = d; c.fillRect(-W, -H, W * 3, H * 3); for (let i = 0; i < 26; i++) { const x = ((hash(i) * W * 1.6 + K.t * (5 + i % 4 * 4)) % (W * 1.6)) - W * .3, y = hash(i + 30) * H * .8, r = 200 + hash(i + 3) * 340, g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(230,228,220,${.1 + hash(i) * .1})`); g.addColorStop(1, 'rgba(230,228,220,0)'); c.save(); c.translate(x, y); c.scale(1, .16); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); } if (o.luna) { const [x, y, r] = o.luna; K.forma(E(x, y, r), 'claro'); for (let i = 0; i < 9; i++) K.forma(E(x + (hash(i) - .5) * r * 1.3, y + (hash(i + 4) - .5) * r * 1.3, r * (.08 + hash(i + 9) * .16)), 'gris', { alfa: .28 }); } }
/** Mundos para llenar siluetas. */
export const mundos = {
  ciudad(y = H * .72, o = {}) { cielo({ tonos: o.tonos ?? ['#28303c', '#8a8478', '#e8d8b0'] }); for (let n = 0; n < 3; n++) for (let i = -1; i < 26; i++) { const w = 70 + hash(i + n * 9) * 60, x = i * 92 - (K.t * (8 + n * 9)) % 92, a = (190 + hash(i * 3 + n) * 380) * (1 - n * .16) * (o.alto ?? 1); K.forma(R(x, y - a + n * 60, w, H), ['#6a6c70', '#3a3e46', '#14161c'][n]); if (n) for (let k = 0; k < 26; k++) if (hash(i * 40 + k + n) > .45) K.forma(R(x + 10 + (k % 4) * (w - 20) / 4, y - a + n * 60 + 16 + Math.floor(k / 4) * 32, 9, 14), 'amarillo', { alfa: .9 }); } },
  mar(y = H * .4, o = {}) { cielo({ tonos: o.tonos ?? ['#aeb4b8', '#d8d0c0', '#8a949c'] }); for (let i = 0; i < 26; i++) { const f = i / 26, yy = y + f * f * (H - y), p = []; for (let j = 0; j <= 40; j++) p.push([W * j / 40, yy + Math.sin(j * .7 + K.t * 1.6 + i * 1.7) * (4 + f * 26) + Math.sin(j * .23 - K.t + i) * f * 22]); K.forma(PL([...p, [W, H + 50], [0, H + 50]]), mezcla('#6a7a88', '#0e161e', f)); K.linea({ s: [{ p, c: false }] }, { w: 1 + f * 5, color: 'claro', alfa: .26 - f * .12 }); } },
  bosque(y = H * .9, o = {}) { cielo({ tonos: o.tonos ?? ['#c8ccc8', '#e8e4d8', '#9aa49c'] }); for (let n = 0; n < 4; n++) for (let i = -1; i < 22; i++) K.objeto('pino', i * 110 + hash(i + n * 7) * 70, y - 160 + n * 60, (330 + hash(i * 2 + n) * 300) * (.7 + n * .16) * (o.alto ?? 1), { color: ['#a4aca6', '#6e7a74', '#3a4642', '#121a18'][n], color2: '#121a18' }); },
  estrellas(o = {}) { cielo({ tonos: ['#080a14', '#1a2038', '#3a3a58'] }); for (let i = 0; i < 420; i++) { const b = (hash(i + 5) - .5) * (i % 2 ? 260 : H * 1.4), x = hash(i) * W; K.forma(E(x, H * .5 + b + (x - W / 2) * -.35, .8 + hash(i + 7) * 3), 'claro', { alfa: .3 + .7 * Math.abs(Math.sin(K.t * 1.2 + i)) }); } },
};
/** Perfil humano mirando a la derecha: trazado con barbilla en (0, 0), alto de cabeza = 1 → usa mueve(perfil(), x, y, alto). */
export const perfil = () => SU([[-.62, .62], [-.42, .34], [-.36, .1], [-.52, -.12], [-.6, -.44], [-.5, -.78], [-.2, -.98], [.12, -.96], [.32, -.8], [.38, -.6], [.36, -.5], [.41, -.42], [.52, -.28], [.44, -.23], [.46, -.17], [.42, -.13], [.44, -.08], [.38, .02], [.24, .08], [.06, .12], [.06, .3], [.24, .44], [.5, .62]], true, 4);
/** Ballena, ave o ciervo como trazado (ancho ≈ 1). */
export const ballena = () => SU([[-.5, .02], [-.42, -.1], [-.2, -.15], [.1, -.13], [.3, -.05], [.42, -.03], [.48, -.13], [.56, -.17], [.53, -.04], [.58, .08], [.46, .05], [.34, .05], [.14, .1], [.02, .13], [.04, .24], [-.05, .2], [-.1, .13], [-.34, .12]], true, 5);
/** Rótulo sereno con mucho aire. */
export const verso = (s, x, y, size, u, o = {}) => K.texto(s, x, y + (1 - eo(clamp(u))) * 24, size, { titulo: true, color: 'claro', alfa: clamp(u), tracking: 2, ...o });
