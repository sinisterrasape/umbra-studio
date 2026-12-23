// Derivado de código MIT de terceros (operario, tubos, cinta, placas): ver LICENCIA-MIT.txt. Reescrito para lienzo 2D.
// Coordenadas del «mundo» de la fábrica: cámara cam = { x, y, z } (centro y zoom). Todo se dibuja en orden: lo último queda delante.
import { H, TAU, W, anota, clamp, eo, lienzo, lerp, renglones, seg } from './base.js';
export const g = lienzo();
export const C = { papel: '#F2ECE0', papelO: '#E3D9C7', sombra: '#DCCFB8', tinta: '#1D2030', fondo: '#24345A', fondoC: '#2F4270', fondoO: '#1C2A4A', pared: '#FBF7EE', paredO: '#EFE7D7', rosa: '#EE9F87', rosaO: '#C8735C', rosaC: '#F8CBBA', rojo: '#E04A2F', rojoO: '#AC321F', sol: '#F3B23A', solO: '#C98A1E', solC: '#FAD98E', verde: '#2E8D87', verdeO: '#1D625E', verdeC: '#A3D5CE', crema: '#FFFBF3', piel: '#F2D3BE', goma: '#4A4D5C' };
const REG = { rojo: [1.6, .8], sol: [-1.2, 1.3], verde: [1, -1.2], rosa: [-.8, -.6] }, PLACA = {}; for (const [k, v] of Object.entries(C)) { const p = Object.keys(REG).find((s) => k.startsWith(s)); if (p) PLACA[v] = REG[p]; }
export const FUENTE = '"Big Shoulders Display", Impact, "Segoe UI", sans-serif', FUENTE2 = '"IBM Plex Sans", "Segoe UI", sans-serif';
let KS = 1;
export const cam = { x: W / 2, y: H / 2, z: 1 };
export function camara(c) { Object.assign(cam, c); KS = Math.pow(cam.z, -.4); g.setTransform(cam.z, 0, 0, cam.z, W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z); }
export function empezar() { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = C.papel; g.fillRect(0, 0, W, H); camara({ x: W / 2, y: H / 2, z: 1 }); }
let grano;
export function acabar() { // textura de papel muy leve, fija en pantalla
  if (!grano) { grano = document.createElement('canvas'); grano.width = grano.height = 256; const c = grano.getContext('2d'), d = c.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const n = Math.sin(i * 12.9898) * 43758.5453, v = 228 + (n - Math.floor(n)) * 27; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; g.fillStyle = g.createPattern(grano, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
}
/** Mueve, gira o escala lo que dibuje fn. */
export function en(x, y, o, fn) { if (typeof o === 'function') { fn = o; o = {}; } g.save(); g.translate(x, y); if (o.giro) g.rotate(o.giro * Math.PI / 180); if (o.escala || o.espejo) g.scale((o.escala ?? 1) * (o.espejo ? -1 : 1), o.escala ?? 1); if (o.alfa != null) g.globalAlpha *= o.alfa; fn(); g.restore(); }

// ---------- formas: devuelven un trazado para «forma», «sombra» y «recortar» ----------
export const R = (x, y, w, h, r = 0) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
export const E = (x, y, rx, ry = rx) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, TAU); return p; };
export const PL = (pts, cerrar = true) => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); if (cerrar) p.closePath(); return p; };
export const SVG = (d) => new Path2D(d);
export function forma(p, color, trazo = 3) { if (color) { const [a, b] = PLACA[color] ?? [0, 0]; g.save(); g.translate(a, b); g.fillStyle = color; g.fill(p); g.restore(); } if (trazo) { g.lineWidth = trazo * KS; g.strokeStyle = C.tinta; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } }
export function sombra(p, dx = 16, dy = 12, color = C.sombra) { g.save(); g.translate(dx, dy); g.fillStyle = color; g.fill(p); g.restore(); }
export function recortar(p, fn) { g.save(); g.clip(p); fn(); g.restore(); }
/** Línea por puntos; o.u (0–1) la dibuja poco a poco, o.discontinua = [8, 8]. */
export function linea(pts, w = 3, color = C.tinta, o = {}) { g.save(); g.lineWidth = o.fija ? w : w * KS; g.strokeStyle = color; g.lineJoin = g.lineCap = 'round'; const u = o.u ?? 1; if (u <= 0) { g.restore(); return; } if (o.discontinua) g.setLineDash(o.discontinua); else if (u < 1) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); g.setLineDash([L * u, L + 9]); } g.stroke(PL(pts, false)); g.restore(); }

