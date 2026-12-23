// Ejemplo del API (copia la forma, no la historia): un día entero de una ciudad.
import { F, H, K, R, T, W, ancho, bandas, compas, elige, forma, hora, mosaico, negro, objeto, persona, plano, seg } from 'estilo';
export const EFECTOS = [[T[0].inicio + .3, 'papel', .2], [T[1].inicio, 'clic', .3], [T[2].inicio, 'clic', .3], [T[3].inicio, 'papel', .2]];
const alba = () => F.ciudad({ tonos: ['#3c4c68', '#a88c88', '#f0c090'] }), dia = () => F.ciudad({}), noche = () => F.ciudad({ noche: true }), calle = () => F.gente({ fondo: () => F.ciudad({ y: H * .7, alto: 1.2 }) }), puerto = () => F.mar({ barco: true }), metro = () => { forma(R(0, 0, W, H), '#2c3034'); for (let i = -1; i < 8; i++) { const x = ((i * 330 - t0() * 900) % 2310 + 2310) % 2310 - 330; forma(R(x, H * .28, 300, H * .3, 16), '#f0dca8'); objeto(['persona'][0] && 'lampara', x + 150, H * .28, 1, {}); persona(x + 150, H * .66, H * .3, { ropa: ['#4c5c6c', '#7c4c3c', '#3c5c4c'][((i % 3) + 3) % 3] }); } forma(R(0, H * .58, W, H * .12), '#a43c30'); forma(R(0, H * .7, W, H * .3), '#16181a'); }; const t0 = () => K.t;
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio);
  if (t < b) { plano(null, alba, seg(t, a, b), 'acerca'); ancho('Despierta', W / 2, elige(430, 660), elige(170, 130), seg(t, a + .5, a + 2)); hora('6:12', 'primer tren', seg(t, a + 1.2, a + 2)); negro(1 - seg(t, a, a + .7)); }
  else if (t < c) { compas(t, b, [[null, calle, 'derecha'], [null, puerto, 'izquierda'], [null, dia, 'sube'], [null, calle, 'acerca']], .7); hora('8:30', 'todos a la vez', seg(t, b + .2, b + .8)); }
  else if (t < d) { mosaico([[null, calle], [null, dia], [null, puerto], [null, alba], [null, () => F.sala()], [null, noche]], elige(3, 2), seg(t, c, c + .9)); ancho('Tres millones', W / 2, elige(570, 740), elige(170, 120), seg(t, c + .6, c + 1.8)); }
  else { plano(null, noche, seg(t, d, T.duracion), 'aleja'); ancho('Mañana otra vez', W / 2, elige(430, 660), elige(130, 110), seg(t, d + .4, d + 2)); negro(seg(t, T.duracion - .7, T.duracion)); }
  bandas(seg(t, a, a + .8));
}
