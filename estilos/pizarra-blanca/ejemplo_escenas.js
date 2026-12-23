// Ejemplo del API (copia la forma, no la historia): cómo sabe el móvil dónde estás.
import { E, LIN, T, back, elige, forma, linea, objeto, seg, texto, titular } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'lapiz_largo', .35], [T[1].inicio + .2, 'lapiz', .35], [T[2].inicio + .2, 'lapiz_largo', .35], [T[3].inicio + .4, 'clic', .4]];
const Q = elige([[420, 300], [960, 230], [1500, 300]], [[210, 520], [540, 430], [870, 520]]), M = elige([960, 700], [540, 1010]);
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio); titular('¿Dónde estoy?', elige(90, 80), elige(130, 240), elige(84, 104), seg(t, a, a + 1.3));
  objeto('telefono', M[0], M[1] + 80, elige(170, 210), { color2: 'claro' }); Q.forEach(([x, y], i) => { const k = seg(t, b + i * .5, b + .6 + i * .5); objeto('satelite', x, y + 60, elige(110, 110), { u: k, giro: (i - 1) * 14 }); const col = ['azul', 'verde', 'rojo'][i], r = Math.hypot(M[0] - x, M[1] - y); linea(E(x, y, r), { color: col, u: seg(t, c + i * .4, c + 1.1 + i * .4), w: 5, discontinua: [22, 14] }); linea(LIN([x, y + 50], [M[0], M[1] - 90]), { color: col, w: 4, u: seg(t, b + .5 + i * .5, b + 1 + i * .5) }); texto(['0,067 s', '0,071 s', '0,069 s'][i], x + elige([-250, 90, 90], [-120, -70, -10])[i], y - elige(60, 80), elige(48, 50), { color: col, u: seg(t, b + .7 + i * .5, b + 1.2 + i * .5) }); });
  if (t > d) { const p = back(seg(t, d, d + .5)); forma(E(M[0], M[1], 26 * p), 'rojo'); linea(E(M[0], M[1], 60 + 30 * Math.sin(t * 5)), { color: 'rojo', w: 5 }); texto('¡Aquí!', M[0] + 120, M[1] + 20, 80, { color: 'rojo', u: seg(t, d + .3, d + .8) }); }
}
