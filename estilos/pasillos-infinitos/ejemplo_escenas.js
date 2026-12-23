// Ejemplo del API (copia la forma, no la historia): el pasillo que no está en los planos.
import { M, T, W, camaraVieja, camina, corte, elige, laberinto, lerp, presencia, seg, texto } from 'estilo';
export const EFECTOS = [[T[0].inicio + .1, 'clic', .5], [T[1].inicio, 'papel', .3], [T[2].inicio + .1, 'papel', .4], [T[3].inicio, 'clic', .6]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), z = t < d ? -(t - a) * .9 : -(d - a) * .9 + (t - d) * 2.4, apaga = t > c + .8 && t < c + 1.5 ? (Math.floor(t * 14) % 2 ? .1 : .7) : 1;
  M.fotograma(() => { camina(z, { mira: t > b && t < c ? Math.sin((t - b) * 1.4) * 24 : 0, sacude: t > d ? 3 : 1 }); laberinto(z, { luz: apaga, recto: t > c }); if (t > c + 1.5) presencia(.4, z - lerp(17, 11, seg(t, c + 1.5, d + 2)), 2.5); }, { niebla: ['#5c5128', 8, 46 * lerp(1, .6, seg(t, c, d))] });
  camaraVieja(); if (t < b) texto('Nivel 0', W / 2, elige(760, 1180), elige(150, 160), { align: 'center', color: 'claro', alfa: seg(t, a + .5, a + 1) * (1 - seg(t, b - .5, b - .1)) }); corte(seg(t, c - .12, c + .1)); if (t > d) corte(seg(t, d - .05, d + .12));
}
