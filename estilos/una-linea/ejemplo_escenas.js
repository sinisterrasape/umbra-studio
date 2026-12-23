// Ejemplo del API (copia la forma, no la historia): una idea que no te deja dormir y acaba siendo camino.
import { T, eio, elige, funde, hilo, seg, texto, traza } from 'estilo';
export const EFECTOS = [[T[0].inicio + .1, 'lapiz_largo', .35], [T[1].inicio + .1, 'pluma', .3], [T[2].inicio + .1, 'pluma', .3], [T[3].inicio + .3, 'lapiz_largo', .3]];
const cx = elige(960, 540), cy = elige(500, 760), e = elige(1, 1.02);
const cara = hilo([[-900, 330], [-420, 330], [-200, 330], [-130, 250], [-150, 180], [-250, 120], [-290, -40], [-240, -210], [-80, -300], [100, -290], [220, -190], [240, -60], [290, 40], [240, 70], [250, 110], [215, 130], [225, 170], [190, 230], [60, 225], [20, 330], [120, 350], [60, 60], [120, 0], [190, 10], [130, 40], [80, 20], [140, -60], [200, -50], [900, -50]].map(([x, y]) => [cx + x * e, cy + y * e]));
const cuna = hilo([[-900, 260], [-380, 260], [-160, 260], [-190, 150], [-200, 0], [-60, 14], [120, 12], [200, 0], [300, 10], [320, 80], [250, 130], [190, 120], [196, 60], [198, 0], [40, -14], [-40, -60], [30, -130], [-30, -200], [30, -270], [90, -190], [20, -110], [120, -10], [198, 6], [186, 160], [150, 260], [900, 260]].map(([x, y]) => [cx + x * e, cy + y * e]));
const camino = hilo([[-900, 330], [-500, 330], [-300, 250], [-60, 270], [120, 210], [40, 150], [-90, 110], [10, 60], [110, 30], [60, -10], [150, -150], [250, -300], [330, -170], [390, -220], [480, -60], [560, -30], [900, -40]].map(([x, y]) => [cx + x * e, cy + y * e]));
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio); let h = cara, u = eio(seg(t, a, a + 2.6)); if (t > b) { h = funde(cara, cuna, seg(t, b, b + 1.6)); u = 1; } if (t > c) h = funde(cuna, camino, seg(t, c, c + 1.8));
  traza(h, u, { acento: t > c + 1.4 ? [.62, .62 + .2 * seg(t, c + 1.4, c + 2.6), 'rojo'] : t > a + 2 && t < b + .4 ? [.76, .9, 'rojo'] : null });
  texto('Sin levantar la mano', elige(960, 540), elige(130, 260), elige(90, 100), { align: 'center', u: seg(t, a + .3, a + 1.4), alfa: 1 - seg(t, b - .3, b) }); texto('empieza a andar', elige(1290, 540), elige(840, 1240), elige(80, 96), { align: 'center', color: 'rojo', u: seg(t, d + .1, d + 1) });
}
