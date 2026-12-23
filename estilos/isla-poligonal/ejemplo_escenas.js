// Ejemplo del API (copia la forma, no la historia): de una roca vacía a un pueblo.
import { M, T, TAU, W, arbol, casa, eio, elige, eo, hash, hora, isla, lerp, molino, nubes, pino, roca, seg, titular, torre } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'papel', .4], [T[1].inicio + .2, 'clic', .4], [T[2].inicio + .2, 'clic', .4], [T[3].inicio + .3, 'papel', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), k = seg(t, b, d + 1.4), n = seg(t, d, d + 1.2);
  M.fotograma(() => {
    M.camara({ mira: [0, .7, 0], az: 20 + t * 5, el: lerp(26, 20, k), cabe: lerp(elige(4.4, 4), elige(4.8, 4.7), eio(k)), sube: elige(-.09, .02) }); const u = lerp(.42, 1, eio(seg(t, b, b + 1.6))) * eo(seg(t, a, a + 1.2)), l = isla(4, u), pais_ = t > c;
    l.forEach(({ q, r, x, y, z, dist }, i) => { const h = hash(i * 3.1), v = seg(t, b + .5 + h, b + 1.1 + h), w = seg(t, c + .2 + h * 1.4, c + .7 + h * 1.4); if (dist === 0) torre(x, y, z, 1.9, seg(t, c + .2, c + .9), n); else if (h < .2) pino(x, y, z, 1 + h * 2, v); else if (h < .36) arbol(x, y, z, 1.1, v, h > .28 ? '#7ab84c' : 'verde'); else if (h < .44) roca(x, y, z, .5, t < b ? 1 : 1); else if (h < .72 && dist < 4) casa(x, y, z, w, { luz: n, giro: Math.floor(h * 97) * 60, techo: ['rojo', 'naranja', 'azul'][i % 3] }); else if (h > .95) molino(x, y, z, w); });
    nubes(elige(7, 6), 3.6, elige(6.4, 4.4)); if (n > 0) for (let i = 0; i < 60; i++) { const g = hash(i) * TAU, e = hash(i + 9) * 1.2; M.esfera(Math.cos(g) * Math.cos(e) * 90, Math.sin(e) * 70 - 14, Math.sin(g) * Math.cos(e) * 90, .5 * n, .5 * n, .5 * n, 'claro', { materia: 'luz' }); }
  }, hora(lerp(.0, 1, eio(seg(t, d - .6, d + 1.2)))));
  if (t < b) { titular('LA ISLA', W / 2, elige(210, 360), elige(170, 170), seg(t, a + .3, a + 1)); titular('que nadie quería', W / 2, elige(290, 460), elige(60, 64), seg(t, a + .9, a + 1.5), { tracking: 3 }); } else if (t < c) titular('Año 1', W / 2, elige(170, 330), elige(110, 130), seg(t, b + .1, b + .6)); else if (t < d) titular('Año 30', W / 2, elige(170, 330), elige(110, 130), seg(t, c + .1, c + .6)); else titular('Hoy', W / 2, elige(170, 330), elige(130, 150), seg(t, d + .3, d + .9));
}
