// Producto de estudio: objeto de metal, vidrio y luz sobre negro; franjas de luz que recorren el contorno.
import { clamp, elige, eo, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { E, LIN, alfa, mezcla, oscuro, taller } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#04050a', tinta: '#04050a', claro: '#f2f5fa', oscuro: '#0c0f18', rojo: '#ff5a6a', naranja: '#ffa45a', amarillo: '#ffd890', verde: '#7affc8', azul: '#6ab4ff', morado: '#a88aff', rosa: '#ff9ad8', marron: '#8a6a50', gris: '#8a92a4', piel: '#e8c0a0', pelo: '#14161e' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: false, fuente: 'Jost, "Segoe UI", sans-serif', titulo: 'Jost, "Segoe UI", sans-serif', peso: 400, pesoTitulo: 400,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: ['#020308', '#0a1020'], sol: { de: [-3, 9, -7], color: '#cfe0ff', fuerza: 2.6 }, relleno: ['#24304a', '#04050a', .7], reflejos: .55, brillo: .3, umbral: 1, desenfoque: .5, vineta: .5, radio: 14, materia: 'metal' });
/** Estudio: suelo de espejo oscuro con reflejo suave y halo detrás. luz = color del halo. */
export function estudio(luz = 'azul', o = {}) { M.cilindro(0, -.12, 0, 60, .1, 60, '#080a12', { materia: 'plastico' }); M.lamina('halo', 0, o.y ?? 0, -16, 46, 30, (w, h) => { const c = K.c, g = c.createRadialGradient(w / 2, h * .55, 0, w / 2, h * .55, h * .6); g.addColorStop(0, alfa(K.color(luz), .32)); g.addColorStop(.5, alfa(K.color(luz), .1)); g.addColorStop(1, alfa(K.color(luz), 0)); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { px: 512, luz: true, suave: true, clave: luz }); const a = K.t * .7 + (o.fase ?? 0); M.foco(Math.sin(a) * 5, 4.4, Math.cos(a) * 5, 'claro', 16, 16); M.foco(-Math.sin(a) * 5, 1.2, 3.4, luz, 12, 14); M.foco(4, 3, -4, luz, 20, 14); }
/** Barras de luz de estudio que se ven reflejadas (fuera de cuadro o detrás). */
export const softbox = (x, y, z, w, h, col = 'claro', giro = 0) => M.caja(x, y, z, w, h, .06, col, { materia: 'luz', giro });
/** Anillo de luz bajo el objeto. */
export const peana = (r = 2.4, col = 'azul', u = 1) => { M.cilindro(0, 0, 0, r * 2, .22, r * 2, '#141824'); M.torno(`aro${r}`, [[r * .97, .22], [r, .2], [r, .25], [r * .97, .25], [r * .97, .22]], mezcla('#0a0e18', K.color(col), clamp(u)), 0, 0, 0, { materia: 'luz' }); };
/** Pieza de revolución con vidrio exterior: vidrio('id', [[r, y]…], color, x, y, z). */
export const vidrio = (id, perfil, col = 'azul', x = 0, y = 0, z = 0, o = {}) => M.torno(id, perfil, col, x, y, z, { materia: 'cristal', ...o });
/** Titular fino, muy espaciado. */
export const titular = (s, x, y, size, u, o = {}) => { if (u <= 0) return; const l = [...s], tr = size * (o.aire ?? .22), e = Math.min(1, elige(1740, 990) / (K.mide(s, size) + tr * l.length)), an = (K.mide(s, size) + tr * (l.length - 1)) * e; K.en(x - (o.align === 'left' ? 0 : an / 2), y, { escala: e }, () => { let cx = 0; l.forEach((q, i) => { const k = eo(seg(u, i / l.length * .5, i / l.length * .5 + .5)); K.texto(q, cx, (1 - k) * 20, size, { alfa: k, color: o.color ?? 'claro', libre: true }); cx += K.mide(q, size) + tr; }); }); };
/** Dato con línea fina unido a una pieza: dato(x, y, '32 h', 'de batería', u, [px, py]). */
export const dato = (x, y, v, s, u, p, o = {}) => { if (u <= 0) return; if (p) { K.linea(LIN([p[0], p[1]], [lerp(p[0], x, .4), y - 20], [x - (p[0] < x ? 24 : -24), y - 20]), { w: 2, color: 'claro', alfa: .55, u: seg(u, 0, .5) }); K.forma(E(p[0], p[1], 6), 'claro'); } const al = o.align ?? (p && p[0] > x ? 'right' : 'left'); K.texto(v, x, y, elige(104, 104), { color: 'claro', alfa: seg(u, .3, 1), align: al }); K.texto(s, x, y + 60, elige(44, 46), { color: 'gris', alfa: seg(u, .45, 1), align: al }); };