// ---------- texto ----------
export function texto(s, x, y, size, o = {}) {
  g.save(); g.font = `${o.peso ?? 900} ${size}px ${o.font ?? FUENTE}`; g.letterSpacing = `${o.tracking ?? 0}px`; g.textAlign = o.align ?? 'left'; g.fillStyle = o.color ?? C.tinta; let ancho = 0;
  renglones(g, s, o.max).forEach((l, i) => { const w = g.measureText(l).width; ancho = Math.max(ancho, w); g.fillText(l, x, y + i * size * 1.02); g.save(); g.translate(x, y + i * size * 1.02); anota(g, l, w, size, o.align); g.restore(); }); g.restore(); return ancho;
}
export function anchoTexto(s, size, o = {}) { g.save(); g.font = `${o.peso ?? 900} ${size}px ${o.font ?? FUENTE}`; g.letterSpacing = `${o.tracking ?? 0}px`; const w = g.measureText(s).width; g.restore(); return w; }
/** Placa de estación: número en círculo + rótulo. Devuelve su ancho. */
export function placa(x, y, s, o = {}) {
  const size = o.size ?? 42, h = size * 1.45, w = anchoTexto(s, size, { tracking: 1 }) + size, x0 = x + (o.num ? h * 1.12 : 0);
  if (o.num) { forma(E(x + h / 2, y + h / 2, h / 2), C.sol, 2.8); texto(String(o.num), x + h / 2, y + h / 2 + size * .34, size, { align: 'center' }); }
  sombra(R(x0, y, w, h, 4), 7, 6, o.sombra ?? C.sombra); forma(R(x0, y, w, h, 4), o.color ?? C.crema, 2.8); texto(s, x0 + size / 2, y + h / 2 + size * .35, size, { tracking: 1, color: o.tinta }); return x0 - x + w;
}
/** Cartel colgante grande. */
export function cartel(x, y, w, titulo, o = {}) {
  const size = o.size ?? 120, h = (o.alto ?? size * 1.5) + (o.sub ? size * .5 : 0); for (const k of [.12, .88]) linea([[x + w * k, y - (o.cadena ?? 60)], [x + w * k, y]], 4); sombra(R(x, y, w, h, 8)); forma(R(x, y, w, h, 8), C.crema, 4);
  for (const [a, b] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) forma(E(x + a, y + b, 4), C.tinta, 0); let s = size; while (anchoTexto(titulo, s) > w - 70 && s > 20) s -= 2;
  texto(titulo, x + w / 2, y + size * 1.08, s, { align: 'center', color: o.color ?? C.tinta }); if (o.sub) { forma(R(x + 26, y + size * 1.32, w - 52, size * .48, 3), C.sol, 2.5); let q = size * .3; while (anchoTexto(o.sub, q, { font: FUENTE2, peso: 600 }) > w - 90 && q > 12) q--; texto(o.sub, x + w / 2, y + size * 1.32 + size * .24 + q * .35, q, { align: 'center', font: FUENTE2, peso: 600 }); }
}
/** Llamada: punto sobre la pieza → línea en ángulo → texto. */
export function llamada(px, py, x, y, s, o = {}) { const a = o.a ?? 1; if (a <= 0) return; forma(E(px, py, 7), C.tinta, 0); linea([[px, py], [px, y], [x, y]], 3, C.tinta, { u: eo(seg(a, 0, .6)) }); if (a > .55) { const izq = x < px; texto(s, x + (izq ? -14 : 14), y + (o.size ?? 40) * .34, o.size ?? 40, { align: izq ? 'right' : 'left', tracking: 1, color: o.color }); } }

