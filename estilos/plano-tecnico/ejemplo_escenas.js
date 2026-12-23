// Ejemplo del API (copia la forma, no la historia): un molino que se dibuja, se acota, muestra su engranaje y gira.
import { FONT, HOJA, LW, T, TAU, balloon, cajetin, circ, claves, dim, eio, elige, encuadre, eo, gearPts, hatch, line, marco, rect, seg, sello, solid, text, xf } from 'estilo';

export const EFECTOS = { horizontal: [[T[0].inicio + .2, 'lapiz_largo', .4], [T[1].inicio, 'lapiz', .35], [T[3].inicio + .6, 'sello', .6]], vertical: [[T[0].inicio + .2, 'lapiz_largo', .4], [T[3].inicio + .6, 'sello', .6]] };

export function dibujar(t) {
  const [X, Y] = elige([1120, 1420], [900, 1980]);        // base del molino en el papel
  // cámara: hoja entera → acercarse al engranaje → volver
  const z0 = elige(.6, .6), lejos = [HOJA[0] / 2, HOJA[1] / 2, z0], cerca = elige([X + 60, Y - 640, 1.35], [X, Y - 640, 1.25]);
  const [cx, cy, z] = claves(t, [[T[2].inicio - .5, lejos], [T[2].inicio + .8, cerca], [T[3].inicio - .3, cerca], [T[3].inicio + .8, lejos]]); encuadre({ x: cx, y: cy, z });
  marco(seg(t, 0, 1.2));
  const u = (a, d = .9) => eo(seg(t, a, a + d)), t0 = T[0].inicio, giro = eio(seg(t, T[2].inicio, T[2].inicio + 1.5)) * (t - T[2].inicio) * .8;
  // suelo y torre
  line([[X - 520, Y], [X + 640, Y]], { u: u(t0 + .1), w: LW.det }); for (let i = 0; i < 18; i++) line([[X - 500 + i * 62, Y + 4], [X - 530 + i * 62, Y + 34]], { u: u(t0 + .5 + i * .02, .2), w: LW.hair, nib: false });
  solid([[X - 230, Y], [X + 230, Y], [X + 150, Y - 800], [X - 150, Y - 800]], { u: u(t0 + .4, 1.4) });
  line([[X - 172, Y - 800], [X - 100, Y - 950], [X + 100, Y - 950], [X + 172, Y - 800]], { closed: true, u: u(t0 + 1.1), w: LW.out });
  solid([...circ(X, Y - 170, 62, 20, Math.PI, TAU), [X + 62, Y], [X - 62, Y]], { u: u(t0 + 1.4), w: LW.det });
  // corte con el engranaje, visible desde la línea 2
  const k = u(T[2].inicio - .1, .8); if (k > 0) { const s = rect(X - 120, Y - 700, X + 120, Y - 420); solid(s, { u: k, w: LW.det }); hatch(rect(X - 120, Y - 460, X + 120, Y - 420), { u: k }); solid(gearPts(X - 34, Y - 585, 16, 7, giro), { u: k, w: LW.det }); solid(gearPts(X - 34 + 87.5 + 0.5, Y - 585, 9, 7, -giro * 16 / 9 + .35), { u: k, w: LW.det }); line(circ(X - 34, Y - 585, 14), { u: k }); }
  // aspas
  for (let i = 0; i < 4; i++) { const p = [[-16, 0], [16, 0], [12, -560], [92, -560], [92, -140], [16, -140]], a = i * Math.PI / 2 + .4 + giro * .5, q = u(t0 + 1.5 + i * .18); line(xf([[0, 0], [0, -570]], X, Y - 870, a), { u: q, w: LW.out }); line(xf(p.slice(2), X, Y - 870, a), { u: q, w: LW.det }); for (let j = 1; j < 7; j++) line(xf([[14, -140 - j * 60], [92, -140 - j * 60]], X, Y - 870, a), { u: q, w: LW.hair, nib: false }); }
  solid(circ(X, Y - 870, 34), { u: u(t0 + 1.4) });
  // cotas y despiece
  const t1 = T[1].inicio; dim([X - 230, Y], [X - 230, Y - 950], -elige(420, 380), '18 m', { u: u(t1), size: 54 }); dim([X - 230, Y], [X + 230, Y], elige(80, 120), '6 m', { u: u(t1 + .5), size: 54 });
  balloon([X + 60, Y - 900], [X + elige(620, 560), Y - 1120], 1, { u: u(t1 + 1), r: 40 }); balloon([X + 190, Y - 350], [X + elige(640, 600), Y - 420], 2, { u: u(t1 + 1.2), r: 40 });
  const [bx, by] = elige([1960, 420], [180, 330]); text('MOLINO DE VIENTO', bx, by, { size: elige(108, 140), u: u(t0 + .2, 1.6) }); text('CÓMO EL AIRE MUEVE LA PIEDRA', bx, by + 70, { size: elige(44, 50), font: FONT.tech, u: u(t0 + 1.2, 1.2), v: .85 });
  if (elige(1, 0)) cajetin(2240, 1180, 780, [['PIEZA 1', 'Eje de las aspas'], ['PIEZA 2', 'Torre de piedra'], ['ESCALA', '1 : 50']], { u: u(t1 + .6, 1.6), alto: 120 });
  sello('APROBADO', elige(2560, 900), elige(860, 2200), { a: t > T[3].inicio + .6 ? 1 : 0, size: elige(110, 130) });
}
