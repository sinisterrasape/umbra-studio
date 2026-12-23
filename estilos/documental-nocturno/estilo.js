// Documental nocturno: casi todo negro; un barrido de radar dibuja con puntos fríos lo que se cuenta. Letra fina.
import { H, W, clamp, elige, eo, hash, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, taller } from './taller.js';
import { puntos } from './puntos.js';
export * from './base.js';
export * from './taller.js';
export * from './puntos.js';
export const K = taller({
  pal: { papel: '#020305', tinta: '#020305', claro: '#e8eef6', oscuro: '#0a0e14', rojo: '#e87858', naranja: '#e8a868', amarillo: '#f0d8a0', verde: '#8ac8a8', azul: '#8ab4e8', morado: '#a89ad8', rosa: '#d8a0b0', marron: '#8a7060', gris: '#7c8896', piel: '#d8c0b0', pelo: '#2a2a30' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Jost, "Segoe UI", sans-serif', titulo: 'Jost, "Segoe UI", sans-serif', peso: 400, pesoTitulo: 400, acabado: [paso.brillo(.45, 12, .5), paso.grano(.05, 12), paso.vineta(.5, .36)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const P = puntos(K);
/** Cielo con Vía Láctea; giro lento. */
export function cielo(o = {}) { const c = K.c; K.pantalla(() => { c.fillStyle = K.color('papel'); c.fillRect(0, 0, W, H); const a = o.angulo ?? -.5, cx = W * (o.x ?? .7), cy = H * (o.y ?? .25); for (let i = 0; i < 16; i++) { const d = (i / 15 - .5) * Math.max(W, H) * 1.5, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d + (hash(i) - .5) * 90, r = 160 + hash(i + 5) * 220, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 3 ? 'rgba(150,130,140,.09)' : 'rgba(190,150,130,.1)'); g.addColorStop(1, 'rgba(120,120,160,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } for (let i = 0; i < 1500; i++) { const via = i % 3, d = (hash(i) - .5) * Math.max(W, H) * 1.6, e = (hash(i + .5) + hash(i + .7) - 1) * 230, x = via ? cx + Math.cos(a) * d - Math.sin(a) * e : hash(i * 1.3) * W, y = via ? cy + Math.sin(a) * d + Math.cos(a) * e : hash(i * 2.9) * H; c.globalAlpha = (.12 + hash(i + 3) ** 3 * .8) * (.75 + .25 * Math.sin(K.t * 2 + i)); c.fillStyle = hash(i + 4) > .8 ? '#ffe0c0' : '#dce6f8'; const s = .8 + hash(i + 9) ** 4 * 2.4; c.fillRect(x, y, s, s); } c.globalAlpha = 1; }); }
/** Color con barrido: barrido(ángulo en grados, { base, ancho }) → función para P.pinta. Lo barrido queda encendido y se apaga despacio. */
export const barrido = (ang, o = {}) => (x, y, z, i) => { let d = (ang - Math.atan2(z, x) * 180 / Math.PI) % 360; if (d < 0) d += 360; const k = Math.exp(-d / (o.cola ?? 90)), f = d < 3 ? 1 : 0; return [lerp(110, 235, k), lerp(140, 240, k), lerp(180, 255, k), (o.base ?? .22) + k * .7 + f]; };
/** Luz rasante por la altura o una dirección: alza(u, y0, y1) enciende de abajo arriba. */
export const alza = (u, y0, y1) => (x, y) => { const q = lerp(y0, y1, u); return y > q ? [0, 0, 0, 0] : [150, 185, 225, .35 + .65 * Math.exp(-(q - y) * 1.4)]; };
/** Rótulos finos de documental. */
export const titulo = (s, sub, x, y, size, u, o = {}) => { K.texto(s, x, y, size, { titulo: true, color: 'claro', alfa: eo(clamp(u * 1.4)), tracking: size * .02, max: o.max, align: o.align }); if (sub) K.texto(sub, x, y + size * (o.baja ?? .62), size * .4, { color: 'gris', alfa: seg(u, .4, 1), align: o.align, max: o.max }); };
/** Medida fina con línea entre dos puntos de la escena. */
export const medida = (a, b, s, u, o = {}) => { if (u <= 0) return; const A = P.punto(a), B = P.punto(b); K.linea(LIN([A[0], A[1]], [B[0], B[1]]), { w: 2, color: o.color ?? 'naranja', u: eo(clamp(u)) }); for (const q of [A, B]) K.forma(E(q[0], q[1], 5), o.color ?? 'naranja'); K.texto(s, (A[0] + B[0]) / 2 + (o.dx ?? 24), (A[1] + B[1]) / 2 + (o.dy ?? 0), o.size ?? elige(64, 64), { color: o.color ?? 'naranja', alfa: seg(u, .4, 1), align: o.align }); };
export const llano = (id = 'llano', t = 60) => P.terreno(id, t, (x, z) => Math.sin(x * .4) * .1 + Math.sin(z * .3 + x * .2) * .14 + Math.max(0, Math.hypot(x, z) - 14) ** 1.3 * .06 * (.6 + .4 * Math.sin(Math.atan2(z, x) * 9)), 200);
