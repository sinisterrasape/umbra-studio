// El cuerpo de un personaje: un esqueleto en 3D que no sabe de estilos. Lo dibuja personaje.js con las herramientas de cada uno.
// Mide 1 de alto. Mira hacia +z (al espectador); y es arriba. I = su izquierda (+x), D = su derecha (−x). Ángulos en grados.
import { TAU, clamp, eio, lerp, ss } from './cuentas.js';
const G = Math.PI / 180;
export const mul = (a, b) => [0, 3, 6].flatMap((i) => [0, 1, 2].map((j) => a[i] * b[j] + a[i + 1] * b[j + 3] + a[i + 2] * b[j + 6]));
export const por = (m, v) => [0, 3, 6].map((i) => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]);
export const mas = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const Rx = (a) => { const c = Math.cos(a * G), s = Math.sin(a * G); return [1, 0, 0, 0, c, -s, 0, s, c]; }, Ry = (a) => { const c = Math.cos(a * G), s = Math.sin(a * G); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, Rz = (a) => { const c = Math.cos(a * G), s = Math.sin(a * G); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const UNO = [1, 0, 0, 0, 1, 0, 0, 0, 1], largo = (v) => Math.hypot(...v);

/**
 * Una postura: { y: despegue del suelo, tumba: giro entero (−90 = boca arriba), inclina, ladea, gira (tronco), cab, cabg, cabl (cabeza: baja, gira, ladea),
 *  b·: brazo hacia delante (90 = al frente, 180 = arriba), a·: hacia fuera, c·: codo, p·: muslo hacia delante, s·: hacia fuera, r·: rodilla, planta: 1 = los dos pies en el suelo }. «·» es I o D.
 */
const CERO = { y: 0, tumba: 0, inclina: 0, ladea: 0, gira: 0, cab: 0, cabg: 0, cabl: 0, bI: 0, bD: 0, aI: 8, aD: 8, cI: 10, cD: 10, pI: 0, pD: 0, sI: 4, sD: 4, rI: 2, rD: 2, planta: 1 };
export const postura = (o) => ({ ...CERO, ...o });
/** La misma postura con la otra guardia: cambia izquierda por derecha. */
export const alReves = (p) => { const q = { ...p }; for (const k of 'bacpsr') [q[`${k}I`], q[`${k}D`]] = [p[`${k}D`], p[`${k}I`]]; for (const k of ['gira', 'ladea', 'cabg', 'cabl']) q[k] = -p[k]; return q; };
export const mezclaPostura = (a, b, u) => { const r = {}; for (const k in CERO) r[k] = lerp(a[k] ?? CERO[k], b[k] ?? CERO[k], u); return r; };
export const POSES = Object.fromEntries(Object.entries({
  quieto: {}, orgulloso: { aI: 24, aD: 24, cI: 78, cD: 78, bI: -12, bD: -12, sI: 9, sD: 9, cab: -5 },
  guardia: { inclina: 9, gira: -20, bI: 62, cI: 100, aI: 10, bD: 44, cD: 128, aD: 14, pI: 30, rI: 42, pD: -18, rD: 20, sI: 6, sD: 8, cab: 3, cabg: 2 },
  carga: { inclina: 6, gira: -46, bI: 66, cI: 92, aI: 12, bD: -22, cD: 120, aD: 34, pI: 34, rI: 46, pD: -20, rD: 30, sI: 6, sD: 9, cabg: 20 },
  directo: { inclina: 22, gira: 42, bI: 40, cI: 125, aI: 14, bD: 92, cD: 3, aD: 40, pI: 42, rI: 44, pD: -32, rD: 12, sI: 5, sD: 8, cabg: -54 },
  izquierda: { inclina: 16, gira: -48, bI: 92, cI: 2, aI: 44, bD: 44, cD: 128, aD: 14, pI: 40, rI: 42, pD: -28, rD: 14, sI: 6, sD: 8, cabg: 22 },
  agachado: { inclina: 48, gira: -12, bI: 66, cI: 118, aI: 14, bD: 52, cD: 128, aD: 16, pI: 104, rI: 128, pD: 62, rD: 124, sI: 12, sD: 16, cab: -26, cabg: 10 },
  barrida: { inclina: -14, gira: -26, bI: 30, cI: 70, aI: 40, bD: -24, cD: 40, aD: 52, pI: 46, rI: 78, pD: 52, rD: 4, sI: 8, sD: 6, cab: 16, planta: 0 },
  salto: { y: .5, inclina: 22, bI: 96, cI: 62, aI: 52, bD: 86, cD: 66, aD: 52, pI: 112, rI: 124, pD: 88, rD: 122, sI: 14, sD: 16, cab: 8, planta: 0 },
  impacto: { inclina: -26, gira: 30, bI: 40, cI: 50, aI: 42, bD: 20, cD: 40, aD: 50, pI: 22, rI: 22, pD: -14, rD: 18, cab: -34, cabg: 24 },
  vuela: { y: .34, tumba: -56, inclina: 14, bI: 74, cI: 22, aI: 44, bD: 62, cD: 28, aD: 48, pI: 52, rI: 34, pD: 30, rD: 44, cab: 14, planta: 0 },
  tendido: { tumba: -88, inclina: -3, bI: 6, cI: 16, aI: 62, bD: 2, cD: 24, aD: 52, pI: 24, rI: 48, pD: 4, rD: 8, sI: 10, sD: 12, cab: -6, cabg: 24, planta: 0 },
  sentado: { tumba: -24, inclina: 30, bI: -46, cI: 8, aI: 20, bD: -40, cD: 10, aD: 24, pI: 104, rI: 96, pD: 92, rD: 40, sI: 8, sD: 10, cab: 24, planta: 0 },
  rodilla: { inclina: 34, bI: 52, cI: 62, aI: 8, bD: 30, cD: 20, aD: 14, pI: 94, rI: 92, pD: 4, rD: 96, sI: 6, sD: 6, cab: 14, planta: 0 },
  recoge: { inclina: -6, gira: 24, bI: 60, cI: 105, aI: 18, bD: 10, cD: 90, aD: 32, pI: 14, rI: 24, pD: 96, rD: 116, sI: 5, sD: 8, cab: 4, cabg: -20, planta: 0 },
  patada: { inclina: -40, gira: 34, bI: 34, cI: 84, aI: 34, bD: -44, cD: 30, aD: 42, pI: -6, rI: 10, pD: 122, rD: 2, sI: 4, sD: 4, cab: 32, cabg: -28, planta: 0 },
  gana: { aI: 104, bI: 92, cI: 62, aD: 104, bD: 92, cD: 62, sI: 13, sD: 13, rI: 4, rD: 4, cab: -10 },
}).map(([k, v]) => [k, postura(v)]));

const sube = (x) => Math.max(0, x);
/** Andar y correr: f sube 1 en cada ciclo (dos pisadas). */
export function anda(f, k = 1) { const r = { planta: 0, inclina: 3, cab: -1 }; for (const [l, d] of [['I', 0], ['D', Math.PI]]) { const a = f * TAU + d, s = Math.sin(a); r[`p${l}`] = 5 + 25 * k * s; r[`r${l}`] = 7 + 50 * k * sube(Math.cos(a + .4)) ** 1.4 + 8 * sube(s); r[`b${l}`] = -24 * k * s; r[`c${l}`] = 20 - 12 * s; r[`a${l}`] = 9; } r.gira = -8 * Math.sin(f * TAU); r.cabg = 7 * Math.sin(f * TAU); return postura(r); }
export function corre(f, k = 1) { const r = { planta: 0, inclina: 15 * k, cab: -10 }; for (const [l, d] of [['I', 0], ['D', Math.PI]]) { const a = f * TAU + d, s = Math.sin(a); r[`p${l}`] = 16 + 50 * k * s; r[`r${l}`] = 16 + 92 * sube(Math.cos(a + .25)) ** 1.1 + 42 * sube(s) ** 2; r[`b${l}`] = -6 - 52 * k * s; r[`c${l}`] = 92 - 14 * s; r[`a${l}`] = 13; } r.y = .055 * Math.abs(Math.sin(f * TAU)) ** .8; r.gira = -17 * Math.sin(f * TAU); r.cabg = 15 * Math.sin(f * TAU); return postura(r); }
/** En guardia, botando sobre los pies. */
export const enGuardia = (t, k = 1) => { const s = Math.sin(t * 7), c = Math.cos(t * 7); return mezclaPostura(POSES.guardia, postura({ ...POSES.guardia, pI: 38, rI: 56, pD: -12, rD: 34, inclina: 13, bI: 55, bD: 50, gira: -14 }), (.5 + .5 * s) * .8 * k + .06 * c); };
/** Línea de posturas: anima(t, [[segundo, postura o (t) => postura, curva]…]). Va de una a otra justo hasta ese segundo. */
export function anima(t, l) { let i = 0; while (i < l.length - 1 && t >= l[i + 1][0]) i++; const v = (q) => (typeof q === 'function' ? q(t) : typeof q === 'string' ? POSES[q] : q), a = v(l[i][1]); if (i === l.length - 1 || t <= l[0][0]) return a; const dura = l[i + 1][2] ?? .22, t1 = l[i + 1][0]; return t < t1 - dura ? a : mezclaPostura(a, v(l[i + 1][1]), (l[i + 1][3] ?? eio)(clamp((t - t1 + dura) / dura))); }

/** Las articulaciones de una postura. medidas: { hombros, caderas, pierna, cabeza }. Los pies tocan y = 0 (más el despegue). */
export function huesos(p, me = {}) {
  p = { ...CERO, ...p }; const pierna = .245 * (me.pierna ?? 1), hombro = .112 * (me.hombros ?? 1), cadera = .05 * (me.caderas ?? 1), E = {};
  const T = Rx(p.tumba), tr = (k) => mul(T, mul(mul(Ry(p.gira * k), Rx(p.inclina * k)), Rz(p.ladea * k))); let y = 0; E.pelvis = [0, 0, 0]; E.ejes = { pelvis: T, cintura: tr(.4), pecho: tr(1) };
  E.cintura = mas(E.pelvis, por(tr(.25), [0, .1, 0])); E.costillas = mas(E.cintura, por(tr(.7), [0, .085, 0])); E.pecho = mas(E.costillas, por(tr(1), [0, .07, 0])); E.cuello = mas(E.pecho, por(tr(1), [0, .068, 0]));
  const C = E.ejes.cabeza = mul(mul(T, mul(Ry(p.gira * .9 + p.cabg), Rx(p.inclina * .55 + p.cab))), Rz(p.cabl)); E.nuca = mas(E.cuello, por(mul(tr(1), UNO), [0, .034, .004])); E.cabeza = mas(E.nuca, por(C, [0, .066 * (me.cabeza ?? 1), .008])); E.brazo = {}; E.pierna = {};
  for (const [l, s] of [['I', 1], ['D', -1]]) {
    const B = mul(tr(1), mul(Rx(-p[`b${l}`]), Rz(s * p[`a${l}`]))), F = mul(B, Rx(-p[`c${l}`])), h = mas(E.pecho, por(tr(1), [s * hombro, .038, 0])), c = mas(h, por(B, [0, -.158, 0])), m = mas(c, por(F, [0, -.142, 0])); E.brazo[l] = { h, c, m, d: mas(m, por(F, [0, -.05, 0])), F };
    const Q = mul(T, mul(Rx(-p[`p${l}`]), Rz(s * p[`s${l}`]))), S = mul(Q, Rx(p[`r${l}`])), a = mas(E.pelvis, por(T, [s * cadera, -.012, 0])), r = mas(a, por(Q, [0, -pierna, 0])), t = mas(r, por(S, [0, -pierna, 0])); E.pierna[l] = { a, r, t, S };
  }
  // El suelo: baja hasta que algo toca.
  const toca = [[E.pierna.I.t, .036], [E.pierna.D.t, .036], [E.pierna.I.r, .045], [E.pierna.D.r, .045], [E.pelvis, .075], [E.pecho, .062], [E.cabeza, .066 * (me.cabeza ?? 1)], [E.brazo.I.d, .022], [E.brazo.D.d, .022], [E.brazo.I.c, .025], [E.brazo.D.c, .025]];
  if (p.planta > .5) { // los dos pies abajo: se dobla la pierna que sobra
    const { I, D } = E.pierna, q = Math.min(I.t[1], D.t[1]), k = ss((p.planta - .5) * 2); let baja = 0; const mete = (L, suelo) => { const d = [L.t[0] - L.a[0], suelo - L.a[1], L.t[2] - L.a[2]], n = largo(d), m = pierna * 1.998; if (n > m) baja = Math.max(baja, (L.a[1] - suelo) - Math.sqrt(Math.max(.01, m * m - d[0] ** 2 - d[2] ** 2))); };
    mete(I, q); mete(D, q); const suelo = q + baja * k;
    for (const L of [I, D]) { const ob = [L.t[0], lerp(L.t[1], suelo, k), L.t[2]], d = mas(ob, L.a, -1), n = Math.min(largo(d), pierna * 1.999), u = d.map((x) => x / largo(d)), h = Math.sqrt(Math.max(0, pierna ** 2 - (n / 2) ** 2)); let f = por(T, [L === I ? .12 : -.12, 0, 1]); const e = f[0] * u[0] + f[1] * u[1] + f[2] * u[2]; f = mas(f, u, -e); const g = largo(f) || 1; L.r = mas(mas(L.a, u, n / 2), f, h / g); L.t = mas(L.a, u, n); }
  }
  toca[0][0] = E.pierna.I.t; toca[1][0] = E.pierna.D.t; toca[2][0] = E.pierna.I.r; toca[3][0] = E.pierna.D.r;
  y = p.y - Math.min(...toca.map(([v, r]) => v[1] - r));
  const todo = [E.pelvis, E.cintura, E.costillas, E.pecho, E.cuello, E.nuca, E.cabeza, ...['I', 'D'].flatMap((l) => [E.brazo[l].h, E.brazo[l].c, E.brazo[l].m, E.brazo[l].d, E.pierna[l].a, E.pierna[l].r, E.pierna[l].t])]; for (const v of new Set(todo)) v[1] += y;
  // El pie: plano cerca del suelo, caído cuando la pierna se levanta.
  for (const l of ['I', 'D']) { const L = E.pierna[l], alto = ss((L.t[1] - .05) / .16), s = por(L.S, [l === 'I' ? .18 : -.18, -.35, 1]), f = por(T, [l === 'I' ? .22 : -.22, 0, 1]); let d = [0, 1, 2].map((i) => lerp(f[i], s[i], alto)); if (alto < .99) d[1] *= alto; const n = largo(d) || 1; L.pie = d.map((x) => x / n); }
  return E;
}
