// Taller de ilustración: el mismo dibujo hecho con materiales distintos (tiza, cera, tinta, acuarela, grabado…). Diseño propio.
// taller(cfg) devuelve las herramientas de un estilo; cada estilo.js pone su materia, su paleta, su fondo y sus piezas propias.
import { H, TAU, V, W, anota, azar, clamp, eio, eo, elige, hash, lerp, lienzo, renglones, seg } from './base.js';
import { gpu } from './gpu.js';
import { OBJETOS, figura } from './objetos.js';

// ---------- trazados: { s: [{ p: [[x, y]…], c: cerrado }…] } ----------
export const PL = (pts, cerrado = true) => ({ s: [{ p: pts, c: cerrado }] });
export const LIN = (...pts) => PL(pts, false);
export const E = (x, y, rx, ry = rx, a0 = 0, a1 = TAU) => { const n = Math.max(10, Math.ceil(Math.sqrt(Math.max(rx, ry)) * 3.4 * Math.abs(a1 - a0) / TAU) + 6), todo = Math.abs(a1 - a0) > TAU - .001; return PL(Array.from({ length: todo ? n : n + 1 }, (_, i) => [x + Math.cos(a0 + (a1 - a0) * i / n) * rx, y + Math.sin(a0 + (a1 - a0) * i / n) * ry]), todo); };
export const R = (x, y, w, h, r = 0) => { r = Math.min(r, w / 2, h / 2); if (r <= 0) return PL([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); const e = [[x + w - r, y + r, -1.5708], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1.5708], [x + r, y + r, 3.1416]], n = 5; return PL(e.flatMap(([a, b, g]) => Array.from({ length: n + 1 }, (_, i) => [a + Math.cos(g + i / n * 1.5708) * r, b + Math.sin(g + i / n * 1.5708) * r]))); };
/** Curva suave que pasa por los puntos. */
export const SU = (pts, cerrado = false, n = 8) => { const k = pts.length, q = (i) => (cerrado ? pts[(i + k) % k] : pts[clamp(i, 0, k - 1)]), o = []; for (let i = 0; i < (cerrado ? k : k - 1); i++) { const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((m) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3))); } } if (!cerrado) o.push(pts.at(-1)); return PL(o, cerrado); };
const cacheSvg = new Map();
/** Trazado SVG ('M0 0L…'). */
export const SVG = (d) => { if (cacheSvg.has(d)) return cacheSvg.get(d); const s = d.match(/[Mm][^Mm]*/g).map((q) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', q); const L = e.getTotalLength(), n = Math.max(6, Math.ceil(L / 3)); return { p: Array.from({ length: n + 1 }, (_, i) => { const a = e.getPointAtLength(L * i / n); return [a.x, a.y]; }), c: /[zZ]\s*$/.test(q) }; }); const r = { s }; cacheSvg.set(d, r); return r; };
export const une = (...ps) => ({ s: ps.flatMap((p) => p.s) });
export const mueve = (p, x, y, e = 1, a = 0) => { const c = Math.cos(a) * e, s = Math.sin(a) * e; return { s: p.s.map((q) => ({ c: q.c, p: q.p.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]) })) }; };
export const estrella = (x, y, r, n = 5, dentro = .45, g = -Math.PI / 2) => PL(Array.from({ length: n * 2 }, (_, i) => { const k = i % 2 ? r * dentro : r, a = g + i * Math.PI / n; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }));
export const poli = (x, y, r, n, g = -Math.PI / 2) => PL(Array.from({ length: n }, (_, i) => [x + Math.cos(g + i * TAU / n) * r, y + Math.sin(g + i * TAU / n) * r]));
/** Punto y ángulo a lo largo de un trazado: enRuta(trazado, 0–1) → [x, y, ángulo]. */
export const enRuta = (tr, u) => { const p = tr.s[0].c ? [...tr.s[0].p, tr.s[0].p[0]] : tr.s[0].p, l = []; let L = 0; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); l.push(d); L += d; } let d = clamp(u) * L; for (let i = 0; i < l.length; i++) { if (d <= l[i] || i === l.length - 1) { const f = l[i] ? Math.min(1, d / l[i]) : 0, a = p[i], b = p[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), Math.atan2(b[1] - a[1], b[0] - a[0])]; } d -= l[i]; } return [...p[0], 0]; };

