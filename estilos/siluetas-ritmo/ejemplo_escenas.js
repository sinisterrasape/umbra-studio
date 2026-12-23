// Ejemplo del API (copia la forma, no la historia): por qué una canción te hace mover el pie.
import { R, SU, T, V, W, altavoz, atardecer, ave, bailarin, barras, elige, en, forma, golpe, palabra, pista } from 'estilo';
export const EFECTOS = Array.from({ length: Math.floor(T.duracion / 1) }, (_, i) => [i, 'clic', .3]);
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), s = elige(1010, 1370);
  if (t < b) { const y = elige(700, 1040); atardecer(y); for (let i = 0; i < 7; i++) ave(elige(760, 40) + i * elige(210, 160) + (t - a) * elige(60, 40), y - elige(430, 380) + Math.abs(i - 3) * 38, elige(74, 60), { fase: i * .7 }); palabra('¿Oyes eso?', elige(470, 540), elige(330, 330), elige(170, 150), { max: elige(800, 900) }); bailarin(elige(1560, 420), s - elige(20, 10), elige(480, 520), {}); return; }
  if (t < b) { pista(2, { x: elige(1380, 540), y: elige(560, 860) }); palabra('¿Oyes eso?', elige(600, 540), elige(430, 330), elige(210, 150), { max: elige(800, 900) }); bailarin(elige(1390, 540), s, elige(880, 780), {}); }
  else if (t < c) { pista(99, { color: 'azul' }); const n = elige(4, 2); for (let i = 0; i < n; i++) altavoz(W * (i + .5) / n, elige(330, 560), elige(210, 230), i % 2 ? 'amarillo' : 'claro'); barras(elige(880, 1340), elige(24, 14), elige(300, 420)); if (!V) palabra('PUM · PUM', W / 2, 700, 0.01); }
  else if (t < d) { pista(1, { desde: 1 }); const n = elige(5, 3); for (let i = 0; i < n; i++) bailarin(W * (i + .5) / n, s - (i % 2) * elige(40, 330) , elige(720, 640), { fase: i * 2, pelo: ['corto', 'mono', 'sombrero'][i % 3], vestido: i % 2 === 1 }); }
  else { pista(4, { color: 'amarillo' }); palabra('Tu cerebro baila antes que tú', W / 2, elige(330, 420), elige(180, 140), { color: 'tinta', max: elige(1700, 980) }); const g = golpe(); en(W / 2, elige(860, 1290), { giro: g.p * -18, escala: elige(4, 3.8) }, () => { forma(SU([[-70, -8], [-66, -60], [-28, -66], [-20, -34], [40, -22], [70, -8], [66, 2], [-66, 2]], true, 5), 'tinta'); forma(R(-68, -4, 138, 8, 3), 'claro'); }); }
}
