// Ejemplo del API (copia la forma, no la historia): la paradoja del café infinito.
import { INVENTORA, T, W, elige, eo, garaje, globo, lerp, loco, objeto, portal, rotulo, seg } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'sello', .4], [T[1].inicio + .2, 'papel', .5], [T[2].inicio + .2, 'papel', .5], [T[3].inicio + .1, 'sello', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), s = elige(900, 1330), h = elige(540, 560); garaje(s - elige(110, 130));
  const px = elige(1010, 560), ab = seg(t, b + .1, b + .6) * (1 - seg(t, d + .4, d + .8)); portal(px, s - elige(330, 360), elige(310, 330), ab);
  if (t < d) { loco(elige(480, 250), s, h, { ...INVENTORA, pose: t < b ? 'lleva' : 'senala', gesto: t < b ? 'harto' : 'normal', habla: t < b || t > c, mira: [1, .1], lleva: t < b ? () => objeto('taza', 3, 6, 22, { color: 'rojo', t }) : undefined }); }
  if (t > c && t < d) loco(lerp(px, elige(1480, 830), eo(seg(t, c + .1, c + .7))), s, h * lerp(.4, 1, eo(seg(t, c + .1, c + .7))), { ...INVENTORA, pantalon: 'rojo', espejo: true, gesto: 'enfado', pose: 'senala', mira: [1, 0], habla: true });
  if (t > d) for (let i = 0; i < elige(6, 4); i++) loco(elige(200, 160) + i * elige(300, 255), s - (i % 2) * elige(20, 150), h * .82, { ...INVENTORA, pantalon: ['morado', 'rojo', 'verde', 'azul', 'naranja', 'rosa'][i], gesto: ['susto', 'harto', 'enfado'][i % 3], pose: 'lleva', espejo: i % 2 === 1, lleva: () => objeto('taza', 3, 6, 22, { color: ['rojo', 'azul', 'amarillo'][i % 3], t }) });
  if (t < b) rotulo('CAFÉ INFINITO', elige(1180, W / 2), elige(300, 330), elige(190, 170), seg(t, a + .2, a + .7)); else if (t > c && t < d) globo('¡Ese café era MÍO!', elige(960, 540), elige(200, 330), elige(78, 78), { punta: [elige(1330, 740), elige(430, 700)], u: seg(t, c + .8, c + 1.1), max: elige(700, 700) }); else if (t > d) rotulo('¿Quién pagó?', W / 2, elige(270, 380), elige(180, 170), seg(t, d + .1, d + .5), { color: 'verde', anillo: 'rosa' });
}
