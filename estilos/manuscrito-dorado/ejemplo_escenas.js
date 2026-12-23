// Ejemplo del API (copia la forma, no la historia): el dragón que guardaba el libro.
import { MARCO, PL, T, back, capital, dragon, elige, en, eo, objeto, orla, oro, persona, seg, texto } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'pluma', .4], [T[1].inicio + .3, 'papel', .4], [T[2].inicio + .4, 'pluma', .4], [T[3].inicio + .4, 'sello', .4]];
const curva = [[1660, 830], [1500, 640], [1250, 720], [1080, 560], [1230, 390], [1420, 430]].map(([x, y]) => elige([x, y], [(x - 1080) * .62 + 480, (y - 390) * .8 + 580]));
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio); orla(seg(t, a, a + 2.2)); const { x, y, w } = MARCO;
  capital('E', x + 50, y + 50, elige(230, 230), seg(t, a + .6, a + 1.4)); texto('n una torre sin puertas dormía el último libro del reino', x + elige(310, 310), y + elige(130, 120), elige(66, 62), { max: elige(520, 500), u: seg(t, a + 1.1, a + 2.8) });
  objeto('castillo', x + elige(400, 240), y + elige(735, 1090), elige(330, 330), { color: 'gris', color2: 'azul', alfa: seg(t, b - .2, b + .4) }); dragon(curva, eo(seg(t, b, b + 1.8)), { w: elige(34, 25), fuego: seg(t, c + .2, c + .5) * (1 - seg(t, d, d + .3)) });
  persona(x + elige(720, 560), y + elige(735, 1090), elige(210, 220), { ropa: 'rojo', pantalon: 'azul', vestido: true, pelo: 'coleta', pose: t > d ? 'celebra' : t > c ? 'susto' : 'senala', cara: t > d ? 'feliz' : 'normal', alfa: seg(t, b + .8, b + 1.2), t });
  if (t > d) { const u = back(seg(t, d + .1, d + .7)), lx = x + elige(720, 560), ly = y + elige(420, 780); for (let i = 0; i < 14; i++) en(lx, ly, { giro: i * 25.7 + t * 12 }, () => oro(PL([[70, -5], [150 * u + 20, 0], [70, 5]]), { w: 1, fase: i / 14 })); objeto('libro', lx, ly + 50, 110 * u, { color: 'rojo' }); }
}
