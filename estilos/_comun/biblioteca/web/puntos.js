// Nubes de puntos en 3D: superficies, árboles, edificios y terrenos hechos de miles de puntos de luz (como un escáner láser).
//   const P = puntos(K);  P.camara({ mira: [0, 1, 0], az: 30, el: 20, cabe: 6 });  P.pinta(P.terreno('t', 30, (x, z) => …), { color: (x, y, z) => … });
import { W, H, elige, clamp, lerp, hash } from './base.js';
const TAU = Math.PI * 2, G = Math.PI / 180, HECHAS = new Map();
export function puntos(K) {
  let cam = { px: 0, py: 0, pz: 0, ca: 1, sa: 0, ce: 1, se: 0, d: 10, f: 1000 }; const guarda = (id, fn) => { let q = HECHAS.get(id); if (!q) { const l = []; fn(l); q = Float32Array.from(l); HECHAS.set(id, q); } return q; };
  const P = {
    /** { mira: [x, y, z], az, el (grados), cabe: radio que debe verse, lado: −.5…5, sube } */
    camara(o = {}) { const m = o.mira ?? [0, 0, 0], a = (o.az ?? 30) * G, e = (o.el ?? 20) * G, f = Math.min(W, H) * 1.5; cam = { px: m[0], py: m[1], pz: m[2], ca: Math.cos(a), sa: Math.sin(a), ce: Math.cos(e), se: Math.sin(e), d: (o.cabe ?? 10) * 3.1, f, cx: W / 2 + (o.lado ?? 0) * W, cy: elige(H * .5, H * .42) - (o.sube ?? 0) * H }; },
    /** [x, y, z] → [x, y, profundidad] en pantalla (profundidad ≤ 0 = detrás). */
    punto([x, y, z]) { x -= cam.px; y -= cam.py; z -= cam.pz; const X = x * cam.ca - z * cam.sa, Z = x * cam.sa + z * cam.ca, Y = y * cam.ce - Z * cam.se, D = cam.d - (y * cam.se + Z * cam.ce); return [cam.cx + X * cam.f / D, cam.cy - Y * cam.f / D, D]; },
    /** Superficie z(x, z): terreno('id', tamaño, (x, z) => altura, puntos por lado). */
    terreno: (id, t, fn, n = 190) => guarda(id, (l) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i / n - .5 + (hash(i * 7.1 + j) - .5) * .5 / n) * t, z = (j / n - .5 + (hash(j * 3.3 + i) - .5) * .5 / n) * t; l.push(x, fn(x, z), z); } }),
    /** Caja hueca (edificio, casa, mueble). */
    caja: (id, x, y, z, w, h, d, n = 1400) => guarda(id, (l) => { const A = w * d, B = w * h * 2, C = d * h * 2, T = A + B + C; for (let i = 0; i < n; i++) { const q = hash(i * 1.37) * T, u = hash(i * 2.11 + 3) - .5, v = hash(i * 3.7 + 9), s = hash(i * 5.3) > .5 ? .5 : -.5; if (q < A) l.push(x + u * w, y + h, z + (v - .5) * d); else if (q < A + B) l.push(x + u * w, y + v * h, z + s * d); else l.push(x + s * w, y + v * h, z + u * d); } }),
    /** Árbol: copa irregular y tronco. */
    arbol: (id, x, y, z, h = 3, n = 500) => guarda(id, (l) => { for (let i = 0; i < n; i++) { if (i % 9 === 0) { l.push(x + (hash(i) - .5) * .12 * h, y + hash(i + 1) * h * .5, z + (hash(i + 2) - .5) * .12 * h); continue; } const a = hash(i * 1.9) * TAU, e = Math.acos(2 * hash(i * 2.7) - 1), r = h * .34 * (.6 + hash(i * 3.1) * .45); l.push(x + Math.sin(e) * Math.cos(a) * r, y + h * .68 + Math.cos(e) * r * 1.05, z + Math.sin(e) * Math.sin(a) * r); } }),
    /** Pieza de torno: perfil [[radio, altura]…]. Vale para cúpulas, antenas, torres, botellas. gira: (x, y, z) => [x, y, z] para inclinarla o moverla. */
    torno: (id, perfil, n = 3000, gira = null) => guarda(id, (l) => { const L = perfil.slice(1).map((p, i) => Math.hypot(p[0] - perfil[i][0], p[1] - perfil[i][1]) * (p[0] + perfil[i][0] + .02)), T = L.reduce((a, b) => a + b, 0); for (let i = 0; i < n; i++) { let q = hash(i * 1.7) * T, k = 0; while (q > L[k] && k < L.length - 1) q -= L[k++]; const u = q / L[k], r = lerp(perfil[k][0], perfil[k + 1][0], u), y = lerp(perfil[k][1], perfil[k + 1][1], u), a = hash(i * 2.9) * TAU, p = [Math.cos(a) * r, y, Math.sin(a) * r]; l.push(...(gira ? gira(...p) : p)); } }),
    /** Barras entre pares de puntos [[a, b]…]. */
    barras: (id, ls, n = 60) => guarda(id, (l) => { for (const [a, b] of ls) for (let i = 0; i < n; i++) l.push(...a.map((v, k) => lerp(v, b[k], i / n) + (hash(i + k * 7) - .5) * .02)); }),
    /** Cualquier función: libre('id', n, (i) => [x, y, z] | null). */
    libre: (id, n, fn) => guarda(id, (l) => { for (let i = 0; i < n; i++) { const p = fn(i); if (p) l.push(...p); } }),
    /** Dibuja: pinta(nube, { color: '#fff' | (x, y, z, i) => [r, g, b, alfa 0–1], tam, u: 0–1 aparece, dx, dy, dz, giro }). */
    pinta(q, o = {}) {
      const c = K.c, fn = typeof o.color === 'function' ? o.color : null, tam = o.tam ?? 2.2, u = o.u ?? 1, n = q.length / 3, gc = Math.cos((o.giro ?? 0) * G), gs = Math.sin((o.giro ?? 0) * G); if (u <= 0) return; c.save(); c.globalCompositeOperation = 'lighter'; if (!fn) c.fillStyle = K.color(o.color ?? 'claro'); const base = c.globalAlpha * (o.alfa ?? 1);
      for (let i = 0; i < n; i++) { if (u < 1 && hash(i * .77) > u) continue; let x = q[i * 3], y = q[i * 3 + 1], z = q[i * 3 + 2]; if (o.giro) { const a = x * gc - z * gs; z = x * gs + z * gc; x = a; } x += o.dx ?? 0; y += o.dy ?? 0; z += o.dz ?? 0; let a = 1; if (fn) { const k = fn(x, y, z, i); if (!k || k[3] <= .01) continue; a = k[3] ?? 1; c.fillStyle = `rgb(${k[0] | 0},${k[1] | 0},${k[2] | 0})`; } x -= cam.px; y -= cam.py; z -= cam.pz; const X = x * cam.ca - z * cam.sa, Z = x * cam.sa + z * cam.ca, D = cam.d - (y * cam.se + Z * cam.ce); if (D < .3) continue; const e = cam.f / D, sx = cam.cx + X * e, sy = cam.cy - (y * cam.ce - Z * cam.se) * e; if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue; const s = clamp(tam * cam.d / D, .7, 9); c.globalAlpha = base * a * clamp(1.5 - D / (cam.d * 3.2)); c.fillRect(sx - s / 2, sy - s / 2, s, s); }
      c.restore();
    },
  };
  return P;
}
