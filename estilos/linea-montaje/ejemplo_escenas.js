// Ejemplo del API (copia la forma, no la historia): la fábrica que lleva una carta hasta tu buzón.
import { C, R, T, TAU, caballete, caja, camara, cartel, cinta, claves, elige, en, engranaje, eio, eo, forjado, forma, humo, indicador, lampara, linea, llamada, operario, placa, PL, ruta, sala, seg, sombra, tubo, W, E } from 'estilo';

export const EFECTOS = [[T[0].inicio + .2, 'golpe_suave', .3], [T[1].inicio, 'motor', .3], [T[2].inicio + .5, 'sello', .6], [T[3].inicio + .6, 'pluma', .4]];
const CINTA = 760, SUELO = 1000;
function carta(x, y, k = 1, sello = 0) { en(x, y, { escala: k }, () => { sombra(R(-60, -78, 120, 78, 4), 8, 6); forma(R(-60, -78, 120, 78, 4), C.crema, 3); linea([[-60, -76], [0, -34], [60, -76]], 3); if (sello) forma(R(26, -30, 24, 22, 2), C.rojo, 2.4); }); }

export function dibujar(t) {
  // un solo mundo de 5000 de ancho; la cámara recorre la fábrica. En vertical se acerca más a cada estación.
  const z = elige([.92, 1.02, 1.1, 1.02], [.88, .92, 1, .92]), y = elige([600, 640, 640, 640], [600, 660, 660, 660]), c = claves(t, [[T[0].fin - .2, [640, y[0], z[0]]], [T[1].inicio + 1, [1900, y[1], z[1]]], [T[1].fin, [2000, y[1], z[1]]], [T[2].inicio + .9, [3080, y[2], z[2]]], [T[2].fin, [3120, y[2], z[2]]], [T[3].inicio + 1, [4260, y[3], z[3]]]]);
  camara({ x: c[0], y: c[1] + elige(0, 120), z: c[2] }); const av = t * 260;
  // fondo: nave en sección
  forma(R(1300, 120, 2360, SUELO - 80, 10), C.fondo, 5); forjado(1300, 90, 2360, 36); linea([[-600, SUELO], [5400, SUELO]], 5);
  cartel(230, 210, 820, 'LA FÁBRICA DE CARTAS', { size: 104, sub: 'De tu mano a otro buzón' });
  // 1. clasificar
  const s1 = sala(1480, 210, 900, 830, C.verde); lampara(1700, 226, 330); engranaje(2120, 400, 92, 12, t * 60); engranaje(2262, 460, 58, 8, -t * 90 + 14, C.rosa); indicador(1900, 370, 48, .5 + .4 * Math.sin(t * 3)); placa(1520, 246, 'CLASIFICAR', { num: 1 });
  // 2. sellar
  const s2 = sala(2660, 210, 820, 830, C.sol); placa(2700, 246, 'SELLAR', { num: 2 }); lampara(3340, 226, 330);
  tubo([[2380, 520], [2520, 520], [2520, 340], [2660, 340]], 54, C.rosa, C.rosaC); for (let i = 0; i < 6; i++) caballete(240 + i * 860, CINTA + 20, SUELO);
  cinta([-500, CINTA], [4100, CINTA], av);
  const golpe = Math.max(0, Math.sin((t - T[2].inicio) * TAU / 1.2 - 1.2)), baja = 210 * Math.pow(golpe, 3); linea([[3070, 420], [3070, 470 + baja]], 26, C.tinta, { fija: 1 }); forma(R(2990, 360, 160, 70, 6), C.rojo, 3.4); forma(R(3010, 460 + baja, 120, 46, 4), C.paredO, 3.4);
  for (let i = -2; i < 9; i++) { const x = i * 520 + (av % 520) - 60; if (x > -500 && x < 4090) carta(x, CINTA - 16, 1.05, x > 3080); }
  operario(1640, CINTA + 230, { s: 2.3, delante: [95 + 20 * Math.sin(t * 5), 20], casco: C.sol }); operario(2010, CINTA + 230, { s: 2.3, espejo: true, delante: [120, 10 + 20 * Math.sin(t * 4)], bata: C.verdeC });
  operario(3330, CINTA + 230, { s: 2.3, espejo: true, delante: [160 - 40 * golpe, 10] }); operario(760, SUELO, { s: 2.4, anda: t * 7, lleva: () => carta(6, 26, .3) });
  // 3. entregar
  linea([[4470, 470], [4470, 580]], 4); placa(4330, 400, 'ENTREGAR', { num: 3 }); const r = [[4090, CINTA - 16], [4170, CINTA - 60], [4330, CINTA - 130], [4460, CINTA - 88]], u = eio(seg(t, T[3].inicio + .2, T[3].inicio + 1.1)); forma(R(4520, CINTA, 34, SUELO - CINTA, 0), C.rosaO, 3.4); if (t > T[3].inicio) { const p = ruta(r, u); carta(p[0], p[1] + 30, 1.05, 1); }
  sombra(R(4400, CINTA - 180, 280, 190, 20)); forma(R(4400, CINTA - 180, 280, 190, 20), C.rojo, 4); forma(R(4425, CINTA - 118, 150, 16, 6), C.tinta, 0); const b = eo(seg(t, T[3].inicio + 1.2, T[3].inicio + 1.6)); en(4640, CINTA - 150, { giro: -90 * b }, () => { linea([[0, 0], [70, 0]], 9, C.tinta, { fija: 1 }); forma(R(44, -30, 44, 30, 3), C.sol, 3); });
  operario(4180, SUELO, { s: 2.5, delante: [130, 25], bata: C.solC, casco: C.verde }); humo(3560, 80, t);
  llamada(3070, 480 + baja, 2990, 560, 'UNA AL SEGUNDO', { a: seg(t, T[2].inicio + 1, T[2].inicio + 1.6), size: 36 });
}
