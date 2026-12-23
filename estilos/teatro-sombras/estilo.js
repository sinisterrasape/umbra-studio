// Teatro de sombras: una tela con luz cálida detrás, figuras caladas de color y varillas que las mueven.
import { H, W, eio, elige, lerp } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, SU, fijo, oscuro, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f2c879', tinta: '#24100a', claro: '#ffe6ad', oscuro: '#24100a', rojo: '#a3231a', naranja: '#c65a1e', amarillo: '#e6a63a', verde: '#3d5a2c', azul: '#2d4a5c', morado: '#5a2a40', rosa: '#c2604a', marron: '#5a2a16', gris: '#6b4a34', piel: '#e2a864', pelo: '#24100a' },
  ancho: 4, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"IM Fell English", Georgia, serif', titulo: 'Rye, "IM Fell English", serif', peso: 400,
  fondo(g, t) { const v = 1 + .03 * Math.sin(t * 9) * Math.sin(t * 2.3), d = g.createRadialGradient(W / 2, H * .46, 0, W / 2, H * .46, Math.hypot(W, H) * .6 * v); d.addColorStop(0, '#ffeeb8'); d.addColorStop(.4, '#f7cb74'); d.addColorStop(.75, '#c97a30'); d.addColorStop(1, '#5c2612'); g.fillStyle = d; g.fillRect(0, 0, W, H); },
  marco(g) { fijo(g, 'teatro', (c) => { const a = elige(74, 46), b = elige(66, 90); c.fillStyle = '#1b0b07'; c.beginPath(); c.rect(0, 0, W, H); c.roundRect(a, b, W - a * 2, H - b * 2, 20); c.fill('evenodd'); c.strokeStyle = '#7a3a1a'; c.lineWidth = 7; c.beginPath(); c.roundRect(a, b, W - a * 2, H - b * 2, 20); c.stroke(); c.strokeStyle = '#c98a3a'; c.lineWidth = 2; c.beginPath(); c.roundRect(a - 14, b - 14, W - a * 2 + 28, H - b * 2 + 28, 28); c.stroke(); c.fillStyle = '#7a1d16'; const n = elige(12, 7); for (let i = 0; i < n; i++) { const x = a + (i + .5) * (W - a * 2) / n; c.beginPath(); c.ellipse(x, b, (W - a * 2) / n / 2, 46, 0, 0, Math.PI); c.fill(); } }); },
  acabado: [paso.papel(.13, 1.4), paso.vineta(.35, .36)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Pieza de cuero translúcido: color teñido con contorno oscuro y calados de luz. */
export const cuero = (tr, col = 'marron', o = {}) => { const c = K.c; c.save(); c.shadowColor = 'rgba(50,14,4,.5)'; c.shadowBlur = 12; K.forma(tr, col, { w: o.w ?? 5, borde: 'tinta', alfa: .95 }); c.restore(); };
/** Fila de agujeros por donde pasa la luz. */
export const calado = (x0, y0, x1, y1, n, r = 5) => { for (let i = 0; i < n; i++) K.forma(E(lerp(x0, x1, n > 1 ? i / (n - 1) : 0), lerp(y0, y1, n > 1 ? i / (n - 1) : 0), r), 'claro', { borde: false }); };
/** Títere articulado: titere(x, y, alto, { ropa, manto, arma, pose: { brazo, codo, brazo2, pierna, inc }, espejo, casco, anda }). */
export function titere(x, y, h, o = {}) {
  const e = h / 300, p = { brazo: 40, codo: 30, brazo2: 10, codo2: 20, pierna: 12, inc: 0, ...o.pose }, bote = Math.abs(Math.sin(K.t * 4 + x)) * (o.anda ? 8 : 2), paso1 = o.anda ? Math.sin(K.t * 6) * 28 : p.pierna;
  K.en(x, y - bote, { escala: e, espejo: o.espejo }, () => {
    for (const [px, py, gx] of [[0, -200, -30], [90, -120, 60]]) K.linea(LIN([px, py], [gx, 260]), { w: 5, color: 'tinta', alfa: .55 });
    const pierna = (a, col) => K.en(0, -120, { giro: -a }, () => { cuero(SU([[-22, -10], [24, -10], [20, 50], [16, 104], [-14, 104], [-20, 50]], true, 5), col); cuero(PL([[-16, 100], [18, 100], [48, 118], [-18, 118]]), 'tinta'); calado(0, 16, 0, 78, 4); });
    pierna(-paso1, 'gris'); pierna(paso1, o.pantalon ?? 'azul');
    K.en(0, -120, { giro: p.inc }, () => {
      const brazo = (a, cd, col, arma) => K.en(0, -104, { giro: -a }, () => { cuero(SU([[-14, -8], [14, -8], [12, 58], [-12, 58]], true, 5), col); calado(0, 10, 0, 42, 3, 4); K.en(0, 56, { giro: -cd }, () => { cuero(SU([[-12, -6], [12, -6], [9, 54], [-9, 54]], true, 5), col); K.forma(E(0, 60, 11), 'piel'); arma?.(); }); });
      brazo(p.brazo2, p.codo2, 'gris'); if (o.manto) cuero(SU([[-20, -112], [-60, -60], [-96 - Math.sin(K.t * 3) * 10, 40], [-40, 24], [0, -40]], true, 6), o.manto);
      cuero(SU([[-34, -112], [34, -112], [30, -40], [44, 34], [0, 44], [-44, 34], [-30, -40]], true, 5), o.ropa ?? 'rojo'); calado(-28, 22, 28, 22, 6); calado(0, -92, 0, -6, 5); K.linea(LIN([-32, -34], [32, -34]), { w: 9, color: 'amarillo' });
      K.en(4, -112, { giro: Math.sin(K.t * 2.2) * 3 }, () => { cuero(SU([[-26, 2], [-34, -36], [-20, -66], [14, -70], [32, -48], [44, -32], [32, -24], [32, -10], [14, 4]], true, 5), 'piel'); K.forma(SU([[8, -42], [22, -46], [30, -40], [20, -36]], true, 4), 'tinta', { borde: false }); if (o.barba) cuero(SU([[30, -14], [36, 20], [16, 52], [2, 4]], true, 5), 'tinta'); cuero(SU([[-38, -34], [-34, -76], [0, -96], [32, -66], [2, -58], [-16, -30]], true, 5), 'pelo'); if (o.casco) { cuero(PL([[-42, -52], [36, -52], [26, -84], [-4, -124], [-30, -84]]), o.casco); calado(-24, -64, 22, -64, 5, 4); cuero(SU([[-4, -120], [-40, -160], [-90, -150], [-50, -136], [-14, -108]], true, 5), 'rojo'); } });
      brazo(p.brazo, p.codo, o.ropa ?? 'rojo', o.arma && (() => { if (o.arma === 'lanza') { K.linea(LIN([0, -130], [0, 220]), { w: 8, color: 'marron' }); cuero(PL([[-14, 216], [0, 280], [14, 216]]), 'amarillo'); } else { cuero(PL([[-7, 66], [7, 66], [9, 200], [0, 226], [-9, 200]]), 'claro'); K.linea(LIN([-22, 68], [22, 68]), { w: 8, color: 'amarillo' }); } }));
    });
  });
}
/** Telón que se abre: u 0 cerrado → 1 abierto. */
export function telon(u) { if (u >= 1) return; K.pantalla(() => { const w = W / 2 * (1 - eio(u)) + 10, c = K.c; for (const s of [0, 1]) { const x = s ? W - w : 0; c.fillStyle = '#7a1d16'; c.fillRect(x, 0, w, H); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,.22)' : 'rgba(255,170,110,.08)'; c.fillRect(x + w * i / 9, 0, w / 9, H); } c.fillStyle = '#d9a23a'; c.fillRect(s ? x : x + w - 10, 0, 10, H); } }); }
