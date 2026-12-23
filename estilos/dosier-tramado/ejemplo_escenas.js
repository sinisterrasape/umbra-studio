// Ejemplo del API (copia la forma, no la historia): la bombilla que se fabricó para fundirse.
import { E, H, K, T, W, back, bloque, camara, cinta, elige, eo, forma, marca, objeto, persona, seg, sello, texto, tramado } from 'estilo';
export const EFECTOS = [[T[0].inicio + .3, 'papel', .5], [T[1].inicio + .1, 'papel', .5], [T[2].inicio + .2, 'papel', .5], [T[3].inicio + .4, 'sello', .6]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), g = K.c; camara({ x: W / 2, y: H / 2, z: 1 + (t % 3) * .008 });
  const r = back(seg(t, a, a + .6)); forma(E(elige(1300, 640), elige(470, 830), elige(330, 330) * r), 'rojo', { volumen: false }); const ent = (i) => (1 - eo(seg(t, i, i + .5)));
  if (t < c) { tramado(elige(1090, 560), elige(80, 520) + ent(a + .2) * -900, 420, 720, () => { objeto('bombilla', 210, 700, 680, { t }); }, { giro: Math.sin(t) * 2 - 6 }); }
  if (t > b && t < c) { const S = elige([[170, 440], [480, 440]], [[60, 880], [330, 900]]); S.forEach(([x, y], i) => tramado(x + ent(b + i * .3) * -900 * (i ? -1 : 1), y, 270, 460, () => persona(135, 455, 430, { ropa: i ? 'verde' : 'azul', pantalon: 'morado', pelo: i ? 'sombrero' : 'corto', bigote: true, espejo: i > 0, pose: 'brazos' }), { giro: i ? 3 : -3, punto: 6 })); cinta(S[0][0] + 130, S[0][1] - 6, 170, -7); }
  if (t > c) { const v = [2500, 1000], X = elige([1060, 1420], [380, 700]), y0 = elige(820, 1290); v.forEach((n, i) => { const h = n * elige(.23, .27) * eo(seg(t, c + .2 + i * .6, c + 1 + i * .6)); g.fillStyle = i ? '#15130f' : '#f6f2e8'; g.fillRect(X[i], y0 - h, 230, h); if (h > 10) texto(n + ' h', X[i] + 115, y0 - h - 22, 74, { titulo: true, align: 'center', color: 'claro', borde: 'tinta', wb: 14 }); }); }
  bloque(t < b ? ['1924', 'UNA REUNIÓN', 'SECRETA'] : t < c ? ['5 FABRICANTES', 'UN PACTO'] : ['MENOS HORAS', 'MÁS VENTAS'], elige(110, 70), elige(230, 280), elige(116, 118), seg(t, t < b ? a + .2 : t < c ? b + .1 : c + .1, (t < b ? a : t < c ? b : c) + 1.2), { rojo: t < b ? 0 : 1 }); texto('Expediente 24/B', elige(116, 76), elige(110, 150), 36, { alfa: seg(t, a, a + .3) });
  if (t > d) { marca(elige(1535, 815), elige(700, 1140), elige(200, 190), elige(190, 210), seg(t, d + .2, d + .9)); sello('OBSOLETA', elige(470, 540), elige(700, 760), elige(130, 150), seg(t, d + .4, d + .65)); }
}
