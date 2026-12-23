// Ejemplo del API (copia la forma, no la historia): la hora punta.
import { M, T, W, ciudad, eio, elige, lerp, noche, rotulo, seg, trafico, valla } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'papel', .3], [T[1].inicio + .2, 'clic', .4], [T[2].inicio + .2, 'clic', .4], [T[3].inicio + .2, 'papel', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), k = eio(seg(t, c - .4, c + 1)), q = eio(seg(t, d - .2, d + 1.4));
  M.fotograma(() => {
    if (t < b) M.camara({ mira: [0, 1, 0], az: 34 + t * 2, el: 42, cabe: elige(11, 9) }); else if (t < c) M.camara({ mira: [4.2, .4, 1 - (t - b) * .6], az: 8, el: 56, cabe: elige(4.6, 4) }); else M.camara({ mira: [lerp(-4.2, 0, q), 1.4, lerp(4.2, 0, q)], az: lerp(-12, 30, q), el: lerp(48, 40, q), cabe: lerp(elige(6, 5.4), elige(11, 9), q) });
    const no = t < c ? 0 : lerp(k, 0, q); ciudad(2, { noche: no, plaza: [0, 0] }); trafico(2, 4, 3.4, no, t < b ? 0 : t < c ? seg(t, b, b + .6) : 1 - q); valla(t < c ? '8:00' : '19:30', -1, 3.2, 1.6, 3.4, { giro: -10, color: t < c ? 'amarillo' : 'naranja' });
  }, noche(t < c ? 0 : lerp(k, 0, q)));
  if (t < b) rotulo('Hora punta', W / 2, elige(270, 400), elige(220, 190), seg(t, a + .2, a + .6)); else if (t < c) rotulo('12 km/h', W / 2, elige(270, 400), elige(200, 210), seg(t, b + .2, b + .6), { color: 'amarillo' }); else if (t < d) rotulo('Otra vez', W / 2, elige(250, 380), elige(160, 180), seg(t, c + .3, c + .7)); else rotulo('100 h al año', W / 2, elige(260, 390), elige(190, 170), seg(t, d + .3, d + .7), { color: 'amarillo' });
}
