// Noticiario antiguo: ventana casi cuadrada, película rayada que tiembla, cartelas y portadas de periódico.
import { H, TAU, W, clamp, elige, eo, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, PL, R, taller } from './taller.js';
import { tomas } from './tomas.js';
export * from './base.js';
export * from './taller.js';
export * from './tomas.js';
export const K = taller({
  pal: { papel: '#d8d4c8', tinta: '#141210', claro: '#f0ece0', oscuro: '#141210', rojo: '#7c7870', naranja: '#a09c90', amarillo: '#c8c4b4', verde: '#5c5a54', azul: '#4c4a46', morado: '#54524c', rosa: '#b4b0a4', marron: '#64605a', gris: '#8c887c', piel: '#d0ccc0', pelo: '#24221e' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"Libre Baskerville", Georgia, serif', titulo: 'Limelight, Georgia, serif', peso: 700, pesoTitulo: 400,
  acabado: [paso.color({ satura: 0, contraste: 1.22, tinte: '#fff6e2' }), paso.pelicula(.75), paso.grano(.17, 16), paso.vineta(.65, .32)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const F = tomas(K);
/** Ventana de proyección (4:3 en horizontal, casi entera en vertical): el resto queda negro. */
export const VENTANA = elige([280, 0, 1360, 1080], [0, 130, 1080, 1290]);
/** Proyecta: dibuja dentro de la ventana con temblor de proyector: proyecta(() => { … }). */
export function proyecta(fn) { K.forma(R(-W, -H, W * 3, H * 3), '#000000'); const [x, y, w, h] = VENTANA, f = Math.floor(K.t * 16), salto = hash(f * .37) > .985 ? 60 : 0; K.recorta(R(x, y, w, h, 34), () => K.en((hash(f) - .5) * 5, (hash(f + 9) - .5) * 7 + salto, {}, fn)); const c = K.c; c.fillStyle = `rgba(255,250,235,${.03 + hash(f + 3) * .07})`; c.fillRect(x, y, w, h); }
/** Plano de película: plano(nombre | null, () => dibujo, u, { seg }). */
export const plano = (n, alt, u = 0, o = {}) => { const [x, y, w, h] = VENTANA; F.toma(n, x, y, w, h, alt, { gris: 1, zoom: 1.04 + u * .08, ...o }); };
/** Cartela con marco: cartela(['línea', 'línea'], u, { titulo: true }). */
export function cartela(ls, u, o = {}) { const [x, y, w, h] = VENTANA; K.forma(R(x, y, w, h), '#181614'); K.linea(R(x + 60, y + 60, w - 120, h - elige(260, 120), 6), { w: 5, color: 'claro' }); K.linea(R(x + 78, y + 78, w - 156, h - elige(296, 156), 4), { w: 2, color: 'claro' }); const z = Math.min(o.size ?? 120, ...ls.map((s) => (w - 240) / K.mide(s, 1, { titulo: o.titulo !== false }))), cy = y + (h - elige(140, 0)) / 2; ls.forEach((s, i) => K.texto(s, x + w / 2, cy + (i - (ls.length - 1) / 2) * z * 1.35 + z * .34, z, { titulo: o.titulo !== false, align: 'center', color: 'claro', alfa: seg(u, i * .15, i * .15 + .3) })); }
/** Portada de periódico que llega girando: periodico('Titular', nombre | null, () => dibujo, u, { cabecera, bajada }). */
export function periodico(tit, n, alt, u, o = {}) { const k = eo(clamp(u)), w = elige(900, 940), h = elige(1120, 1240), s = elige(.86, .92); K.en(W / 2, elige(500, 760), { giro: (1 - k) * -900 + (o.giro ?? -4), escala: Math.max(.02, k) * s }, () => { K.forma(R(-w / 2 + 14, -h / 2 + 16, w, h), '#000000', { alfa: .5 }); K.forma(R(-w / 2, -h / 2, w, h), 'papel'); const x = -w / 2 + 44, W2 = w - 88; const cab = o.cabecera ?? 'El Diario de Hoy', zc = Math.min(100, W2 / K.mide(cab, 1, { font: '"UnifrakturCook", "IM Fell English", serif' })); K.texto(cab, 0, -h / 2 + 110, zc, { align: 'center', font: '"IM Fell English", serif', peso: 400 }); K.linea(LIN([x, -h / 2 + 140], [x + W2, -h / 2 + 140]), { w: 5 }); K.linea(LIN([x, -h / 2 + 150], [x + W2, -h / 2 + 150]), { w: 1.5 }); const zt = Math.min(130, W2 / K.mide(tit, 1, { font: '"Bebas Neue", Impact, sans-serif' })); K.texto(tit, 0, -h / 2 + 170 + zt * .92, zt, { align: 'center', font: '"Bebas Neue", Impact, sans-serif', peso: 400 }); const y0 = -h / 2 + 200 + zt; F.toma(n, x, y0, W2 * .64, h * .42, alt, { gris: 1, contraste: 1.3 }); K.linea(R(x, y0, W2 * .64, h * .42), { w: 2 }); for (let c = 0; c < 3; c++) { const cx = x + c * W2 / 3 + (c === 2 ? 8 : 0), cw = W2 / 3 - 18; for (let i = 0; i < 46; i++) { const yy = y0 + i * 17; if (c < 2 && yy < y0 + h * .45) continue; if (yy > h / 2 - 40) break; K.forma(R(cx, yy, cw * (hash(i * 3 + c) > .85 ? .6 : 1), 6), 'tinta', { alfa: .62 }); } } if (o.bajada) K.texto(o.bajada, 0, h / 2 + 50, 40, { color: 'claro', align: 'center' }); }); }
/** Cuenta de arranque de película: 3, 2, 1. */
export function arranque(u) { const [x, y, w, h] = VENTANA, cx = x + w / 2, cy = y + h / 2 - elige(60, 0), n = 3 - Math.floor(clamp(u, 0, .999) * 3), f = (u * 3) % 1; K.forma(R(x, y, w, h), 'gris'); K.forma(PL([[cx, cy], ...Array.from({ length: 40 }, (_, i) => { const a = -Math.PI / 2 + TAU * f * i / 39; return [cx + Math.cos(a) * w * 1.2, cy + Math.sin(a) * w * 1.2]; })]), 'verde', { alfa: .6 }); K.linea(LIN([x, cy], [x + w, cy]), { w: 4 }); K.linea(LIN([cx, y], [cx, y + h]), { w: 4 }); for (const r of [300, 340]) K.linea(E(cx, cy, r), { w: 8, color: 'claro' }); K.texto(String(n), cx, cy + 150, 430, { titulo: false, font: '"Bebas Neue", Impact, sans-serif', align: 'center' }); }
/** Rótulo de lugar y fecha. */
export const lugar = (s, u) => { const x = VENTANA[0] + 60, y = VENTANA[1] + elige(100, 110), z = 48, w = K.mide(s, z) + 50; if (u <= 0) return; K.forma(R(x, y - 56, w * eo(clamp(u * 1.5)), 80), 'tinta', { alfa: .8 }); K.texto(s, x + 25, y, z, { color: 'claro', alfa: seg(u, .4, .8) }); };
