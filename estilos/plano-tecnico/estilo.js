// Plano técnico: tinta blanca sobre papel azul. Coordenadas del PAPEL (HOJA); la cámara (setCam) decide qué trozo se ve.
import { CALIDAD, H, W, clamp, elige, seg } from './base.js';
import * as P from './plano.js';
import { makePaper } from './papel_azul.js';
export * from './base.js';
export * from './plano.js';
/** Tamaño de la hoja en unidades de papel. Con encuadre() se ve entera. */
export const HOJA = elige([3200, 1800], [1800, 3200]);
const c = document.createElement('canvas'); c.width = W; c.height = H; document.getElementById('escena').append(c); const papel = makePaper(c, W, H);
const luz = {};
/** Encuadre: encuadre() = hoja entera; encuadre({ x, y, z }) = centro en el papel y zoom (1 = tamaño natural). */
export function encuadre(o = {}) { P.setCam({ x: HOJA[0] / 2, y: HOJA[1] / 2, z: W / HOJA[0], r: 0, ...o }); }
/** Humedad, papel que se desenrolla: ambientar({ roll: [x desenrollado, radio] }). */
export function ambientar(o) { Object.assign(luz, o); }
export function empezar() { P.clear(); P.NIBS.length = 0; P.proj.k = 0; for (const k in luz) delete luz[k]; encuadre(); }
export function acabar() { P.nibs(.9); papel(P.inkC, P.fxC, P.ovC, { sheet: HOJA, cam: P.cam, ...luz }); }
/** Marco doble de la hoja con marcas; u = 0–1. */
export function marco(u = 1, m = 60) { const [w, h] = HOJA; P.line(P.rect(m, m, w - m, h - m), { closed: true, w: P.LW.out, u, nib: false }); P.line(P.rect(m + 16, m + 16, w - m - 16, h - m - 16), { closed: true, w: P.LW.hair, u: seg(u, .2, 1), nib: false }); }
/** Cajetín de datos: cajetin(x, y, ancho, [['PIEZA', 'Molino'], ['ESCALA', '1 : 50']], { u, alto }). */
export function cajetin(x, y, w, filas, o = {}) { const u = o.u ?? 1, a = o.alto ?? 74, n = filas.length; if (u <= 0) return; P.line(P.rect(x, y, x + w, y + a * n), { closed: true, w: P.LW.det, u, nib: false }); filas.forEach(([k, v], i) => { const q = seg(u, .2 + .5 * i / n, .6 + .4 * i / n); if (i) P.line([[x, y + a * i], [x + w, y + a * i]], { w: P.LW.hair, u: q, nib: false }); P.text(k, x + 14, y + a * i + a * .3, { size: a * .22, font: P.FONT.tech, v: .75, u: q, nib: false }); P.text(v, x + 14, y + a * i + a * .8, { size: a * .46, u: q }); }); }
/** Sello rojo de goma: a = 0–1 (aparece de golpe). */
export function sello(s, x, y, o = {}) { const a = clamp(o.a ?? 1), size = o.size ?? 90; if (!a) return; const f = P.f; P.camMatrix(f, x, y, o.giro ?? -.12); f.globalCompositeOperation = 'lighter'; f.filter = 'none'; f.font = `700 ${size}px ${P.FONT.tech}`; f.textAlign = 'center'; f.fillStyle = f.strokeStyle = `rgba(0,0,255,${a})`; const w = f.measureText(s).width; f.fillText(s, 0, 0); f.lineWidth = size * .09; f.strokeRect(-w / 2 - size * .4, -size * 1.05, w + size * .8, size * 1.4); f.setTransform(1, 0, 0, 1, 0, 0); }
/** Línea a mano: temblor muy leve y fijo, para bocetos. */
export const aMano = (pts, k = 2) => pts.map(([x, y], i) => [x + Math.sin(i * 12.9 + y * .11) * k, y + Math.sin(i * 7.3 + x * .13) * k]);