// ---------- color ----------
const rgb = (h) => { if (h.length === 4) h = `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`; const i = parseInt(h.slice(1, 7), 16); return [i >> 16, (i >> 8) & 255, i & 255]; };
export const mezcla = (a, b, k) => { if (a[0] !== '#' || b[0] !== '#') return a; const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(lerp(v, y[i], clamp(k))).toString(16).padStart(2, '0')).join('')}`; };
export const oscuro = (c, k = .25) => mezcla(c, '#000000', k), claro = (c, k = .25) => mezcla(c, '#ffffff', k), alfa = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };

// ---------- materias: azulejos de textura teñidos ----------
const LADO = 512, HECHAS = new Map();
const TEXTURAS = {
  cera(c, q) { c.globalAlpha = .86; c.fillRect(0, 0, LADO, LADO); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { c.globalAlpha = .15 + q() * .75; const x = q() * LADO, y = q() * LADO, l = 1 + q() * 7; c.fillRect(x, y, l, 1 + q() * 1.6); } c.globalAlpha = .5; c.lineWidth = 2.4; for (let i = -40; i < 80; i++) { c.beginPath(); c.moveTo(i * 13 + q() * 6, 0); c.lineTo(i * 13 - 180 + q() * 6, LADO); c.setLineDash([20 + q() * 60, 8 + q() * 40]); c.stroke(); } },
  tiza(c, q) { c.globalAlpha = .8; c.fillRect(0, 0, LADO, LADO); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26000; i++) { c.globalAlpha = q() * .8; c.fillRect(q() * LADO, q() * LADO, 1 + q() * 2, 1 + q() * 2); } },
  lapiz(c, q) { c.globalAlpha = .34; c.fillRect(0, 0, LADO, LADO); c.lineWidth = 1.5; for (let i = -90; i < 190; i++) { const x = i * 5.4; c.globalAlpha = .3 + q() * .55; c.beginPath(); c.moveTo(x + q() * 3, -4); c.lineTo(x - 235 + q() * 5, LADO + 4); c.stroke(); } c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { c.globalAlpha = q() * .6; c.fillRect(q() * LADO, q() * LADO, 1.4, 1.4); } },
  pincel(c, q) { c.fillRect(0, 0, LADO, LADO); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.globalAlpha = .05 + q() * .22; c.fillRect(0, q() * LADO, LADO, .6 + q() * 2); } },
  seco(c, q) { c.fillRect(0, 0, LADO, LADO); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { c.globalAlpha = .3 + q() * .7; c.fillRect(q() * LADO, q() * LADO, 8 + q() * 60, .6 + q() * 1.8); } },
  gouache(c, q) { c.fillRect(0, 0, LADO, LADO); c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 700; i++) { c.globalAlpha = .035; c.fillStyle = q() > .5 ? '#fff' : '#000'; c.beginPath(); c.ellipse(q() * LADO, q() * LADO, 10 + q() * 50, 2 + q() * 6, q() * .6 - .3, 0, 7); c.fill(); } },
  puntos(c) { for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) { c.beginPath(); c.arc(x * 16 + (y % 2) * 8 + 4, y * 8 + 4, 3.1, 0, 7); c.fill(); } },
  puntosFinos(c) { for (let y = 0; y < 64; y++) for (let x = 0; x < 32; x++) { c.beginPath(); c.arc(x * 16 + (y % 2) * 8 + 4, y * 8 + 4, 1.9, 0, 7); c.fill(); } },
  rayas(c) { for (let y = 0; y < LADO; y += 8) c.fillRect(0, y, LADO, 4); },
  rayado(c, q) { c.lineWidth = 2.2; for (let i = -40; i < 104; i++) { c.beginPath(); c.moveTo(i * 8, 0); c.lineTo(i * 8 - 256, LADO); c.globalAlpha = .75 + q() * .25; c.stroke(); } },
  gubia(c, q) { c.fillRect(0, 0, LADO, LADO); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 520; i++) { const x = q() * LADO, y = q() * LADO, l = 16 + q() * 60; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 2.4, x + l, y); c.quadraticCurveTo(x + l / 2, y + 2.4, x, y); c.fill(); } },
  grano(c, q) { c.fillRect(0, 0, LADO, LADO); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 16000; i++) { c.globalAlpha = q() * .5; c.fillRect(q() * LADO, q() * LADO, 1.2, 1.2); } },
  agua(c, q) { c.globalAlpha = .7; c.fillRect(0, 0, LADO, LADO); for (let i = 0; i < 70; i++) { const x = q() * LADO, y = q() * LADO, r = 30 + q() * 90; for (const [dx, dy] of [[0, 0], [LADO, 0], [-LADO, 0], [0, LADO], [0, -LADO]]) { const d = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); d.addColorStop(0, c.fillStyle0); d.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha = .16; c.globalCompositeOperation = i % 3 ? 'source-over' : 'destination-out'; c.fillStyle = d; c.fillRect(0, 0, LADO, LADO); c.restore(); } } },
};
/** Pincel con textura: trama('#c33', 'cera') sirve como fillStyle o strokeStyle. */
export function trama(color, tipo, g) {
  if (!tipo || tipo === 'plano') return color; const k = `${color}|${tipo}`; let q = HECHAS.get(k);
  if (!q) { const c = document.createElement('canvas'); c.width = c.height = LADO; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = color; x.fillStyle0 = color; TEXTURAS[tipo](x, azar(tipo.length * 97)); q = c; HECHAS.set(k, q); }
  return g.createPattern(q, 'repeat');
}

/**
 * cfg: { pal, tinta, ancho (0 = sin contorno), relleno, trazo (materias), mano (temblor en px), vivo (veces por segundo que tiembla, 0 = quieto),
 *        doble (contorno repasado), pincel (contorno de grosor variable), aguada, fuente, titulo, peso, fondo(g, t), acabado: [pasos], figura }
 */
export function taller(cfg) {
  const g = lienzo(), post = cfg.acabado?.length ? gpu(cfg.acabado) : null, encima = lienzo(), PAL = { papel: '#f6f1e7', tinta: '#22201d', claro: '#ffffff', oscuro: '#33302c', rojo: '#d9442f', naranja: '#ee8a3a', amarillo: '#f3c23f', verde: '#5a9e5b', azul: '#3f7fc4', morado: '#8a5fb0', rosa: '#f0a3a8', marron: '#8d5a34', gris: '#a7a5a0', piel: '#f0c6a2', pelo: '#3b2a22', ...cfg.pal }, o0 = { ancho: 4, mano: 0, vivo: 0, relleno: 'plano', trazo: 'plano', figura: 'normal', ...cfg };
  let c = g, k = 1, t = 0, fase = 0; const cam = { x: W / 2, y: H / 2, z: 1, giro: 0 };
  const color = (x) => PAL[x] ?? x ?? PAL.tinta;
  // temblor de la mano: mismo dibujo, misma línea; «vivo» la cambia unas veces por segundo
  const ruido = (n, s) => { const i = Math.floor(n), f = n - i, u = f * f * (3 - 2 * f); return lerp(hash(i + s), hash(i + 1 + s), u) - .5; };
  function mano(tr, extra = 0, m = o0.mano) { if (tr.s.some((q) => !q.p.length)) tr = { s: tr.s.filter((q) => q.p.length) }; if (!m) return tr; const A = m * 2 / k; return { s: tr.s.map((q) => { const p = q.p, sem = Math.round((p[0][0] * 1.7 + p[0][1] * 3.1 + p.length) * 10) % 997 + fase * 31 + extra * 57, o = []; let L = 0; const n = p.length + (q.c ? 0 : -1); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % p.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]) * k, m2 = Math.max(1, Math.round(d / 26)); for (let j = 0; j < m2; j++) { const f = j / m2, l = (L + d * f) * .021; o.push([lerp(a[0], b[0], f) + ruido(l, sem) * A, lerp(a[1], b[1], f) + ruido(l + 90, sem + 13) * A]); } L += d; } if (!q.c) o.push(p.at(-1)); return { p: o, c: q.c }; }) }; }
  function traza(tr, u = 1) { c.beginPath(); for (const q of tr.s) { const p = q.p; if (!p.length) continue; c.moveTo(p[0][0], p[0][1]); if (u >= 1) { for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); if (q.c) c.closePath(); continue; } const r = q.c ? [...p, p[0]] : p; let L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); let d = L * clamp(u); for (let i = 1; i < r.length && d > 0; i++) { const a = r[i - 1], b = r[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = Math.min(1, d / (l || 1)); c.lineTo(lerp(a[0], b[0], f), lerp(a[1], b[1], f)); d -= l; } } }
  const pinta = (col, tipo) => { if (typeof col !== 'string') return col; const p = trama(col, tipo, c); if (typeof p !== 'string') p.setTransform(new DOMMatrix().scale(1 / k * (o0.escala ?? 1))); return p; };
  /** Línea: linea(trazado, { color, w, u: 0–1 dibujado, discontinua: [a, b], materia }). */
  function linea(tr, o = {}) {
    const u = o.u ?? 1, w = (o.w ?? (o0.ancho || 4)) / (o.fija === false ? 1 : k), col = color(o.color ?? 'tinta'), mat = o.materia ?? o0.trazo; if (u <= 0) return; c.save(); c.lineJoin = c.lineCap = o.punta ?? 'round'; if (o.alfa !== undefined) c.globalAlpha *= o.alfa; if (o.discontinua) c.setLineDash(o.discontinua.map((x) => x / k)); if (o.punta === 'recta') { c.lineCap = 'butt'; c.lineJoin = 'miter'; }
    c.strokeStyle = pinta(col, mat); const q = mano(tr, 0, o.mano);
    if (o0.pincel && !o.discontinua && o.pincel !== false) { c.fillStyle = c.strokeStyle; for (const s of q.s) { const p = s.c ? [...s.p, s.p[0]] : s.p, n = Math.max(2, Math.ceil(p.length * clamp(u))); c.beginPath(); const A = [], B = []; let L = 0; for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; L += d * k / 2; const e = s.c ? 1 : Math.sin(Math.PI * clamp(.12 + .88 * i / (p.length - 1) * .94)), v = w * .5 * (.35 + .65 * e) * (.72 + .8 * (ruido(L * .012, p.length) + .5)) * o0.pincel, nx = -(b[1] - a[1]) / d * v, ny = (b[0] - a[0]) / d * v; A.push([p[i][0] + nx, p[i][1] + ny]); B.push([p[i][0] - nx, p[i][1] - ny]); } [...A, ...B.reverse()].forEach((z, i) => (i ? c.lineTo(...z) : c.moveTo(...z))); c.closePath(); c.fill(); } }
    else { c.lineWidth = w; traza(q, u); c.stroke(); if (o0.doble && o.doble !== false) { c.lineWidth = w * .7; c.globalAlpha *= .7; traza(mano(tr, 1, o.mano), u); c.stroke(); } } c.restore();
  }
  /** Forma rellena con su contorno: forma(trazado, 'rojo' | '#c33', { borde: color | false, w, u, materia, sombra: true, luz: true }). */
  function forma(tr, col, o = {}) {
    const u = o.u ?? 1; if (u <= 0) return; col = color(col); const q = mano(tr), f = clamp((u - .45) / .55); c.save(); if (o.alfa !== undefined) c.globalAlpha *= o.alfa;
    if (f > 0 && col !== 'nada') { c.save(); c.globalAlpha *= f; const mat = o.materia ?? o0.relleno;
      if (o0.sombra && o.sombra !== false) { c.shadowColor = o0.sombra.color; c.shadowBlur = o0.sombra.blur; c.shadowOffsetX = o0.sombra.x; c.shadowOffsetY = o0.sombra.y; }
      if (o0.base) { c.save(); c.globalAlpha *= o0.base; c.fillStyle = col; traza(q); c.fill('evenodd'); c.restore(); }
      c.fillStyle = pinta(col, mat); traza(q); c.fill('evenodd'); c.shadowColor = 'transparent';
      if (o0.aguada) { traza(q); c.clip('evenodd'); c.globalAlpha *= .4; c.lineWidth = 16 / k; c.strokeStyle = oscuro(col, .35); traza(q); c.stroke(); c.globalAlpha *= .8; c.lineWidth = 6 / k; c.stroke(); }
      if ((o0.volumen || o.volumen) && o.volumen !== false) { traza(q); c.clip('evenodd'); const xs = q.s.flatMap((s) => s.p.map((p) => p[0])), ys = q.s.flatMap((s) => s.p.map((p) => p[1])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), v = o.volumen ?? o0.volumen, mo = o0.sombreado; c.translate((x1 - x0) * -.16, (y1 - y0) * -.12); c.fillStyle = mo ? pinta(color(mo.color ?? 'tinta'), mo.materia) : oscuro(col, typeof v === 'number' ? v : .18); c.beginPath(); c.rect(x0 - (x1 - x0), y0 - (y1 - y0), (x1 - x0) * 3, (y1 - y0) * 3); for (const s of q.s) { s.p.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); } if (mo) c.globalAlpha *= mo.alfa ?? 1; c.fill('evenodd'); }
      c.restore(); }
    c.restore(); if (o.borde !== false && (o0.ancho || o.borde)) linea(tr, { color: o.borde ?? o0.borde ?? 'tinta', w: o.w, u: clamp(u / .6), alfa: o.alfa });
  }
  /** Dibuja en otro sitio, tamaño o giro: en(x, y, { escala, giro (grados), espejo, alfa }, () => …). */
  function en(x, y, o, fn) { const e = o.escala ?? 1; if (e <= 0) return; c.save(); c.translate(x, y); if (o.giro) c.rotate(o.giro * Math.PI / 180); c.scale(e * (o.espejo ? -1 : 1), e * (o.aplasta ?? 1)); if (o.alfa !== undefined) c.globalAlpha *= clamp(o.alfa); const a = k; k *= e; fn(); k = a; c.restore(); }
  function recorta(tr, fn) { c.save(); traza(tr); c.clip('evenodd'); fn(); c.restore(); }
  /** Cámara del mundo: { x, y: centro, z: aumento, giro }. lejos = 1 sigue a la cámara; menos = plano de fondo. */
  function camara(o = {}, lejos = 1) { Object.assign(cam, { x: W / 2, y: H / 2, z: 1, giro: 0 }, o); capa(lejos); }
  function capa(lejos = 1) { const z = 1 + (cam.z - 1) * lejos; k = z; c.setTransform(1, 0, 0, 1, 0, 0); c.translate(W / 2, H / 2); if (cam.giro) c.rotate(cam.giro * Math.PI / 180); c.scale(z, z); c.translate(-W / 2 - (cam.x - W / 2) * lejos, -H / 2 - (cam.y - H / 2) * lejos); }
  /** Dibuja fijo en la pantalla (rótulos, marcos), sin cámara. */
  function pantalla(fn) { c.save(); const a = k; k = 1; c.setTransform(1, 0, 0, 1, 0, 0); fn(); k = a; c.restore(); }
  /** Como pantalla, pero por encima del acabado: nítido. */
  function nitido(fn) { const a = c, b = k; c = encima; k = 1; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); fn(); c.restore(); c = a; k = b; }
  /** Texto: texto('Hola', x, y, 60, { color, align, max, u, font, peso, borde, wb, giro, tracking }). */
  function texto(s, x, y, size = 48, o = {}) {
    const u = o.u ?? 1; if (u <= 0 || s === '' || s == null) return { ancho: 0, alto: 0 }; c.save(); c.translate(x, y); if (o.giro) c.rotate(o.giro * Math.PI / 180); if (o.alfa !== undefined) c.globalAlpha *= o.alfa; c.font = `${o.italica ? 'italic ' : ''}${o.peso ?? (o.titulo ? o0.pesoTitulo : o0.peso) ?? 400} ${size}px ${o.font ?? (o.titulo ? o0.titulo : o0.fuente) ?? o0.fuente}`; c.letterSpacing = `${o.tracking ?? 0}px`; c.textAlign = o.align ?? 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const ls = renglones(c, String(s), o.max), alto = o.alto ?? size * 1.14; let an = 0, ultimo = 0; ls.forEach((l, i) => { const w = ultimo = c.measureText(l).width, x0 = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0, q = clamp(u * ls.length - i); an = Math.max(an, w); if (q <= 0) return; c.save(); c.translate(0, i * alto); if (q < 1) { c.beginPath(); c.rect(x0 - 16, -size * 1.3, (w + 32) * q, size * 1.9); c.clip(); }
      if (o.sombra) { c.fillStyle = color(o.sombra === true ? 'tinta' : o.sombra); c.fillText(l, o.sx ?? size * .06, o.sy ?? size * .06); } if (o.borde) { c.strokeStyle = color(o.borde); c.lineWidth = o.wb ?? size * .16; c.strokeText(l, 0, 0); } if (o.color !== 'nada') { c.fillStyle = pinta(color(o.color ?? 'tinta'), o.materia ?? o0.letra ?? 'plano'); c.fillText(l, 0, 0); } if (!o.libre && (c === g || c === encima)) anota(c, l, w, size, o.align); c.restore(); }); c.restore(); return { ancho: an, alto: ls.length * alto, ultimo };
  }
  const mide = (s, size, o = {}) => { c.save(); c.font = `${o.peso ?? (o.titulo ? o0.pesoTitulo : o0.peso) ?? 400} ${size}px ${o.font ?? (o.titulo ? o0.titulo : o0.fuente) ?? o0.fuente}`; c.letterSpacing = `${o.tracking ?? 0}px`; const w = c.measureText(s).width; c.restore(); return w; };
  const K = { g, PAL, cam, cfg: o0, color, linea, forma, en, recorta, camara, capa, pantalla, nitido, texto, mide, mano, get c() { return c; }, get k() { return k; }, get t() { return t; }, get fase() { return fase; } };
  /** Objeto hecho: objeto('casa', x, y, alto, { color, color2, giro, espejo, u, t }). x, y = centro de la base. */
  K.objeto = (n, x, y, alto = 200, o = {}) => { const f = OBJETOS[n]; if (!f) throw new Error(`No hay objeto «${n}». Hay: ${Object.keys(OBJETOS).join(', ')}`); const u = o.u ?? 1; if (u <= 0) return; en(x, y, { escala: alto / 100, giro: o.giro, espejo: o.espejo, alfa: o.alfa }, () => f(K, { t, ...o })); };
  /** Persona: persona(x, y, alto, { pose, cara, ropa, pantalon, pelo, colorPelo, piel, anda: t*6, espejo, lleva: () => … }). x, y = pies. */
  K.persona = (x, y, alto = 400, o = {}) => en(x, y, { escala: alto / 100, giro: o.giro, espejo: o.espejo, alfa: o.alfa }, () => figura(K, { t, tipo: o0.figura, ...o }));
  /** Flecha de a hacia b (curva: desvío en px). */
  K.flecha = (a, b, o = {}) => { const cv = o.curva ?? 0, m = [(a[0] + b[0]) / 2 - (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * cv, (a[1] + b[1]) / 2 + (b[0] - a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * cv], tr = cv ? SU([a, m, b], false, 12) : LIN(a, b), u = o.u ?? 1; linea(tr, { ...o, u }); if (u > .85) { const [x, y, n] = enRuta(tr, 1), l = (o.punto ?? (o.w ?? o0.ancho ?? 4) * 4.5 + 6) / k; linea(LIN([x - Math.cos(n - .5) * l, y - Math.sin(n - .5) * l], [x, y], [x - Math.cos(n + .5) * l, y - Math.sin(n + .5) * l]), { ...o, u: 1, discontinua: null }); } };
  /** Globo de diálogo con texto. punta = [x, y] de quien habla. */
  K.globo = (s, x, y, size, o = {}) => { const u = o.u ?? 1; if (u <= 0) return; const w = Math.min(o.max ?? 600, mide(s, size, o)), n = 40, pad = size * .8; c.save(); c.font = `${o.peso ?? o0.peso ?? 400} ${size}px ${o.font ?? o0.fuente}`; const ls = renglones(c, s, o.max ?? 600).length; c.restore(); const h = ls * size * 1.14 + pad * 1.4, rx = w / 2 + pad * 1.3, ry = h / 2 + 4, p = o.punta ?? [x, y + ry * 1.6]; en(x, y, { escala: .6 + .4 * eo(u), alfa: u * 2 }, () => { const a = Math.atan2(p[1] - y, p[0] - x), pts = Array.from({ length: n }, (_, i) => { const b = a + TAU * i / n; return i === 0 ? [p[0] - x, p[1] - y] : [Math.sign(Math.cos(b)) * Math.pow(Math.abs(Math.cos(b)), .75) * rx, Math.sign(Math.sin(b)) * Math.pow(Math.abs(Math.sin(b)), .75) * ry]; }); forma(PL(pts), o.fondo ?? 'claro', { borde: o.borde }); texto(s, 0, -h / 2 + pad * .7 + size * .82, size, { align: 'center', max: o.max ?? 600, color: o.color ?? 'tinta', ...o, u: 1, alfa: 1 }); }); };
  /** Tapa la pantalla para cambiar de escena: transicion(u 0→1, 'iris' | 'barrido' | 'fundido' | 'bandas', color). A la mitad está tapada entera. */
  K.transicion = (u, tipo = 'fundido', col = 'tinta') => { if (u <= 0 || u >= 1) return; const v = 1 - Math.abs(u * 2 - 1), e = eio(v); pantalla(() => { c.fillStyle = color(col); if (tipo === 'fundido') { c.globalAlpha = e; c.fillRect(0, 0, W, H); } else if (tipo === 'iris') { c.beginPath(); c.rect(0, 0, W, H); c.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * (1 - e) + .01, 0, TAU, true); c.fill(); } else if (tipo === 'bandas') { for (let i = 0; i < 10; i++) { const w = W * clamp(e * 1.6 - i * .06); c.fillRect(i % 2 ? W - w : 0, H * i / 10, w, H / 10 + 1); } } else { const w = W * e; c.fillRect(u < .5 ? 0 : W - w, 0, w, H); } }); };
  /** Dibuja en otro lienzo con las mismas funciones (origen opcional [x, y]). */
  K.dibujaEn = (g2, fn, [ox, oy] = [0, 0]) => { const a = c, b = k; c = g2; k = 1; g2.save(); g2.translate(ox, oy); g2.lineJoin = g2.lineCap = 'round'; try { fn(); } finally { g2.restore(); c = a; k = b; } };
  K.empezar = (s) => { t = s; fase = o0.vivo ? Math.floor(s * o0.vivo) % 4 : 0; c = g; k = 1; Object.assign(cam, { x: W / 2, y: H / 2, z: 1, giro: 0 }); for (const x of [g, encima]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.setLineDash([]); } encima.clearRect(0, 0, W, H); if (cfg.fondo) cfg.fondo(g, s, K); else { g.fillStyle = PAL.papel; g.fillRect(0, 0, W, H); } };
  K.acabar = (s) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; k = 1; c = g; cfg.marco?.(g, s, K); post?.pintar(g.canvas, s, K.q); };
  return K;
}
/** Guarda en un lienzo aparte algo que no cambia (fondos con mucho detalle): fijo(g, 'clave', (c) => …). */
const FIJOS = new Map();
export function fijo(g, clave, fn) { let c = FIJOS.get(clave); if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; fn(c.getContext('2d')); FIJOS.set(clave, c); } g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); g.restore(); }
