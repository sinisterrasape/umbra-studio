// Líneas de viento: pergamino cálido, tinta sepia y un campo de corrientes hecho de miles de trazos finos.
import { H, W, back, clamp, elige, eo, hash, seg } from './base.js';
import { paso } from './gpu.js';
import { E, PL, R, taller } from './taller.js';
import { km, tierras, vista } from './mundo.js';
export * from './base.js';
export * from './taller.js';
export * from './mundo.js';
export const K = taller({
  pal: { papel: '#ddc9a0', tinta: '#3a2c1c', claro: '#f3e6c8', oscuro: '#3a2c1c', rojo: '#b8402c', naranja: '#c8783a', amarillo: '#d8a848', verde: '#7a8450', azul: '#3f6478', morado: '#6a5068', rosa: '#c88a78', marron: '#8a6238', gris: '#a08c68', piel: '#e8c8a0', pelo: '#3a2c1c' },
  ancho: 2.5, borde: 'tinta', mano: .5, relleno: 'plano', trazo: 'plano', volumen: false, fuente: '"IM Fell English", Georgia, serif', titulo: '"Cormorant Garamond", Georgia, serif', peso: 400, pesoTitulo: 700, acabado: [paso.papel(.5, 1), paso.grano(.05, 0), paso.vineta(.35, .4)],
});
export const { forma, linea, en, recorta, camara, capa, pantalla, nitido, texto, mide, objeto, persona, flecha, globo, transicion, color, PAL, cam } = K;
export const empezar = K.empezar, acabar = K.acabar;
/** Campo: fuentes = [{ x, y, gira (+ antihorario), tira (hacia dentro), r }…], base = [vx, vy]. Devuelve f(x, y) → [vx, vy]. */
export const campo = (fuentes = [], base = [1, 0], turb = .5) => (x, y) => { let u = base[0] + turb * Math.sin(y * .0045 + x * .0012), v = base[1] + turb * Math.cos(x * .0038 - y * .002); for (const f of fuentes) { const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy) + 1, k = Math.min(d / (f.r * .18), 1) * Math.exp(-d / (f.r * 1.6)) * 5; u += (dy / d * (f.gira ?? 1) - dx / d * (f.tira ?? .25)) * k; v += (-dx / d * (f.gira ?? 1) - dy / d * (f.tira ?? .25)) * k; } return [u, v]; };
/** Miles de trazos que siguen el campo: viento(campo, { n, largo, color, color2, w, v, u, zona: [x, y, w, h] }). */
export function viento(f, o = {}) { const c = K.c, n = o.n ?? 1500, pasos = o.largo ?? 26, [zx, zy, zw, zh] = o.zona ?? [-60, -60, W + 120, H + 120], u = o.u ?? 1, c1 = K.color(o.color ?? 'marron'), c2 = K.color(o.color2 ?? o.color ?? 'marron'); c.save(); c.lineCap = 'round'; for (let i = 0; i < n * u; i++) { const vida = 2.4 + hash(i) * 2, q = K.t * (o.v ?? 1) / vida + hash(i + 7), ciclo = Math.floor(q), fr = q - ciclo; let x = zx + hash(i + ciclo * 17) * zw, y = zy + hash(i + 3 + ciclo * 29) * zh; const fin = Math.floor(fr * pasos * 2), ini = Math.max(0, fin - pasos); let vel = 0; c.beginPath(); let abre = false; for (let j = 0; j < Math.min(fin, pasos * 2); j++) { const [a, b] = f(x, y), m = Math.hypot(a, b) + .001; vel = m; if (j >= ini) { if (abre) c.lineTo(x, y); else { c.moveTo(x, y); abre = true; } } x += a / m * 7; y += b / m * 7; } const k = Math.sin(fr * Math.PI); c.globalAlpha = (o.alfa ?? .6) * k; c.strokeStyle = vel > 2.4 ? c2 : c1; c.lineWidth = (o.w ?? 1.7) * (vel > 2.4 ? 1.35 : 1); c.stroke(); } c.restore(); }
/** Mapa grabado: tierras con línea de costa repetida. v = vista({…}) de mundo. */
export function mapa(v, o = {}) { K.forma(R(-W, -H, W * 3, H * 3), 'papel', { borde: false }); o.debajo?.(); const t = tierras(v); if (o.costa !== false) for (const [w, a] of [[26, .1], [16, .16], [8, .3]]) K.linea(t, { w, color: 'marron', alfa: a, mano: 0 }); K.forma(t, o.tierra ?? 'claro', { mano: 0, w: 2.5, alfa: o.alfa ?? 1 }); }
/** Ficha de datos de atlas: ficha(x, y, w, 'Título', [['Vientos', '250 km/h'], …], u, filaResaltada). */
export function ficha(x, y, w, tit, filas, u, marca = -1) { if (u <= 0) return; const z = elige(48, 48), h = z * 2.4 + filas.length * z * 1.5; K.en(0, (1 - eo(clamp(u * 2))) * 30, { alfa: clamp(u * 3) }, () => { K.forma(R(x, y, w, h), 'claro', { w: 3 }); K.linea(R(x + 9, y + 9, w - 18, h - 18), { w: 1.5 }); K.texto(tit, x + 34, y + z * 1.45, z * 1.2, { titulo: true }); filas.forEach(([a, b], i) => { const yy = y + z * 2.9 + i * z * 1.5, k = seg(u, .2 + i * .1, .5 + i * .1); if (i === marca) K.forma(R(x + 20, yy - z, w - 40, z * 1.4), 'rojo', { borde: false, alfa: .22 * k }); K.texto(a, x + 34, yy, z * .9, { alfa: k }); K.texto(b, x + w - 34, yy, z * .9, { align: 'right', alfa: k, color: i === marca ? 'rojo' : 'tinta' }); }); }); }
/** Rosa de los vientos. */
export const rosa = (x, y, r, u = 1) => K.en(x, y, { escala: eo(clamp(u)), giro: (1 - eo(clamp(u))) * -60 }, () => { K.linea(E(0, 0, r), { w: 2 }); K.linea(E(0, 0, r * .86), { w: 1.5 }); for (let i = 0; i < 8; i++) K.en(0, 0, { giro: i * 45 }, () => { const l = r * (i % 2 ? .6 : .95); K.forma(PL([[0, -l], [r * .1, -r * .12], [0, 0]]), 'tinta', { w: 1.5 }); K.forma(PL([[0, -l], [-r * .1, -r * .12], [0, 0]]), 'claro', { w: 1.5 }); }); K.texto('N', 0, -r * 1.1, r * .34, { align: 'center', titulo: true }); });
/** Punto con nombre en el mapa. */
export const lugar = (v, ll, s, u = 1, o = {}) => { const [x, y] = v.punto(ll); if (u <= 0) return [x, y]; K.forma(E(x, y, 9 * back(clamp(u))), o.color ?? 'rojo', { w: 2.5 }); K.texto(s, x + (o.dx ?? 20), y + (o.dy ?? 10), o.size ?? elige(40, 40), { italica: true, alfa: clamp(u), borde: 'claro', wb: 6, align: o.align }); return [x, y]; };
