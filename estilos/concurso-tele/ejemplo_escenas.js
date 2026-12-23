// Ejemplo del API (copia la forma, no la historia): el animal más dormilón.
import { T, W, back, concursante, confeti, elige, marcador, objeto, plato, podio, publico, seg } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'sello', .4], [T[1].inicio + .2, 'clic', .5], [T[2].inicio + .2, 'papel', .5], [T[3].inicio + .1, 'sello', .6]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), y = elige(720, 1080); plato(y);
  if (t < b) { marcador('¿Quién duerme más?', W / 2, elige(330, 440), elige(150, 130), seg(t, a + .1, a + .6)); [['azul', 'Koala'], ['naranja', 'Gato'], ['rosa', 'Persona']].forEach(([k, n], i) => concursante(W / 2 + (i - 1) * elige(380, 320), y + elige(20, 40), elige(290, 270) * back(seg(t, a + .5 + i * .2, a + .9 + i * .2)), { color: k, nombre: t > a + 1.2 ? n : null, fase: i, gesto: 'canta' })); }
  else if (t < d) { podio([{ nombre: 'Koala', valor: 1, texto: '20 h', color: 'azul' }, { nombre: 'Gato', valor: .65, texto: '13 h', color: 'naranja' }, { nombre: 'Persona', valor: .4, texto: '8 h', color: 'rosa' }], W / 2, y + elige(22, 70), elige(1150, 940), elige(400, 500), seg(t, b + .1, c + .4)); }
  else { marcador('¡Gana el koala!', W / 2, elige(300, 440), elige(150, 130), seg(t, d + .1, d + .5)); concursante(W / 2, y + elige(40, 60), elige(300, 440), { color: 'azul', nombre: 'Koala', encima: (h) => objeto('corona', 0, -h * .8, h * .3, { color: 'amarillo' }) }); confeti(seg(t, d + .3, d + .8)); }
  publico(elige(900, 1310));
}
