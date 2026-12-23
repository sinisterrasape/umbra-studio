// Ejemplo del API (copia la forma, no la historia): cuánto pesa una nube.
import { E, LIN, R, SU, T, back, elige, en, eo, forma, linea, medida, numero, objeto, persona, seg, suelo, texto, titular } from 'estilo';
export const EFECTOS = [[T[0].inicio + .3, 'lapiz_largo', .4], [T[1].inicio + .2, 'lapiz_largo', .4], [T[2].inicio + .5, 'sello', .4], [T[3].inicio + .2, 'lapiz', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), y = elige(830, 1280), nx = elige(1240, 560), ny = elige(480, 760) + Math.sin(t * 1.3) * 8;
  titular('¿Cuánto pesa una nube?', elige(120, 80), elige(190, 260), elige(120, 128), seg(t, a, a + 1.5), { max: elige(700, 900) }); numero(1, elige(1800, 990), elige(110, 200), seg(t, a + 1, a + 1.5));
  suelo(y, seg(t, a + .5, a + 1.5)); objeto('nube', nx, ny, elige(270, 260), { u: seg(t, a + 1, a + 2.1), t }); persona(elige(620, 220), y, elige(300, 300), { pose: t < b ? 'duda' : 'senala', t, alfa: seg(t, a + .8, a + 1.2) });
  const n = Math.floor(seg(t, b + .4, b + 2) * 14); for (let i = 0; i < n && t < c + .8; i++) objeto('gota', nx - 150 + (i % 7) * 50, ny + 90 + Math.floor(i / 7) * 62, 38, { color: 'tinta' });
  medida([nx - 230, ny - elige(300, 278)], [nx + 230, ny - elige(300, 278)], '1 km', seg(t, b + .3, b + 1.3), { dx: elige(0, 90) });
  if (t > c) { const u = back(seg(t, c, c + .5)), x = elige(1240, 560), q = y - 4; const cae = eo(seg(t, c + .5, c + 2.4)); for (let i = 0; i < Math.floor(cae * 10); i++) { const f = i % 5, h = i < 5 ? 0 : 1; en(x - elige(320, 260) + f * elige(170, 140) + h * 80 - 20, q - h * 96, { escala: u * elige(1, .88) }, () => { for (const p of [-30, 34]) forma(R(p - 11, -34, 22, 34, 3), 'gris'); forma(SU([[-46, -28], [-44, -72], [0, -92], [50, -78], [58, -34], [0, -24]], true, 5), 'gris'); linea(SU([[-72, -66], [-92, -44], [-86, -14], [-98, -6]]), { w: 15, color: 'tinta' }); linea(SU([[-72, -66], [-92, -44], [-86, -14], [-97, -7]]), { w: 6, color: 'gris' }); forma(E(-58, -72, 25, 23), 'gris'); forma(SU([[-46, -90], [-22, -92], [-18, -62], [-38, -52]], true, 5), 'gris'); forma(E(-68, -74, 3.6), 'tinta'); linea(LIN([57, -60], [68, -40]), {}); }); } }
  texto('= 100 elefantes', elige(1240, 600), elige(630, 1010), elige(100, 108), { align: 'center', color: 'rojo', u: seg(t, d, d + .9) });
}
