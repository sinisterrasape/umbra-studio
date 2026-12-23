// Ejemplo del API (copia la forma, no la historia): cómo se forma un hábito.
import { E, H, LIN, T, W, back, banderola, camara, claves, dato, elige, flecha, linea, objeto, paso2, persona, seg, vineta } from 'estilo';
export const EFECTOS = [[T[0].inicio + .3, 'papel', .4], [T[1].inicio + .2, 'lapiz', .4], [T[2].inicio + .2, 'lapiz', .4], [T[3].inicio + .6, 'sello', .4]];
const P = elige([[110, 300], [700, 300], [1290, 300]], [[80, 330], [590, 330], [335, 830]]), w = elige(500, 410), h = elige(420, 420);
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio); camara({ x: W / 2, y: claves(t, [[a, H / 2 + 20], [b, H / 2]]), z: claves(t, [[a, 1.06], [b, 1]]) });
  banderola('CÓMO NACE UN HÁBITO', W / 2, elige(140, 190), elige(92, 82), seg(t, a, a + 1.4));
  vineta(1, 'SEÑAL', ...P[0], w, h, seg(t, a + 1.2, a + 2.4), () => { objeto('telefono', -90, 120, 210, {}); for (const r of [40, 62]) linea(E(-30, -90, r, r, -1.2, .2), { w: 5 }); persona(100, 150, 230, { cara: 'susto', t, mira: -.3 }); });
  paso2(elige(655, 540), elige(510, 540), seg(t, b, b + .4)); vineta(2, 'RUTINA', ...P[1], w, h, seg(t, b + .2, b + 1.4), () => { linea(LIN([-210, 150], [210, 150]), {}); persona(-10, 148, 250, { pose: 'corre', anda: t * 9, t, cara: 'feliz' }); for (let i = 0; i < 3; i++) linea(LIN([-190 + i * 14, -20 + i * 50], [-110 + i * 6, -20 + i * 50]), { w: 4 }); });
  paso2(elige(1245, 850), elige(510, 800), seg(t, c, c + .4), elige(0, 125)); vineta(3, 'PREMIO', ...P[2], w, h, seg(t, c + .2, c + 1.4), () => { objeto('trofeo', -80, 140, 230, { color: 'amarillo' }); persona(110, 150, 230, { pose: 'celebra', cara: 'feliz', t }); for (let i = 0; i < 5; i++) objeto('chispa', -150 + i * 75, -90 - (i % 2) * 40, 36 * back(seg(t, c + 1 + i * .1, c + 1.4 + i * .1)), { color: 'amarillo' }); });
  dato('66 DÍAS', W / 2, elige(850, 1340), elige(92, 84), seg(t, d + .2, d + 1.4), { nota: null }); if (t > d) flecha(elige([P[2][0] + w * .6, 750], [P[2][0] - 14, 1150]), elige([P[0][0] + w * .4, 740], [P[0][0] + w * .3, 770]), { curva: elige(-60, -70), u: seg(t, d, d + .8), w: 6 });
}
