// Ejemplo del API (copia la forma, no la historia): lo que guarda la memoria.
import { T, W, ballena, cielo, dentro, elige, forma, mueve, mundos, perfil, persona, seg, verso } from 'estilo';
export const EFECTOS = [[T[0].inicio + .3, 'papel', .3], [T[1].inicio, 'papel', .3], [T[2].inicio, 'papel', .3], [T[3].inicio, 'papel', .3]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), px = elige(1260, 540), py = elige(830, 1130), h = elige(760, 760), z = 1 + (t - a) * .006, pe = (k = 1) => mueve(perfil(), px, py, h * k * z);
  if (t < b) { cielo({}); dentro(() => forma(pe(), 'claro'), () => mundos.ciudad(elige(720, 1000), { alto: 1.1 }), { alfa: seg(t, a, a + 1.4) }); verso('Todo lo que fuiste', elige(130, 540), elige(420, 260), elige(120, 120), seg(t, a + .7, a + 1.7), { max: elige(640, 940), align: elige('left', 'center') }); }
  else if (t < c) { cielo({ tonos: ['#0e141c', '#24303a', '#4a5660'] }); const u = seg(t, b, b + 1.2); dentro(() => forma(pe(), 'claro'), () => mundos.ciudad(elige(720, 1000), { alto: 1.1 }), { alfa: 1 - u }); dentro(() => forma(pe(), 'claro'), () => mundos.mar(elige(330, 640)), { alfa: u }); }
  else if (t < d) { mundos.mar(elige(560, 900), { tonos: ['#0c1016', '#28323c', '#7a7c78'] }); const u = seg(t, c, c + 1); dentro(() => forma(mueve(ballena(), W / 2 + Math.sin(t * .4) * 30, elige(420, 700) + Math.sin(t * .8) * 20, elige(1450, 960)), 'claro'), () => mundos.estrellas(), { alfa: u }); }
  else { mundos.estrellas(); dentro(() => { persona(elige(820, 420), elige(960, 1390), elige(620, 620), { color: 'claro', pose: 'normal' }); persona(elige(1100, 690), elige(960, 1390), elige(440, 440), { color: 'claro', pose: { d: [10, 5], i: [-60, -30], pd: [4, 0], pi: [-4, 0], inc: 0 } }); }, () => mundos.bosque(elige(960, 1390)), { alfa: seg(t, d, d + 1) }); verso('sigue dentro', W / 2, elige(210, 330), elige(130, 140), seg(t, d + .6, d + 1.5), { align: 'center' }); }
}
