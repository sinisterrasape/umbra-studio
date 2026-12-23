// Boletín: fondo oscuro con bandas inclinadas, lista de titulares numerada en amarillo y fichas que se abren.
import { H, W, clamp, eio, elige, eo, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, PL, R, taller } from './taller.js';
import { tomas } from './tomas.js';
export * from './base.js';
export * from './taller.js';
export * from './tomas.js';
export const K = taller({
  pal: { papel: '#0d0f13', tinta: '#0d0f13', claro: '#ffffff', oscuro: '#181c23', rojo: '#ff4a3d', naranja: '#ff9a2c', amarillo: '#ffd21f', verde: '#3ccf88', azul: '#3d8bff', morado: '#9478f0', rosa: '#ff8cac', marron: '#8a6a4c', gris: '#949ca8', piel: '#e4b898', pelo: '#2a2622' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Inter, "Segoe UI", sans-serif', titulo: '"Big Shoulders Display", Impact, sans-serif', peso: 600, pesoTitulo: 700,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const F = tomas(K);
const incl = (x, y, w, h, s = h * .3) => PL([[x + s, y], [x + w, y], [x + w - s, y + h], [x, y + h]]);
/** Plató: fondo con bandas que se mueven despacio. */
export function plato(col = 'amarillo') { K.forma(R(-W, -H, W * 3, H * 3), 'papel'); for (let i = 0; i < 7; i++) { const x = ((i * 420 + K.t * 26) % (W + 1000)) - 700; K.forma(PL([[x + 420, 0], [x + 420 + 90 + i * 16, 0], [x + 90 + i * 16 - 100, H], [x - 100, H]]), col, { alfa: .035 + (i % 3) * .025 }); } }
/** Titular de la lista: titulares([['Texto', 'detalle']…], { x, y, w, activo: índice, u }). El activo se enciende. */
export function titulares(fs, o = {}) { const x = o.x ?? elige(860, 50), y = o.y ?? elige(150, 560), w = o.w ?? elige(980, 980), h = o.h ?? elige(150, 156), g = 20; fs.forEach(([s, det], i) => { const k = eo(seg(o.u ?? 1, i / fs.length * .6, i / fs.length * .6 + .4)); if (k <= 0) return; const yy = y + i * (h + g), on = o.activo === i, pas = o.activo !== undefined && !on; K.en((1 - k) * 500, 0, { alfa: k * (pas ? .45 : 1) }, () => { K.forma(R(x, yy, w, h), on ? 'claro' : 'oscuro'); K.forma(R(x, yy, h, h), 'amarillo'); K.texto(String(i + 1).padStart(2, '0'), x + h / 2, yy + h * .7, h * .58, { titulo: true, align: 'center', color: 'tinta' }); K.texto(s, x + h + 30, yy + h * (det ? .5 : .62), h * .32, { peso: 800, color: on ? 'tinta' : 'claro', max: w - h - 50 }); if (det) K.texto(det, x + h + 30, yy + h * .82, Math.max(34, h * .23), { color: on ? 'marron' : 'gris', max: w - h - 50 }); }); }); }
/** Portada: fecha grande y nombre del programa. */
export function portada(tema, fecha, sub, u) { const x = elige(100, 60), y = elige(200, 220); const w = K.mide(tema, 50, { peso: 800 }) + 50; K.recorta(R(x, y, w * eo(clamp(u * 2)), 76), () => { K.forma(R(x, y, w, 76), 'amarillo'); K.texto(tema, x + 25, y + 56, 50, { color: 'tinta', peso: 800, libre: true }); }); K.texto(fecha, x, y + elige(270, 250), elige(200, 200), { titulo: true, color: 'claro', alfa: seg(u, .2, .5), max: elige(720, 980) }); K.texto(sub, x, y + elige(350, 320), elige(54, 54), { color: 'amarillo', alfa: seg(u, .5, .9), max: elige(700, 980) }); }
/** Noticia abierta: noticia(número, 'Titular', nombre | null, () => dibujo, u, { dato: ['valor', 'frase'] }). */
export function noticia(n, s, nom, alt, u, o = {}) { const k = eo(clamp(u * 1.6)), z = elige([700, 60, 1170, 800], [40, 160, 1000, 560]); K.en((1 - k) * 700, 0, {}, () => { K.recorta(incl(z[0], z[1], z[2], z[3], elige(120, 40)), () => { F.toma(nom, ...z, alt, { zoom: 1.05 + clamp(u * .3) * .1, ...o }); K.forma(R(...z), 'tinta', { alfa: .12 }); }); K.linea(LIN([z[0] + elige(120, 40), z[1]], [z[0], z[1] + z[3]]), { w: 14, color: 'amarillo' }); }); const x = elige(90, 60), y = elige(260, 900), q = seg(u, .15, .6); K.forma(incl(x, y - elige(150, 140), 180, 120, 24), 'amarillo', { alfa: clamp(q * 3) }); K.texto(String(n).padStart(2, '0'), x + 90, y - elige(54, 44), 100, { titulo: true, align: 'center', color: 'tinta', alfa: clamp(q * 3) }); K.texto(s, x, y + elige(110, 96), elige(120, 112), { titulo: true, color: 'claro', u: q, max: elige(560, 960), borde: 'tinta', wb: 12 }); if (o.dato) { const d = seg(u, .55, .9); K.texto(o.dato[0], x, y + elige(500, 380) , elige(150, 150), { titulo: true, color: 'amarillo', alfa: d, borde: 'tinta', wb: 12 }); K.texto(o.dato[1], x + elige(0, K.mide(o.dato[0], 150, { titulo: true }) + 30), y + elige(560, 370), 46, { color: 'claro', alfa: d, max: elige(520, 560) }); } }
/** Cortinilla inclinada entre noticias: cortinilla(u). */
export const cortinilla = (u) => { if (u <= 0 || u >= 1) return; K.pantalla(() => { for (let i = 0; i < 3; i++) { const k = eio(clamp(u * 1.5 - i * .15)), x = lerp(-W * 1.6, W * 1.4, k); K.forma(PL([[x + 300, 0], [x + 300 + W * .7, 0], [x + W * .7, H], [x, H]]), ['amarillo', 'claro', 'tinta'][i]); } }); };
/** Faldón con reloj de progreso: cuánto queda. */
export const progreso = (i, n, u) => K.pantalla(() => { const w = elige(520, 980), x = elige(W - 580, 50), y = elige(26, 120); for (let k = 0; k < n; k++) { const a = x + k * w / n; K.forma(R(a, y, w / n - 10, 9), 'gris', { alfa: .4 }); K.forma(R(a, y, (w / n - 10) * (k < i ? 1 : k === i ? clamp(u) : 0), 9), 'amarillo'); } });
