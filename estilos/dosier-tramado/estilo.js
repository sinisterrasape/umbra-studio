// Dosier tramado: figuras en punto de trama, papel hueso, bloques rojos y titulares condensados.
import { TAU, clamp, eo, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { R, SU, taller, trama } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#e9e4d8', tinta: '#15130f', claro: '#f6f2e8', oscuro: '#1c1a17', rojo: '#d8261c', naranja: '#d8261c', amarillo: '#d8261c', verde: '#6e6a62', azul: '#8a867c', morado: '#4c4943', rosa: '#c9c3b6', marron: '#5a564e', gris: '#a49f94', piel: '#d8d2c4', pelo: '#24211c' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: .45, fuente: '"Courier Prime", "Courier New", monospace', titulo: 'Anton, Impact, sans-serif', peso: 700, acabado: [paso.papel(.1), paso.grano(.05, 0)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
const pt = document.createElement('canvas'), pg = pt.getContext('2d', { willReadFrequently: true });
/** Lo que se dibuja dentro sale en puntos de trama, recortado con borde blanco de tijera: tramado(x, y, w, h, () => …, { punto }). El dibujo usa coordenadas 0–w, 0–h. */
export function tramado(x, y, w, h, fn, o = {}) {
  const c = K.c, p = o.punto ?? 9, a = document.createElement('canvas'); a.width = Math.ceil(w); a.height = Math.ceil(h); const ag = a.getContext('2d'); K.dibujaEn(ag, fn); pt.width = Math.ceil(w / p); pt.height = Math.ceil(h / p); pg.drawImage(a, 0, 0, pt.width, pt.height); const d = pg.getImageData(0, 0, pt.width, pt.height).data;
  c.save(); c.translate(x, y); if (o.giro) c.rotate(o.giro * Math.PI / 180); if (o.corte !== false) { c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14; c.shadowOffsetY = 8; const b = o.corte ?? 9, s = document.createElement('canvas'); s.width = a.width + b * 4; s.height = a.height + b * 4; const sg = s.getContext('2d'); for (let i = 0; i < 16; i++) sg.drawImage(a, b * 2 + Math.cos(i * TAU / 16) * b, b * 2 + Math.sin(i * TAU / 16) * b); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = PAL.claro; sg.fillRect(0, 0, s.width, s.height); c.drawImage(s, -b * 2, -b * 2); c.restore(); }
  c.fillStyle = o.color ? K.color(o.color) : PAL.tinta; c.beginPath(); for (let j = 0; j < pt.height; j++) for (let i = 0; i < pt.width; i++) { const k = (j * pt.width + i) * 4; if (d[k + 3] < 110) continue; const v = 1 - (d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255, r = Math.sqrt(clamp(v * 1.08 - .04)) * p * .72; if (r > .5) { const px = (i + .5 + (j % 2) * .5) * p, py = (j + .5) * p; c.moveTo(px + r, py); c.arc(px, py, r, 0, 7); } } c.fill(); c.restore();
}
/** Titular en bloque: cada línea en su barra. */
export function bloque(l, x, y, size, u, o = {}) { l.forEach((s, i) => { const k = eo(seg(u, i / l.length * .6, i / l.length * .6 + .4)); if (k <= 0) return; const w = K.mide(s, size, { titulo: true }) + size * .5, c = K.c, y0 = y + i * size * 1.24, rojo = o.rojo === i; c.save(); c.fillStyle = rojo ? PAL.rojo : PAL.tinta; c.fillRect(x, y0 - size * .98, w * k, size * 1.16); c.beginPath(); c.rect(x, y0 - size, w * k, size * 1.2); c.clip(); K.texto(s, x + size * .25, y0, size, { titulo: true, color: 'claro' }); c.restore(); }); }
/** Trozo de cinta adhesiva. */
export const cinta = (x, y, w, giro) => K.en(x, y, { giro }, () => { K.forma(R(-w / 2, -21, w, 42), '#d9cfae', { alfa: .82, volumen: false }); });
/** Rotulador rojo: círculo o tachón. */
export const marca = (x, y, rx, ry, u) => K.linea(SU(Array.from({ length: 18 }, (_, i) => { const a = -2 + i * .42; return [x + Math.cos(a) * rx * (1 + i * .005), y + Math.sin(a) * ry * (1 + i * .005)]; })), { color: 'rojo', w: 12, u, materia: 'seco' });
/** Sello de tinta. */
export const sello = (s, x, y, size, u, giro = -8) => { if (u <= 0) return; K.en(x, y, { giro, escala: lerp(1.8, 1, eo(u)), alfa: u }, () => { const w = K.mide(s, size, { titulo: true, tracking: 4 }) + size * .7; K.forma(R(-w / 2, -size * .8, w, size * 1.34, 8), 'claro', { alfa: .93, volumen: false }); K.linea(R(-w / 2, -size * .8, w, size * 1.34, 8), { color: 'rojo', w: 9, materia: 'seco' }); K.texto(s, 0, size * .3, size, { titulo: true, tracking: 4, align: 'center', color: 'rojo', materia: 'seco' }); }); };
