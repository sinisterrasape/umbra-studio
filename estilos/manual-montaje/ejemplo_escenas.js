// Ejemplo del API (copia la forma, no la historia): montar un taburete en tres pasos.
import { PAL, T, add3, back, box, clickMark, cross, cuantos, cyl, dashed3, elige, entra, eo, g, lupa, paso, persona, planeArrow, recuadro, seg, tick, vista, W } from 'estilo';

export const EFECTOS = [[T[0].inicio + .3, 'papel', .4], [T[1].inicio + 1.1, 'clic', .6], [T[2].inicio + 1.2, 'clic', .6], [T[3].inicio + .4, 'pluma', .4]];
const PATAS = [[-24, -24], [24, -24], [-24, 24], [24, 24]];

function pata(v, x, z, d, nueva, o = {}) { cyl(v, add3([x, 0, z], d), add3([x, 48, z], d), 3.4, nueva ? PAL.neu : PAL.part, o); }
function asiento(v, d, nueva) { box(v, add3([-32, 48, -32], d), add3([32, 55, 32], d), nueva ? PAL.neu : PAL.part, { bias: 40 }); }

export function dibujar(t) {
  if (t < T[1].inicio - .15) {                                   // piezas sueltas
    const u = (d) => back(seg(t, d, d + .5), 1.2), q = elige([[560, 560], [1390, 600]], [[540, 640], [540, 1190]]);
    if (u(.2) > 0) { const v = vista({ cx: q[0][0], cy: q[0][1], ancho: 170 / u(.2) }); asiento(v, [0, -48, 0]); v.flush(g); cuantos(1, q[0][0] - elige(380, 420), q[0][1], u(.5)); }
    if (u(.7) > 0) { const v = vista({ cx: q[1][0], cy: q[1][1], ancho: 170 / u(.7) }); for (let i = 0; i < 4; i++) pata(v, -36 + i * 24, 36 - i * 24, [0, 0, 0]); v.flush(g); cuantos(4, q[1][0] - elige(420, 420), q[1][1] - 60, u(1)); }
    return;
  }
  if (t < T[2].inicio - .15) {                                   // paso 1: las patas entran en el asiento
    const a = T[1].inicio, v = vista({ ancho: elige(190, 150), cy: elige(680, 1080) }); paso(1, seg(t, a, a + .4));
    const y = [0, 40, 0]; box(v, add3([-32, 48, -32], [0, 0, 0]), [32, 55, 32], PAL.part, { depth: 900 });
    PATAS.forEach(([x, z], i) => { const u = seg(t, a + .4 + i * .15, a + 1 + i * .15), d = entra(u, [0, -y[1], 0]); if (u < 1) dashed3(v, [x, 48, z], add3([x, 48, z], d)); pata(v, x, z, d, true); });
    const q = v.P([32, 48, 32]); v.flush(g); const k = seg(t, a + 1.1, a + 1.3) * (1 - seg(t, a + 1.8, a + 2)); if (k) { g.globalAlpha = k; clickMark(g, q[0] + 20, q[1] + 20, 34, .8, 6); g.globalAlpha = 1; } return;
  }
  if (t < T[3].inicio - .15) {                                   // paso 2: bien y mal
    const a = T[2].inicio, w = elige(740, 860), h = elige(620, 500); paso(2, seg(t, a, a + .4), { y: elige(230, 300) });
    [[elige(300, 180), elige(270, 330)], [elige(1100, 180), elige(270, 860)]].forEach(([x, y], i) => recuadro(x + elige(0, 40), y, w - elige(40, 80), h, seg(t, a + .3 + i * .5, a + .8 + i * .5), () => {
      const v = vista({ cx: x + w * .46, cy: y + h * .72, ancho: elige(210, 250) }); PATAS.forEach(([p, z], j) => pata(v, p, z, i || j !== 3 ? [0, 0, 0] : [0, 14, 0], false)); asiento(v, [0, 0, 0], false); v.flush(g);
      (i ? tick : cross)(g, x + w - 150, y + 100, 90 * eo(seg(t, a + 1 + i * .5, a + 1.3 + i * .5)), 16); })); return;
  }
  const a = T[3].inicio, v = vista({ cx: elige(820, 400), cy: elige(720, 1080), ancho: elige(170, 200) }); PATAS.forEach(([x, z]) => pata(v, x, z, [0, 0, 0])); asiento(v, entra(seg(t, a, a + .5), [0, 30, 0]), true); v.flush(g);
  persona(elige(1290, 850), elige(840, 1290), elige(430, 430), 'bien', { espejo: true });
}
