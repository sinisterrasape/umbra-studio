// Ejemplo del API (copia la forma, no la historia): cuatro noticias buenas de la semana.
import { F, H, K, PL, T, W, cortinilla, elige, en, forma, hash, noticia, plato, portada, progreso, seg, titulares } from 'estilo';
export const EFECTOS = [[T[0].inicio + .1, 'papel', .6], [T[1].inicio - .1, 'papel', .6], [T[2].inicio - .1, 'papel', .6], [T[3].inicio - .1, 'papel', .6]];
const mar = () => { F.mar({ tonos: ['#3c7ca0', '#9cc8d0', '#f0e4c0'], agua: '#5cacb4', hondo: '#12485c' }); en(W * .55, H * elige(.62, .53), { giro: -14 + Math.sin(K.t) * 4, escala: elige(1, .85) }, () => { forma(PL([[-260, 20], [-60, -90], [200, -50], [330, 40], [120, 80], [-120, 80]]), '#2c4050'); forma(PL([[300, 30], [430, -70], [420, 20], [450, 100]]), '#2c4050'); }); }, bosque = () => { F.cielo(['#7cacc0', '#c8dcd4', '#f4ecd0']); for (let f = 0; f < 4; f++) for (let i = 0; i < 14; i++) { const x = W * (i + hash(i + f * 9)) / 13, y = H * (.56 + f * .15), s = H * (.16 + f * .05); forma(PL([[x - s * .35, y], [x, y - s * 1.5], [x + s * .35, y]]), ['#8cb09c', '#5c8c70', '#386c4c', '#1c4830'][f]); } };
const L = [['Vuelven las ballenas', 'más avistamientos que nunca'], ['Un bosque nuevo', 'plantado por vecinos'], ['Luz para la escuela', 'paneles en el tejado'], ['Cartas encontradas', 'entregadas 50 años después']];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio); plato();
  if (t < b) { portada('LO BUENO DE LA SEMANA', '12–18 MAY', 'cuatro noticias de ejemplo', seg(t, a + .1, a + 1)); titulares(L, { u: seg(t, a + .5, a + 1.7) }); }
  else if (t < c) noticia(1, 'Vuelven las ballenas', null, mar, seg(t, b, b + 1.6), { dato: ['×3', 'en veinte años'] }); else if (t < d) noticia(2, 'Un bosque nuevo', null, bosque, seg(t, c, c + 1.6), { dato: ['8 000', 'árboles'] }); else { portada('QUEDAN DOS', 'Y MÁS', 'sigue mirando', seg(t, d, d + .8)); titulares(L, { activo: 2, u: 1 }); }
  if (t > b) progreso(t < c ? 0 : t < d ? 1 : 2, 4, t < c ? seg(t, b, c) : t < d ? seg(t, c, d) : seg(t, d, T.duracion)); for (const q of [b, c, d]) cortinilla(seg(t, q - .45, q + .45));
}
