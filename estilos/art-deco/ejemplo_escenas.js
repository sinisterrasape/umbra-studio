// Ejemplo del API (copia la forma, no la historia): la carrera por el edificio más alto.
import { LIN, PAL, R, T, TAU, W, abanico, back, elige, eo, forma, hash, linea, marco, mezcla, rascacielos, rayos, recorta, seg, titulo } from 'estilo';
export const EFECTOS = [[T[0].inicio + .1, 'papel', .3], [T[1].inicio + .1, 'sello', .3], [T[2].inicio + .8, 'sello', .4], [T[3].inicio + .1, 'clic', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), m = W / 2, s = elige(880, 1330); marco(seg(t, a, a + 1.4));
  if (t < b) { abanico(m, elige(890, 1230), elige(430, 440), seg(t, a + .1, a + 1.4), { n: 11, escalon: .5 }); titulo('NUEVA YORK, 1929', m, elige(330, 560), elige(130, 120), seg(t, a + .4, a + 1.3)); return; }
  rayos(m, elige(560, 780), elige(1000, 1000), seg(t, b, b + 1), 32, mezcla(PAL.oro, PAL.papel, .72)); const h1 = elige(560, 760) * eo(seg(t, b + .1, b + 1.6)) + elige(0, 0), h2 = (elige(520, 700) * eo(seg(t, b + .5, b + 1.8)) + elige(210, 250) * back(seg(t, c + .6, c + 1.1)));
  for (let i = 0; i < elige(12, 7); i++) { const x = elige(200, 130) + i * elige(138, 137); const z = 110 + hash(i) * 150; forma(R(x - 48, s - z, 96, z), 'oscuro', { w: 2 }); } recorta(R(0, 0, W, s), () => { rascacielos(m - elige(300, 220), s, h1 || 1, 1, { w: elige(250, 270) }); rascacielos(m + elige(300, 220), s, h2 || 1, 1, { w: elige(250, 270) }); }); linea(LIN([elige(130, 110), s], [W - elige(130, 110), s]), { w: 6, color: 'oro' });
  if (t > c + .6) for (let i = 0; i < 12; i++) { const g = i * TAU / 12, r = 40 + 90 * seg(t, c + .6, c + 1.4); linea(LIN([m + elige(300, 220) + Math.cos(g) * r, s - h2 * 1.1 + Math.sin(g) * r], [m + elige(300, 220) + Math.cos(g) * (r + 34), s - h2 * 1.1 + Math.sin(g) * (r + 34)]), { color: 'claro', w: 5, alfa: 1 - seg(t, c + 1, c + 1.6) }); }
  if (t < c) titulo('DOS TORRES', m, elige(200, 270), elige(100, 108), seg(t, b + .2, b + .9)); if (t > d) { forma(R(m - elige(380, 400), elige(660, 1080), elige(760, 800), elige(190, 200), 6), 'oscuro', { w: 5 }); titulo('38 METROS', m, elige(786, 1206), elige(108, 112), seg(t, d + .1, d + .9)); }
}
