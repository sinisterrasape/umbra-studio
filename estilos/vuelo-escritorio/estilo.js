// Vuelo sobre el escritorio: mesa real en 3D con luz de ventana; la cámara va de tarjeta en tarjeta siguiendo una línea.
import { clamp, eio, eo, lerp, seg } from './base.js';
import { paso } from './gpu.js';
import { R, SU, claro, enRuta, taller, une } from './taller.js';
import { maqueta } from './maqueta.js';
export * from './base.js';
export * from './taller.js';
export * from './maqueta.js';
export const K = taller({
  pal: { papel: '#f4f1ea', tinta: '#20242e', claro: '#ffffff', oscuro: '#20242e', rojo: '#f0533f', naranja: '#f59a3c', amarillo: '#ffd15c', verde: '#36b37e', azul: '#2f5bea', morado: '#7a5af0', rosa: '#f58fb0', marron: '#b88458', gris: '#b9bcc6', piel: '#f2c6a0', pelo: '#3a2a24' },
  ancho: 0, borde: null, mano: 0, relleno: 'plano', trazo: 'plano', volumen: .1, fuente: 'Inter, "Segoe UI", sans-serif', titulo: 'Inter, "Segoe UI", sans-serif', peso: 700, pesoTitulo: 700,
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
export const M = maqueta(K, { cielo: '#cdb391', sol: { de: [-7, 11, -5], color: '#fff0d8', fuerza: 3 }, relleno: ['#eaf0ff', '#d2b08a', 1.35], desenfoque: .45, brillo: .06, radio: 14, ao: .5 });
/** Mesa con tapete claro y sombra de ventana. Tamaño en unidades: tapete de 20 × 14. */
export function mesa(o = {}) { M.caja(0, -.6, 0, 90, .5, 90, o.madera ?? '#d3a877'); for (let i = -14; i < 15; i++) M.caja(i * 3, -.1, 0, .03, .012, 90, '#b58a5c'); M.redonda(0, -.1, 0, o.w ?? 20, .12, o.d ?? 14, o.tapete ?? '#eef0f6', { radio: .02 }); }
/** Tarjeta o papel sobre la mesa: ficha('id', x, z, ancho, fondo, (w, h) => dibujo, { giro, u: 0–1 cae y se posa, color, grueso, vivo }). */
export function ficha(id, x, z, w, d, fn, o = {}) { const u = o.u ?? 1; if (u <= 0) return; const k = eo(u), y = .03 + (1 - k) * 4; M.en(x, y, z, { giro: (o.giro ?? 0) + (1 - k) * 40, gx: (1 - k) * -30 }, () => { M.redonda(0, 0, 0, w, o.grueso ?? .06, d, o.color ?? 'claro', { radio: .02 }); M.lamina(`f_${id}`, 0, (o.grueso ?? .06) + .025, 0, w * .985, d * .985, fn, { gx: -90, pie: false, px: o.px ?? Math.round(clamp(w * 200, 400, 1500)), vivo: o.vivo, sombra: false, clave: o.clave, rugoso: 1 }); }); }
/** Móvil tumbado con pantalla. */
export const movil = (id, x, z, fn, o = {}) => { const h = o.alto ?? 4.4, w = h * .49, u = eo(o.u ?? 1); if (!u) return; M.en(x, (1 - u) * 5, z, { giro: o.giro ?? 0 }, () => { M.redonda(0, .02, 0, w + .18, .22, h + .18, '#22252e', { radio: .08, materia: 'plastico' }); M.lamina(`m_${id}`, 0, .265, 0, w, h, (a, b) => { K.forma(R(0, 0, a, b, a * .1), 'claro', { volumen: false }); fn(a, b); }, { gx: -90, pie: false, px: 620, vivo: o.vivo !== false, luz: true, sombra: false }); }); };
/** Línea de puntos por la mesa que une paradas [[x, z]…]; se dibuja con u. */
export const senda = (ps, u, col = 'azul') => { const tr = SU(ps, false, 14), n = Math.round(ps.length * 16); for (let i = 0; i < n; i++) if (i / n < u) { const [x, z] = enRuta(tr, i / n); M.cilindro(x, .02, z, .13, .03, .13, col); } if (u > 0 && u < 1) { const [x, z] = enRuta(tr, u); M.esfera(x, .2, z, .32, .32, .32, col, { materia: 'plastico' }); } };
/** Cámara que vuela entre paradas: vuelo(t, [[segundo, { x, z, cabe, az, el }]…]). */
export const vuelo = (t, ps) => { let i = 0; while (i < ps.length - 2 && t > ps[i + 1][0]) i++; const [t0, a] = ps[i], [t1, b] = ps[Math.min(i + 1, ps.length - 1)], u = eio(seg(t, t0, Math.max(t0 + .01, t1))), q = (n, d) => lerp(a[n] ?? d, b[n] ?? d, u), alza = Math.sin(u * Math.PI) * (Math.hypot((b.x ?? 0) - (a.x ?? 0), (b.z ?? 0) - (a.z ?? 0)) * .16); M.camara({ mira: [q('x', 0), 0, q('z', 0)], az: q('az', 0), el: q('el', 62), cabe: q('cabe', 5) + alza }); };
/** Objetos de mesa. */
export const taza = (x, z, col = 'azul') => { M.torno('taza', [[0, 0], [.55, 0], [.68, .2], [.72, 1.2], [.64, 1.2], [.6, .25], [0, .2]], col, x, .02, z, { materia: 'plastico' }); M.cilindro(x, .95, z, 1.24, .02, 1.24, '#4a2a1a'); M.aro(x + .85, .7, z, .75, .75, .75, col, { gx: 90, materia: 'plastico' }); };
export const lapiz = (x, z, giro, col = 'amarillo') => M.en(x, .16, z, { giro }, () => { M.barra([-1.6, 0, 0], [1.4, 0, 0], .2, col); M.barra([1.4, 0, 0], [1.62, 0, 0], .13, '#e8c79a'); M.barra([1.62, 0, 0], [1.74, 0, 0], .06, 'tinta'); M.barra([-1.75, 0, 0], [-1.6, 0, 0], .21, 'rosa'); });
export const notas = (x, z, s, giro, col = 'amarillo') => { for (let i = 0; i < 5; i++) M.caja(x, .02 + i * .03, z, 1.5, .028, 1.5, col, { giro: giro + i * 1.4 }); if (s) M.lamina(`n_${s}`, x, .2, z, 1.4, 1.4, (w, h) => K.texto(s, w / 2, h * .56, Math.min(80, w * .85 / K.mide(s, 1)), { align: 'center' }), { gx: -90, giro: giro + 6, pie: false, px: 300, sombra: false }); };
