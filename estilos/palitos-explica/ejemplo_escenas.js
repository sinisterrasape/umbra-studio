// Ejemplo del API (copia la forma, no la historia): seis personas te separan de cualquiera.
import { LIN, T, W, elige, lazo, linea, nodo, pie, seg, texto, titular } from 'estilo';
export const EFECTOS = [[T[1].inicio + .2, 'clic', .4], [T[2].inicio + .2, 'clic', .3], [T[3].inicio + .4, 'sello', .35]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), n = 7, y = elige(750, 1120), sep = elige(250, 136), x0 = W / 2 - sep * 3, h = elige(330, 270);
  titular(t < d ? '¿Cuántas personas te separan de *cualquiera?*' : 'Solo *seis.*', elige(130, 80), elige(190, 280), elige(92, 100), seg(t, t < d ? a : d, (t < d ? a : d) + 1), { max: elige(1400, 920) });
  linea(LIN([elige(130, 60), y + 24], [W - elige(130, 60), y + 24]), { color: 'gris', w: 4, u: seg(t, a + .3, a + 1.2) });
  for (let i = 0; i < n; i++) { const ex = i === 0 || i === 6, k = ex ? seg(t, a + .8 + i * .08, a + 1.3 + i * .08) : seg(t, b + i * .22, b + .4 + i * .22), pasa = seg(t, c + .2, c + 2) * 6; nodo(x0 + i * sep, y, h, k, { activo: ex || (t > c && pasa >= i), t, pose: t > d + .2 ? { d: [100 + Math.sin(t * 6 + i) * 8, 0], i: [-100 - Math.sin(t * 6 + i) * 8, 0] } : ex && t < b ? 'saluda' : 'normal' }); if (i < 6) lazo([x0 + i * sep + 20, y - h * .72], [x0 + (i + 1) * sep - 20, y - h * .72], seg(t, b + .3 + i * .22, b + .7 + i * .22), { alto: elige(110, 80), color: pasa >= i + 1 && t > c ? 'rojo' : 'tinta', p: t > c ? pasa - i : 0 }); if (i) texto(String(i), x0 + i * sep - sep / 2, y + 90, 46, { align: 'center', color: 'rojo', alfa: seg(t, c + i * .3, c + .2 + i * .3) }); }
  pie('tú', x0, y + 145, seg(t, a + 1, a + 1.4)); pie('un extraño', x0 + 6 * sep - elige(0, 40), y + 145, seg(t, a + 1.4, a + 1.8));
}