// ---------- piezas de fábrica ----------
export function tubo(pts, w, color = C.rosa, claro = C.rosaC, o = {}) { const p = curva(pts, o.radio ?? 40); g.save(); g.lineJoin = 'round'; g.lineCap = o.punta ?? 'butt'; for (const [a, c, dx] of [[w + 6 * KS, C.tinta, 0], [w, color, 0]]) { g.lineWidth = a; g.strokeStyle = c; g.stroke(p); } g.lineWidth = w * .16; g.strokeStyle = claro; g.translate(-w * .2, -w * .2); g.stroke(p); g.restore(); }
function curva(pts, r) { const p = new Path2D(); p.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) p.arcTo(...pts[i], ...pts[i + 1], r); p.lineTo(...pts.at(-1)); return p; }
/** Punto a lo largo de una ruta (0–1): [x, y, ángulo en grados]. Para mover cosas por tubos y cintas. */
export function ruta(pts, u) { const L = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])); let d = clamp(u) * L.reduce((a, b) => a + b, 0), i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; const a = pts[i], b = pts[i + 1], k = d / (L[i] || 1); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI]; }
/** Cinta transportadora de a a b con rodillos que giran (avance = píxeles recorridos). */
export function cinta(a, b, avance = 0, o = {}) { const k = o.k ?? 1, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; g.save(); g.lineCap = 'round'; for (const [w, c] of [[30 * k + 6 * KS, C.tinta], [30 * k, C.goma]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } for (let s = 14 * k; s < L; s += 40 * k) { const x = a[0] + u[0] * s, y = a[1] + u[1] * s, an = avance / (9 * k); forma(E(x, y, 9 * k), C.paredO, 2); linea([[x, y], [x + Math.cos(an) * 7 * k, y + Math.sin(an) * 7 * k]], 2); } g.restore(); }
export function caballete(x, arriba, suelo, ancho = 30) { linea([[x - ancho, suelo], [x, arriba], [x + ancho, suelo]], 6); linea([[x - ancho * .55, lerp(arriba, suelo, .55)], [x + ancho * .55, lerp(arriba, suelo, .55)]], 4); }
export function engranaje(x, y, r, dientes, giro, color = C.sol) { const p = []; for (let i = 0; i < dientes; i++) for (const [q, a] of [[.84, -.3], [1, -.17], [1, .17], [.84, .3]]) { const f = giro * Math.PI / 180 + (i + a) * TAU / dientes; p.push([x + Math.cos(f) * r * q, y + Math.sin(f) * r * q]); } forma(PL(p), color, 3); forma(E(x, y, r * .44), C.pared, 2.6); for (let i = 0; i < 3; i++) { const f = giro * Math.PI / 180 + i * TAU / 3; linea([[x, y], [x + Math.cos(f) * r * .42, y + Math.sin(f) * r * .42]], 4); } forma(E(x, y, r * .13), C.tinta, 0); }
export function indicador(x, y, r, v) { forma(E(x, y, r), C.crema, 3); g.save(); g.lineWidth = r * .16; g.strokeStyle = C.rojo; g.beginPath(); g.arc(x, y, r * .74, -.6, .5); g.stroke(); g.restore(); const a = (-210 + 240 * clamp(v)) * Math.PI / 180; linea([[x, y], [x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72]], 3.4); forma(E(x, y, r * .1), C.tinta, 0); }
export function lampara(x, y0, y1, encendida = 1) { linea([[x, y0], [x, y1 - 14]], 2.4); if (encendida) { g.save(); g.globalAlpha *= .22 * encendida; g.fillStyle = C.solC; g.fill(PL([[x - 20, y1], [x - 120, y1 + 260], [x + 120, y1 + 260], [x + 20, y1]])); g.restore(); } forma(SVG(`M${x - 24} ${y1}Q${x - 24} ${y1 - 18} ${x} ${y1 - 18}Q${x + 24} ${y1 - 18} ${x + 24} ${y1}Z`), C.sol, 2.6); forma(E(x, y1 + 3, 7), C.solC, 2); }
/** Forjado entre plantas. */
export function forjado(x, y, w, h = 30) { forma(R(x, y, w, h), C.rosa, 3); for (let i = x + 20; i < x + w; i += 52) forma(E(i, y + h * .42, 3), C.tinta, 0); }
/** Sala con marco de color. Devuelve el interior { x, y, w, h, suelo }. */
export function sala(x, y, w, h, marco = C.sol, o = {}) { sombra(R(x, y, w, h, 4), 16, 12, o.sombra ?? C.fondoO); forma(R(x, y, w, h, 4), marco, 3.4); forma(R(x + 16, y + 16, w - 32, h - 32), C.pared, 2.4); forma(R(x + 16, y + h - 42, w - 32, 26), C.paredO, 2.4); return { x: x + 16, y: y + 16, w: w - 32, h: h - 58, suelo: y + h - 42 }; }
export function caja(x, y, w, h, color = C.sol, o = {}) { forma(R(x - w / 2, y - h, w, h, 4), color, 3); if (o.cinta !== false) { linea([[x, y - h], [x, y - h * .55]], 5, C.tinta); } if (o.texto) texto(o.texto, x, y - h * .18, Math.min(h * .36, w * .3), { align: 'center', color: o.tinta }); }
/** Operario con los pies en (x, y), de unos 72 de alto × s. Brazos [hombro, codo] en grados: 0 cuelga, 90 al frente, 180 arriba. */
export function operario(x, y, o = {}) {
  const s = o.s ?? 1.6, bata = o.bata ?? C.crema, an = o.anda ?? 0; // anda: fase de los pasos en radianes
  en(x, y, { giro: o.inclina ?? 0 }, () => { g.scale(s * (o.espejo ? -1 : 1), s); const k0 = KS; KS = 1 / Math.sqrt(s) * k0;
    const brazo = (lado, [a, b = 0]) => { const f = Math.PI / 180, sx = lado * 7, sy = -47, ex = sx + Math.sin(a * f) * 13, ey = sy + Math.cos(a * f) * 13, hx = ex + Math.sin((a + b) * f) * 12, hy = ey + Math.cos((a + b) * f) * 12; linea([[sx, sy], [ex, ey], [hx, hy]], 9, C.tinta, { fija: 1 }); linea([[sx, sy], [ex, ey], [hx, hy]], 5, bata, { fija: 1 }); forma(E(hx, hy, 3.6), C.piel, 1.8); return [hx, hy]; };
    brazo(-1, o.atras ?? [-12, 10]); const p = o.anda != null ? Math.sin(an) * 9 : 2, q = o.anda != null ? Math.max(0, Math.cos(an)) * 4 : 0, q2 = o.anda != null ? Math.max(0, -Math.cos(an)) * 4 : 0;
    linea([[-4, -24], [-4 - p, -q]], 6, C.tinta, { fija: 1 }); linea([[4, -24], [4 + p, -q2]], 6, C.tinta, { fija: 1 }); linea([[-5 - p, -q], [1 - p, -q]], 4.5, C.tinta, { fija: 1 }); linea([[3 + p, -q2], [10 + p, -q2]], 4.5, C.tinta, { fija: 1 });
    forma(SVG('M-8 -51Q0 -54 8 -51L12 -21Q0 -18 -12 -21Z'), bata, 2.2); forma(E(0, -60, 7.8), C.piel, 2.2); forma(SVG('M-9 -61Q-9 -71 0 -71Q9 -71 9 -61L13 -61'), o.casco ?? C.rojo, 2); forma(E(3.4, -58.5, 1.1), C.tinta, 0);
    const m = brazo(1, o.delante ?? [35, 40]); if (o.lleva) en(m[0], m[1], o.lleva); KS = k0; });
}
export function humo(x, y, t, o = {}) { for (let i = 0; i < 4; i++) { const u = ((t * (o.ritmo ?? .5) + i / 4) % 1 + 1) % 1; g.save(); g.globalAlpha *= (1 - u) * .8; forma(E(x + Math.sin(u * 5 + i) * 14, y - u * (o.alto ?? 120), 9 + u * 24), o.color ?? C.pared, 2); g.restore(); } }
