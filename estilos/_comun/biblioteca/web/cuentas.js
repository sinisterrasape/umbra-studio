// Las cuentas que no necesitan una página: las usan los estilos y también el personaje de Casting dentro de Umbra.
export const TAU = Math.PI * 2;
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
export const PL = (pts, cerrado = true) => ({ s: [{ p: pts, c: cerrado }] });
/** Curva suave que pasa por los puntos. */
export const SU = (pts, cerrado = false, n = 8) => { const k = pts.length, q = (i) => (cerrado ? pts[(i + k) % k] : pts[clamp(i, 0, k - 1)]), o = []; for (let i = 0; i < (cerrado ? k : k - 1); i++) { const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((m) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3))); } } if (!cerrado) o.push(pts.at(-1)); return PL(o, cerrado); };
