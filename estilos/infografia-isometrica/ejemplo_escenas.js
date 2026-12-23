// Ejemplo del API (copia la forma, no la historia): del trigo al pan sobre una sola maqueta.
import { PAL, T, arbol, camino, camion, casa, claves, crecer, edificio, elige, enCamino, eio, ficha, haloText, g, hash, iso, nube, parcela, pin, seg, terreno, ve, W } from 'estilo';

const RUTA = [[-15, -4], [-15, 6], [0, 6], [0, -8], [13, -8], [13, 5]];
export const EFECTOS = [[T[0].inicio + .3, 'pluma', .4], [T[1].inicio, 'motor', .3], [T[3].inicio, 'papel', .4]];

export function dibujar(t) {
  const todo = { x: 0, y: 0, ancho: elige(54, 44) }, v = claves(t, [[T[1].inicio - .4, [0, 0, todo.ancho]], [T[1].inicio + .9, [-14, -3, elige(34, 26)]], [T[2].inicio - .3, [2, 0, elige(34, 28)]], [T[2].inicio + 1, [11, 3, elige(32, 26)]], [T[3].inicio - .2, [11, 3, elige(32, 26)]], [T[3].inicio + 1, [0, 0, todo.ancho]]]);
  ve({ x: v[0], y: v[1], ancho: v[2], sube: elige(1.5, 3) * v[2] / 50 });
  terreno(0, 0, 40, 26);
  parcela(-19, -12, 9, 10, PAL.mustard[0]); parcela(-20, 5, 40, 2, '#CDBf9F'.toUpperCase()); parcela(4, -13, 4, 26, PAL.blue[0]);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) { const u = seg(t, .1 + i * .05, .5 + i * .05), m = Math.sin(t * 2 + i + j * .6) * .12; crecer(-18.4 + i, -11.4 + j * 1.2, u, () => { iso.cone(m, 0, 0, .28, 1.5, PAL.mustard, { n: 5 }); }); }
  for (let i = 0; i < 26; i++) { const x = -9 + hash(i) * 12, y = -12 + hash(i + 50) * 9; crecer(x, y, seg(t, .4 + i * .02, .9 + i * .02), () => arbol(0, 0, { s: .8 + hash(i + 9) * .5, redondo: i % 3 === 0 })); }
  const u1 = seg(t, .5, 1.1), u2 = seg(t, .8, 1.4); crecer(-13, 8.4, u1, () => casa(-2, -1.4, 5, 3.4, 3)); crecer(13, 9, u2, () => edificio(-3, -2, 6, 4, 5, PAL.red, { letrero: 'PAN' }));
  crecer(16, -4, u2, () => edificio(-1.5, -1.5, 3, 3, 7, PAL.cream)); crecer(10.5, 1, u2, () => casa(-1.5, -1.5, 3, 3, 2.4, { tejado: PAL.blue }));
  iso.box(3.6, -9, .1, 4.8, 2, .35, PAL.stone, { bias: -2 });
  const s = eio(seg(t, T[1].inicio, T[2].fin)); camino(RUTA, s); const p = enCamino(RUTA, s); if (t > T[1].inicio - .3) { iso.push(p.x, p.y, .4 * +(p.x > 3 && p.x < 9 && p.y < -6), p.ang); camion(); iso.pop(); }
  nube(-6 + t * .5, -6, 11); nube(9 + t * .4, 2, 13, .8); iso.flush();
  const q = (i, d = 0) => seg(t, T[i].inicio + d, T[i].inicio + d + 1) * (1 - seg(t, T[i].fin + .1, T[i].fin + .5));
  pin(iso, -14, -7, 1.5, { title: 'COSECHA', num: '320', unit: 'kg', up: elige(110, 300), dir: 1, a: q(1, .7), ns: elige(60, 84), ts: elige(30, 40) }); pin(iso, 13, 9, 5, { title: 'HORNO', num: '220', unit: '°C', up: elige(150, 260), dir: -1, a: q(2, .9), ns: elige(60, 84), ts: elige(30, 40) });
  const a = seg(t, .2, .9) * (1 - seg(t, T[1].inicio - .4, T[1].inicio)); if (a) { g.globalAlpha = a; haloText(g, 'DEL TRIGO AL PAN', elige(90, W / 2), elige(150, 270), { font: `700 ${elige(68, 96)}px Jost`, align: elige('left', 'center'), hw: 14 }); g.globalAlpha = 1; }
  ficha(elige(1330, 170), elige(90, 210), elige(500, 740), 'DE UN VISTAZO', [['CAMINO', '46', 'km'], ['TIEMPO', '9', 'h']], seg(t, T[3].inicio + .8, T[3].inicio + 1.4));
}
