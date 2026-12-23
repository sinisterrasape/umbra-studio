// Paisaje impreso sin cortes: un mundo muy ancho a pocas tintas; la cámara no se detiene nunca.
import { H, W, back, claves, elige, seg } from './base.js';
import { paso } from './gpu.js';
import { LIN, PL, R, SU, fijo, taller } from './taller.js';
export * from './base.js';
export * from './taller.js';
export const K = taller({
  pal: { papel: '#f1e7d3', tinta: '#23344a', claro: '#f9f2e3', oscuro: '#23344a', rojo: '#d9573f', naranja: '#e89a54', amarillo: '#eec06a', verde: '#4f8c84', azul: '#4c7c9c', morado: '#7a6a8c', rosa: '#eab49c', marron: '#9a6248', gris: '#9fb0ad', piel: '#f3cda6', pelo: '#23344a' },
  ancho: 0, borde: null, mano: 0, relleno: 'grano', trazo: 'plano', volumen: .34, sombreado: { color: 'tinta', materia: 'grano', alfa: .3 }, fuente: '"Libre Baskerville", Georgia, serif', titulo: '"Libre Baskerville", Georgia, serif', peso: 700, pesoTitulo: 700, escala: 1.2, acabado: [paso.papel(.14), paso.registro(1.6), paso.grano(.05, 0)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Viaje continuo: viaje([[seg, x], …]) coloca la cámara y devuelve su x. El mundo se dibuja en coordenadas de mundo (x crece sin límite). */
export let CAM = W / 2;
export function viaje(cl, o = {}) { CAM = claves(K.t, cl, o.curva ?? ((x) => x)); K.camara({ x: CAM, y: o.y ?? H / 2, z: o.z ?? 1 }); return CAM; }
/** Dentro de una capa con profundidad p, ¿se ve algo situado en x con ancho w? */
export const visible = (x, w = 400, p = 1) => Math.abs(x - (W / 2 + (CAM - W / 2) * p)) < W / 2 + w;
/** Colinas o suelo continuos a lo largo del viaje. */
export function tierra(y, amp, col, s = 1, p = 1, o = {}) { K.capa(p); const c0 = W / 2 + (CAM - W / 2) * p, a = Math.floor((c0 - W) / 60) * 60, q = []; for (let x = a; x <= c0 + W; x += 60) q.push([x, y - amp * (.5 + .5 * Math.sin(x * (o.f ?? .003) + s) * Math.cos(x * (o.f ?? .003) * .43 + s * 2))]); K.forma(PL([...SU(q, false, 4).s[0].p, [c0 + W, H + 300], [a, H + 300]]), col); K.capa(1); }
/** Altura del suelo principal en x (para apoyar cosas): usa los mismos y, amp, s, f que en tierra(). */
export const suelo = (x, y, amp, s = 1, f = .003) => y - amp * (.5 + .5 * Math.sin(x * f + s) * Math.cos(x * f * .43 + s * 2));
/** Hito del camino: poste con fecha o nombre. */
export function hito(s, x, y, u, o = {}) { if (u <= 0) return; const z = o.size ?? elige(56, 62), w = K.mide(s, z) + z * .9; K.en(x, y, { escala: back(u) }, () => { K.linea(LIN([0, 0], [0, -z * 4.4]), { w: 9, color: 'tinta' }); K.forma(R(-w / 2, -z * 5.2, w, z * 1.6, 8), o.color ?? 'rojo'); K.texto(s, 0, -z * 4.06, z, { align: 'center', color: 'claro' }); }); }
/** Título fijo en pantalla. */
export const titulo = (s, x, y, size, u, o = {}) => K.pantalla(() => K.texto(s, x, y, size, { titulo: true, color: 'tinta', u, align: 'center', max: elige(1500, 940), ...o }));
