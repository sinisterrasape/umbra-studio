// Lo común a todos los estilos de la biblioteca: formato, tiempos de la voz, curvas, texto y subtítulos.
const D = await (await fetch('/datos.json')).json();
export const FORMATO = D.formato, V = D.formato === 'vertical', CALIDAD = D.calidad;
export const W = V ? 1080 : 1920, H = V ? 1920 : 1080, FPS = D.fps, TAU = Math.PI * 2;
/** Valor según el formato: elige(horizontal, vertical). */
export const elige = (h, v) => (V ? v : h);
/** Zona de los subtítulos (los pone el motor) y margen: nada importante fuera de «LIBRE». */
export const SUB = V ? { x: 60, y: 1380, w: 960, h: 200 } : { x: 260, y: 920, w: 1400, h: 120 };
export const LIBRE = V ? { x: 60, y: 150, w: 960, h: 1210 } : { x: 80, y: 60, w: 1760, h: 840 };

// ---------- tiempos reales de la voz ----------
const limpia = (s) => s.normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** T[i].inicio, T[i].fin, T[i].texto, T.length, T.duracion y T.palabra(i, 'mil', n) = segundo en que se dice. */
export const T = D.tiempos.lineas.map((l) => ({ ...l }));
T.duracion = D.tiempos.duracion;
T.palabra = (i, texto, n = 0) => {
  const v = (T[i]?.palabras ?? []).filter((p) => limpia(p[2]) === limpia(texto));
  if (v.length <= n) throw new Error(`La línea ${i} no dice «${texto}» (${n + 1}ª vez): ${T[i]?.texto}`);
  return v[n][0];
};

// ---------- curvas ----------
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
/** 0→1 entre los segundos a y b. */
export const seg = (t, a, b) => (b <= a ? +(t >= b) : clamp((t - a) / (b - a)));
export const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const eo = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const ei = (t) => Math.pow(clamp(t), 3);
export const eio = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const back = (t, s = 1.7) => { t = clamp(t) - 1; return 1 + t * t * ((s + 1) * t + s); };
export const hash = (n) => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
/** Azar repetible: const r = azar(7); r() → 0–1. */
export const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Valor (número o lista de números) con paradas: claves(t, [[0, 1], [2.5, 4]], curva). Quieto antes, después y entre valores iguales. */
export function claves(t, k, curva = eio) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) {
    const u = curva(seg(t, k[i - 1][0], k[i][0])), a = k[i - 1][1], b = k[i][1];
    return Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], u)) : lerp(a, b, u);
  }
  return k.at(-1)[1];
}

