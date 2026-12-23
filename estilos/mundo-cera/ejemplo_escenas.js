// Ejemplo del API (copia la forma, no la historia): el jardín de la abuela.
import { M, T, W, back, casa, cielo, cosa, eio, elige, gente, lerp, rotulo, seg, suelo } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'lapiz', .5], [T[1].inicio + .2, 'lapiz', .4], [T[2].inicio + .2, 'lapiz', .4], [T[3].inicio + .2, 'papel', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), k = eio(seg(t, a, b + 1)), q = eio(seg(t, c - .3, c + 1.4)), z = eio(seg(t, d - .3, d + 2));
  M.fotograma(() => {
    M.camara({ mira: [lerp(lerp(0, -1.6, q), 0, z), lerp(lerp(3, 1.5, q), 2.6, z), lerp(0, 3, q)], az: lerp(lerp(20, -4, k) - q * 20, 16, z), el: lerp(lerp(18, 10, k), 13, z), cabe: lerp(lerp(elige(7, 7), elige(3.4, 3.2), q), elige(6.4, 6.4), z), sube: lerp(elige(-.06, .02), elige(.02, .08), k) });
    cielo(); suelo('verde', { franjas: ['verde', '#8cbc3c'], camino: true }); casa(0, -4, 6, 3.6, 4); cosa('arbol', -6, -3, 6.4, { color: 'verde' }); cosa('arbol', 7, -6, 7, { color: 'verde' }); cosa('pino', 10.5, -2, 6, { color: 'verde' });
    for (let i = 0; i < 10; i++) if (i !== 5 && i !== 4) cosa('valla', -9 + i * 2, 1.4, 1.5, { ancho: 1.5, color: 'marron', id: `va${i}` });
    const n = t < c ? 3 : 14; for (let i = 0; i < n; i++) { const u = i < 3 ? 1 : back(seg(t, c + .3 + i * .12, c + .7 + i * .12)); if (u > .02) cosa('flor', -5 + (i * 2.7) % 5.4 - .2 * (i % 3), 2.4 + (i % 5) * .7, 1.7 * u, { id: `fl${i}`, color: ['rojo', 'naranja', 'rosa', 'morado', 'amarillo'][i % 5] }); }
    if (t > b - .2) gente('abuela', lerp(1, -2.2, eio(seg(t, b, c))), 3.2, 3.3, { ropa: 'morado', pelo: 'mono', colorPelo: 'gris', gafas: true, pose: t > d ? 'celebra' : 'normal', anda: t < c ? t * 8 : undefined }); if (t > d) { gente('nina', .3, 3.6, 2.4, { ropa: 'amarillo', pelo: 'coleta', pose: 'celebra' }); cosa('mariposa', 2.4, 3, 1.3, { color: 'naranja', y: 2.4 + Math.sin(t * 3) * .4, id: 'mari', vivo: true }); }
  });
  if (t < b) rotulo('El jardín', W / 2, elige(270, 400), elige(230, 220), seg(t, a + .2, a + 1.3)); else if (t > d) rotulo('sigue floreciendo', W / 2, elige(220, 330), elige(150, 150), seg(t, d + .3, d + 1.4));
}
