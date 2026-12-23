// Ejemplo del API (copia la forma, no la historia): el mapa de una isla y la ruta hasta la cima.
import { HOJA, T, camara, circulo, claves, curvas, elige, enSerie, escribir, punta, rayado, rotulo, seg, trazar } from 'estilo';

const [AN, AL] = HOJA, C = [AN * .5, AL * elige(.48, .43)], R = elige(1, .92);
const alto = (x, y) => { const a = (x - C[0]) / R, b = (y - C[1]) / R; return 1.15 * Math.exp(-((a + 28) ** 2 + (b + 10) ** 2) / 2600) + .7 * Math.exp(-((a - 55) ** 2 + (b - 22) ** 2) / 1500) + .025 * Math.sin(a * .09) * Math.cos(b * .11) + .1 * Math.exp(-(a * a + b * b) / 9000); };
const M = 14, ISLA = curvas(alto, [M, M, AN - M, AL - M], [.12, .2, .28, .36, .44, .52, .6, .68, .76, .84, .92, 1, 1.08, 1.16]);
const RUTA = [[66, 62], [48, 44], [34, 36], [18, 38], [4, 24], [-6, 12], [-14, 2], [-26, -10]].map(([x, y]) => [C[0] + x * R, C[1] + y * R]), CIMA = RUTA.at(-1);
export const EFECTOS = [[T[0].inicio + .3, 'lapiz_largo', .4], [T[2].inicio, 'lapiz_largo', .35], [T[3].inicio, 'sello', .4]];

export function dibujar(t) {
  trazar([[8, 8], [AN - 8, 8], [AN - 8, AL - 8], [8, AL - 8]], { cerrado: true, w: .6 }); trazar([[11, 11], [AN - 11, 11], [AN - 11, AL - 11], [11, AL - 11]], { cerrado: true, w: .25 });
  const costa = ISLA.filter((q) => q.nivel === .12), resto = ISLA.filter((q) => q.nivel !== .12);
  enSerie(costa.map((q) => q.pts), .3, T[0].fin, { w: .8 }); enSerie(resto.map((q) => q.pts), T[1].inicio, T[1].fin, { tinta: 'parda', w: .4 });
  trazar(RUTA, { a: T[2].inicio + .3, b: T[2].fin - .2, tinta: 'roja', w: 1.4 }); trazar(circulo(...RUTA[0], 3.4), { tinta: 'roja', w: 1, a: T[2].inicio, b: T[2].inicio + .25 });
  trazar(circulo(...CIMA, 6), { tinta: 'roja', w: 1.2, a: T[3].inicio, b: T[3].inicio + .4 }); escribir('Cima 840 m', CIMA[0] - elige(76, 66), CIMA[1] - 12, elige(12, 13), { tinta: 'roja', a: T[3].inicio + .6, b: T[3].inicio + 1.5 });
  enSerie(rayado([[AN - 60, AL - 40], [AN - 20, AL - 40], [AN - 20, AL - 20], [AN - 60, AL - 20]], 4), -2, -1, { w: .25, tinta: 'gris' });
  const n = punta(t), v = claves(t, [[T[0].inicio, [AN / 2, AL / 2, AN * 1.06, 0, 0]], [T[1].inicio, [C[0], C[1], AN * .8, 28, -6]], [T[1].fin, [C[0], C[1], AN * .72, 34, 4]], [T[2].inicio + .4, [n.x * .7 + C[0] * .3, n.y * .7 + C[1] * .3, elige(170, 150), 46, 10]], [T[2].fin, [CIMA[0], CIMA[1], elige(170, 150), 46, 4]], [T[3].inicio + 1.6, [CIMA[0], CIMA[1], elige(190, 170), 40, 0]], [T.duracion, [AN / 2, AL / 2, AN * 1.02, 8, 0]]]);
  const sig = seg(t, T[2].inicio + .4, T[2].inicio + .6) * (1 - seg(t, T[2].fin - .6, T[2].fin)); camara({ x: v[0] * (1 - sig) + n.x * sig, y: v[1] * (1 - sig) + n.y * sig, ancho: v[2], inclina: v[3], giro: v[4] });
  rotulo('LA ISLA', elige(110, 70), elige(170, 250), elige(100, 120), { u: seg(t, .1, .8), alfa: 1 - seg(t, T[1].inicio, T[1].inicio + .3) });
}
