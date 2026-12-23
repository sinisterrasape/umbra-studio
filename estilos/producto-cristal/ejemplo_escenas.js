// Ejemplo del API (copia la forma, no la historia): un reloj que no necesita pila.
import { M, T, W, dato, eio, elige, estudio, lerp, peana, seg, titular } from 'estilo';
export const EFECTOS = [[T[0].inicio + .1, 'papel', .3], [T[1].inicio + .1, 'clic', .3], [T[2].inicio + .1, 'clic', .3], [T[3].inicio + .1, 'papel', .3]];
const CAJA = [[0, 0], [1.5, 0], [1.72, .1], [1.78, .3], [1.7, .5], [1.5, .56], [1.42, .5], [1.42, .4], [0, .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), ab = eio(seg(t, c - .2, c + 1)) * (1 - eio(seg(t, d - .2, d + .8))); let p1 = [0, 0], p2 = [0, 0];
  M.fotograma(() => {
    M.camara({ mira: [0, lerp(2, 2.4, ab), 0], az: -26 + t * 5, el: lerp(t < b ? 6 : 12, 10, ab), cabe: t < b ? elige(3, 2.7) : lerp(elige(3.1, 2.8), elige(3.7, 3.3), ab), lado: t > b && t < d ? elige(-.16, 0) : 0, sube: t < b || t > d ? elige(-.09, .02) : elige(.03, .08) }); estudio(t < c ? 'azul' : t < d ? 'naranja' : 'morado'); peana(2.1, t < c ? 'azul' : t < d ? 'naranja' : 'morado', seg(t, a, a + 1));
    M.en(0, 2.05, 0, { gx: 78, giro: Math.sin(t * .4) * 18 }, () => {
      M.torno('caja', CAJA, '#c8d0dc', 0, 0, 0); M.cilindro(0, .42 + ab * .25, 0, 2.8, .04, 2.8, '#10182c', { materia: 'plastico' });
      for (let i = 0; i < 12; i++) M.en(0, .47 + ab * .25, 0, { giro: i * 30 }, () => M.caja(0, 0, -1.2, .06, .03, i % 3 ? .16 : .32, 'claro', { materia: 'luz' }));
      M.en(0, .5 + ab * .5, 0, { giro: -t * 6 }, () => M.caja(0, 0, -.45, .07, .03, .95, '#e8edf5')); M.en(0, .54 + ab * .5, 0, { giro: -t * 40 }, () => M.caja(0, 0, -.5, .035, .03, 1.15, 'naranja', { materia: 'luz' })); M.cilindro(0, .48 + ab * .5, 0, .16, .12, .16, '#e8edf5');
      M.cilindro(0, .56 + ab * 1.1, 0, 2.84, .06, 2.84, '#1a2c48', { materia: 'cristal' }); M.en(0, -ab * .9, 0, {}, () => { M.aro(0, .1, 0, 2.2, 1, 2.2, '#d8a45a'); for (let i = 0; i < 8; i++) M.en(0, .1, 0, { giro: i * 45 + t * 50 }, () => M.cilindro(0, -.04, .7, .34, .1, .34, '#d8a45a')); }); p1 = M.punto(1.1, -ab * .9 + .1, 0); p2 = M.punto(1.4, .56 + ab * 1.1, 0);
      for (const s of [-1, 1]) M.redonda(0, .12, s * 1.95, 1.5, .26, .7, '#c8d0dc', { radio: .3 }); M.cilindro(1.86, .28, 0, .34, .26, .34, '#c8d0dc', { gz: 90 });
    });
  });
  if (t < b) { titular('PERPETUO', W / 2, elige(210, 360), elige(150, 150), seg(t, a + .2, a + 1.3)); titular('sin pila. sin cuerda.', W / 2, elige(300, 450), elige(50, 54), seg(t, a + 1, a + 1.8), { aire: .04, color: 'gris' }); }
  else if (t < c) dato(elige(1230, 100), elige(480, 330), 'Luz', 'es todo lo que necesita', seg(t, b + .2, b + 1), null); else if (t < d) { dato(elige(1330, 620), elige(330, 300), 'Zafiro', 'no se raya', seg(t, c + .5, c + 1.3), p2); dato(elige(1330, 620), elige(760, 1290), '5 min', 'de sol, un día', seg(t, c + .9, c + 1.7), p1); } else titular('PARA SIEMPRE', W / 2, elige(210, 360), elige(130, 130), seg(t, d + .2, d + 1.3));
}
