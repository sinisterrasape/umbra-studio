// Ejemplo del API (copia la forma, no la historia): por qué el cielo es azul.
import { E, H, SU, T, W, camara, claves, elige, flecha, forma, lerp, linea, objeto, persona, rodea, seg, subraya, texto } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'lapiz_largo', .4], [T[1].inicio + .2, 'lapiz', .4], [T[2].inicio + .2, 'lapiz_largo', .4], [T[3].inicio + .3, 'papel', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio);
  camara({ x: claves(t, [[b - .3, W / 2], [b + .7, W / 2 + elige(50, 0)], [c, W / 2 + elige(50, 0)], [c + .8, W / 2]]), y: H / 2, z: claves(t, [[b, 1], [b + .8, elige(1.05, 1.03)], [c, elige(1.05, 1.03)], [c + .8, 1]]) });
  texto('¿Por qué el cielo es azul?', elige(140, 90), elige(190, 270), elige(96, 92), { titulo: true, u: seg(t, a + .2, a + 1.5), max: elige(1700, 900) });
  subraya(elige(140, 90), elige(222, 410), elige(980, 620), seg(t, a + 1.5, a + 2.1));
  objeto('sol', elige(280, 230), elige(560, 750), elige(260, 250), { u: seg(t, a + 1, a + 2) });
  const cy = elige(600, 1060); linea(E(elige(1230, 560), cy + elige(760, 640), elige(900, 640)), { color: 'azul', u: seg(t, b, b + 1), w: 6 });
  [['rojo', 40], ['amarillo', 0], ['azul', -40]].forEach(([k, dy], i) => { const y = elige(430, 640) + i * 46, x0 = elige(430, 370), x1 = elige(1060, 640), p = Array.from({ length: 40 }, (_, j) => [lerp(x0, x1, j / 39), y + Math.sin(j * (1.1 + i * .55)) * (15 - i * 4) + j * elige(1.6, 5)]); linea(SU(p, false, 3), { color: k, w: 6, u: seg(t, b + .6 + i * .3, b + 1.6 + i * .3) }); });
  for (let i = 0; i < 9; i++) { const g = -Math.PI * (.15 + i * .09), x = elige(1130, 690), y = elige(560, 880), u = seg(t, c + .3 + i * .07, c + .8 + i * .07); flecha([x, y], [x + Math.cos(g) * elige(250, 200), y + Math.sin(g) * elige(250, 200)], { color: 'azul', u, w: 5 }); }
  forma(E(elige(1130, 690), elige(560, 880), 20), 'claro', { u: seg(t, c, c + .3) }); texto('aire', elige(1160, 720), elige(610, 940), 52, { u: seg(t, c + .2, c + .6) });
  persona(elige(1640, 210), elige(870, 1340), elige(330, 350), { pose: t > d ? 'celebra' : 'senala', espejo: true, u: 1, alfa: seg(t, c, c + .4), t });
  texto('azul = rebota más', elige(140, 400), elige(860, 1290), elige(84, 78), { color: 'azul', u: seg(t, d + .2, d + 1.2) }); rodea(elige(1130, 690), elige(560, 880), elige(330, 260), elige(270, 250), seg(t, d + .9, d + 1.9));
}
