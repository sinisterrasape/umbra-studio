// Ejemplo del API (copia la forma, no la historia): el viaje de una gota.
import { E, H, SU, T, W, aguada, camara, capa, claves, elige, florece, forma, hash, lejania, lema, linea, lluvia, objeto, seg } from 'estilo';
export const EFECTOS = [[T[1].inicio, 'papel', .25], [T[3].inicio, 'papel', .25]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), s = elige(700, 1120), f = Math.hypot(W, H); camara({ x: W / 2 + (t - 6) * 9, y: H / 2, z: 1.06 });
  florece(W * .7, elige(260, 420), f, seg(t, a, a + 2.2), () => { capa(.2); aguada(-60, s, t < c ? 'azul' : 'gris', .75); if (t < c) forma(E(elige(1420, 800), elige(250, 380), 90), 'amarillo'); capa(.35); lejania(s - 140, 300, '#a9c0c4', 1); capa(.55); lejania(s - 60, 280, '#86a89f', 4); });
  capa(.8); florece(W * .3, s, f, seg(t, a + .8, a + 2.8), () => { lejania(s + 10, 210, 'verde', 7, 'bosque'); aguada(s + 60, s - 120, 'bruma', .85); });
  capa(1); florece(elige(960, 540), s + 60, f, seg(t, b, b + 1.6), () => { forma(SU([[-250, s + 40], [W * .3, s + 30], [W * .6, s + 46], [W + 250, s + 34], [W + 250, H + 200], [-250, H + 200]], true, 6), 'azul'); for (let i = 0; i < 12; i++) linea(SU([[hash(i) * W, s + 80 + i * elige(24, 60)], [hash(i) * W + 90, s + 74 + i * elige(24, 60)], [hash(i) * W + 200 + Math.sin(t + i) * 20, s + 82 + i * elige(24, 60)]]), { color: 'claro', w: 5, alfa: .6 }); });
  if (t < c + .4) { const y = claves(t, [[b + .8, s + 40], [c + .3, elige(230, 360)]]); for (let i = 0; i < 7; i++) objeto('gota', elige(560, 270) + i * elige(130, 90), y + Math.sin(t * 2 + i) * 26 + 60, 60, { alfa: seg(t, b + .8, b + 1.2) * (1 - seg(t, c - .2, c + .4)) * .8 }); }
  florece(elige(960, 540), elige(260, 420), elige(900, 760), seg(t, c, c + 1.3), () => { for (let i = 0; i < 4; i++) objeto('nube', elige(500, 250) + i * elige(320, 220), elige(330, 520) + (i % 2) * 40, 190, { color: ['gris', '#8b9aa0', 'gris', '#9aa8ab'][i] }); }); if (t > d) lluvia(t, 150, .5 * seg(t, d, d + .6));
  lema('La misma agua', elige(130, 540), elige(180, 250), elige(110, 116), seg(t, a + 1, a + 2) * (1 - seg(t, c - .3, c)), { align: elige('left', 'center') }); lema('desde siempre', elige(1180, 540), elige(850, 1290), elige(96, 108), seg(t, d + .4, d + 1.4), { align: elige('left', 'center'), color: 'claro', sub: false });
}