// ---------- lienzo y texto ----------
/** Lienzo del tamaño del vídeo, encima de los anteriores. */
export function lienzo() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; document.getElementById('escena').append(c);
  return c.getContext('2d');
}
/** Textos dibujados en este fotograma: el motor avisa si alguno se sale o pisa los subtítulos. */
export const TEXTOS = [];
export function anota(g, texto, ancho, alto, align = 'left', x0 = 0, y0 = 0) {
  const m = g.getTransform(), x = x0 + (align === 'center' ? -ancho / 2 : align === 'right' || align === 'end' ? -ancho : 0);
  const p = [[x, y0 - alto * 0.75], [x + ancho, y0 - alto * 0.75], [x, y0 + alto * 0.2], [x + ancho, y0 + alto * 0.2]].map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  TEXTOS.push({ texto: String(texto), x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
}
export function renglones(g, s, max) {
  if (!max) return String(s).split('\n');
  return String(s).split('\n').flatMap((l) => l.split(' ').reduce((r, w) => { const y = r.at(-1); if (y && g.measureText(`${y} ${w}`).width > max) r.push(w); else r[r.length - 1] = y ? `${y} ${w}` : w; return r; }, ['']));
}
/**
 * Texto en píxeles de pantalla. o: { size, font, peso, color, align, max (ancho: parte en renglones), alto (entre renglones),
 * u (0–1, se revela de izquierda a derecha), halo (color), hw (grosor del halo), tracking, alfa }. Devuelve { ancho, alto }.
 */
export function rotular(g, s, x, y, o = {}) {
  const size = o.size ?? 40, u = o.u ?? 1; if (u <= 0 || !s) return { ancho: 0, alto: 0 };
  g.save(); g.setTransform(1, 0, 0, 1, x, y); if (o.giro) g.rotate(o.giro);
  g.globalAlpha *= o.alfa ?? 1; g.font = `${o.peso ?? 600} ${size}px ${o.font ?? 'Inter, "Segoe UI", sans-serif'}`; g.letterSpacing = `${o.tracking ?? 0}px`;
  g.textAlign = o.align ?? 'left'; g.textBaseline = 'alphabetic';
  const ls = renglones(g, s, o.max), alto = o.alto ?? size * 1.16; let ancho = 0;
  ls.forEach((l, i) => {
    const w = g.measureText(l).width, x0 = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0, k = clamp(u * ls.length - i); ancho = Math.max(ancho, w);
    if (k <= 0) return;
    g.save(); g.translate(0, i * alto);
    if (k < 1) { g.beginPath(); g.rect(x0 - 12, -size * 1.2, (w + 24) * k, size * 1.7); g.clip(); }
    if (o.halo) { g.lineJoin = 'round'; g.lineWidth = o.hw ?? size * 0.28; g.strokeStyle = o.halo; g.strokeText(l, 0, 0); }
    g.fillStyle = o.color ?? '#111'; g.fillText(l, 0, 0); if (!o.libre) anota(g, l, w, size, o.align); g.restore();
  });
  g.restore(); return { ancho, alto: ls.length * alto };
}
export function medir(g, s, size, font = 'Inter, "Segoe UI", sans-serif', peso = 600) { g.save(); g.font = `${peso} ${size}px ${font}`; const w = g.measureText(s).width; g.restore(); return w; }

// ---------- subtítulos ----------
let puesto = null;
export function subtitular(t) { verSubtitulo(D.subtitulos.find((x) => x.inicio <= t && t < x.fin) ?? null); }
export function verSubtitulo(s) {
  if (s === puesto) return; puesto = s;
  const c = document.getElementById('subtitulo'); c.hidden = !s; if (!s) return;
  const claves = (s.destacar ?? []).map(limpia), p = c.firstElementChild; p.replaceChildren();
  s.texto.split(/(\s+)/).forEach((w) => { const e = document.createElement(claves.includes(limpia(w)) && w.trim() ? 'b' : 'span'); e.textContent = w; p.append(e); });
}

// ---------- material real (fotos y clips de material/) ----------
// Un rebote o una curva puede dejar un radio o un corte de degradado un pelo fuera de rango en un solo cuadro: se recorta en vez de parar el vídeo.
for (const C of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D].filter(Boolean)) {
  const p = C.prototype, { createRadialGradient: g, arc: a, ellipse: e } = p, m = (r) => Math.max(0, r);
  p.createRadialGradient = function (x, y, r, X, Y, S) { return g.call(this, x, y, m(r), X, Y, m(S)); };
  p.arc = function (x, y, r, ...o) { return a.call(this, x, y, m(r), ...o); };
  p.ellipse = function (x, y, r, s, ...o) { return e.call(this, x, y, m(r), m(s), ...o); };
}
{ const p = CanvasGradient.prototype, c = p.addColorStop; p.addColorStop = function (k, q) { return c.call(this, Math.min(1, Math.max(0, k)), q); }; }
export const MATERIAL = D.material ?? {};
const FOTOS = new Map(), PIDE = new Map();
/** Imagen ya cargada de material/ (o null la primera vez: el motor la carga y repite el cuadro). seg = segundo del clip. */
export function imagen(nombre, seg = 0) {
  const m = MATERIAL[nombre]; if (!m) throw new Error(`No hay material «${nombre}». Hay: ${Object.keys(MATERIAL).join(', ') || 'nada (descárgalo con «python motor/motor.py material»)'}`);
  const n = m.tipo === 'clip' ? Math.floor(Math.max(0, seg) * m.fps) % (2 * m.n - 2 || 1) : 0, i = n < m.n ? n : 2 * m.n - 2 - n, r = `/material/${m.tipo === 'clip' ? `${m.carpeta}/${String(i + 1).padStart(4, '0')}.jpg` : m.archivo}`;
  const f = FOTOS.get(r); if (f) { FOTOS.delete(r); FOTOS.set(r, f); return f; } PIDE.set(r, 1); return null;
}
export async function cargarPendientes() {
  if (!PIDE.size) return false; const q = [...PIDE.keys()]; PIDE.clear();
  await Promise.all(q.map(async (r) => { const x = new Image(); x.src = r; await x.decode(); FOTOS.set(r, x); })); while (FOTOS.size > 48) FOTOS.delete(FOTOS.keys().next().value); return true;
}
/** Dibuja una foto o un clip llenando el rectángulo: foto(g, 'puerto', x, y, w, h, { seg, zoom, px, py: punto que se mantiene (0–1) }). */
export function foto(g, nombre, x, y, w, h, o = {}) {
  const f = imagen(nombre, o.seg); if (!f) return; const e = Math.max(w / f.width, h / f.height) * (o.zoom ?? 1), a = w / e, b = h / e, px = o.px ?? .5, py = o.py ?? .5;
  g.drawImage(f, clamp(px * f.width - a / 2, 0, f.width - a), clamp(py * f.height - b / 2, 0, f.height - b), a, b, x, y, w, h);
}
