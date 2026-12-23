// Ejemplo del API (copia la forma, no la historia): un tren de tres ruedas que multiplica la velocidad.
import { COLOR, T, camara, claves, dato, eio, elige, engranar, eo, etiqueta, forma, lerp, pieza, seg, tenir, titular } from 'estilo';

export const EFECTOS = [[T[0].inicio + .2, 'golpe_suave', .3], [T[1].inicio + .2, 'engrane', .4], [T[2].inicio + .2, 'engrane', .4], [T[3].inicio, 'clic', .5]];
// módulo 1,5: las distancias entre ejes salen de los dientes
const M = 1.5, Z = [40, 12, 32, 10], A = [-38, 0], B = [A[0] + M * (Z[0] + Z[1]) / 2 * Math.cos(-.35), M * (Z[0] + Z[1]) / 2 * Math.sin(-.35)], C = [B[0] + M * (Z[2] + Z[3]) / 2 * Math.cos(.55), B[1] + M * (Z[2] + Z[3]) / 2 * Math.sin(.55)];
const base = pieza(forma.placa(forma.rect(128, 84, 36, -9, 1), 4), { color: COLOR.armazon, y: -4 });
const rueda = pieza(forma.engranaje(Z[0], M, 6), { color: COLOR.energia, x: A[0], z: A[1], y: 2 }), pinon = pieza(forma.engranaje(Z[1], M, 7, 0), { color: COLOR.transmision, x: B[0], z: B[1], y: 1.5 });
const rueda2 = pieza(forma.engranaje(Z[2], M, 5), { color: COLOR.transmision, x: B[0], z: B[1], y: 10 }), pinon2 = pieza(forma.engranaje(Z[3], M, 7, 0), { color: COLOR.control, x: C[0], z: C[1], y: 9 }), volante = pieza(forma.aro(15, 11, 4), { color: COLOR.control, x: C[0], z: C[1], y: 18 });
for (const [p, h, c] of [[A, 14, COLOR.energia], [B, 20, COLOR.transmision], [C, 24, COLOR.control]]) pieza(forma.cilindro(2.4, h), { color: c, x: p[0], z: p[1], y: h / 2 }); pieza(forma.caja(24, 2, 3), { color: COLOR.control, y: 20, en: volante }).position.y = 2;

export function dibujar(t) {
  const [az, el, radio, x, z] = claves(t, [[0, [28, 62, elige(66, 74), -9, 0]], [T[0].fin, [22, 50, elige(60, 72), -9, 0]], [T[1].inicio + 1, [10, 46, elige(50, 66), -14, 0]], [T[2].inicio + 1, [-8, 46, elige(46, 54), 8, 0]], [T[3].inicio + 1, [20, 56, elige(64, 74), elige(-22, -9), 0]]]); camara({ mira: [x, 6, z], az, el, radio, sube: elige(.03, .1) });
  const g = eio(seg(t, .3, 2)) * t * .5; rueda.rotation.y = -g; const g2 = engranar(g, Z[0], Z[1], -.35); pinon.rotation.y = -g2; rueda2.rotation.y = -g2; const g3 = engranar(g2, Z[2], Z[3], .55); pinon2.rotation.y = volante.rotation.y = -g3;
  [rueda, pinon, rueda2, pinon2, volante].forEach((m, i) => { const u = eo(seg(t, .1 + i * .12, .7 + i * .12)); m.position.y = [2, 1.5, 10, 9, 18][i] + (1 - u) * 50; }); const s = seg(t, T[1].inicio + .4, T[1].inicio + .8) * (1 - seg(t, T[2].inicio, T[2].inicio + .4)); tenir(pinon, COLOR.transmision, COLOR.acento, s);
  const q = (i, d) => seg(t, T[i].inicio + d, T[i].inicio + d + .8) * (1 - seg(t, T[i].fin, T[i].fin + .3));
  titular('Poca fuerza, *mucha velocidad*', { a: seg(t, .3, 1.2) * (1 - seg(t, T[1].inicio - .2, T[1].inicio + .1)), y: elige(150, 260), max: elige(1500, 940) });
  etiqueta([A[0] - 14, 8, A[1] + 18], 'Rueda motriz', { a: q(1, .6), x: elige(250, 60), y: elige(300, 400), detalle: '40 dientes', color: COLOR.energia }); etiqueta([B[0], 9, B[1] + 6], 'Piñón', { a: q(1, 1.1), x: elige(1560, 760), y: elige(780, 1180), detalle: '12 dientes' });
  etiqueta([C[0], 19, C[1]], 'Volante', { a: q(2, .8), x: elige(1500, 760), y: elige(250, 380), color: COLOR.control, detalle: 'gira 10 veces' }); dato('10,7', '×', 'más rápido que la primera rueda', { a: seg(t, T[3].inicio + .6, T[3].inicio + 1.5), y: elige(760, 1180), size: elige(130, 170) });
}
