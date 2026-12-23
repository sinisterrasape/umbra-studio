// Ejemplo del API (copia la forma, no la historia): por qué un termo mantiene el calor.
import { COLOR, T, camara, claves, corte, eio, elige, eo, etiqueta, forma, grupo, lerp, pieza, seg, tenir, titular } from 'estilo';

export const EFECTOS = [[T[1].inicio, 'latigo', .3], [T[2].inicio + .4, 'golpe_suave', .4], [T[3].inicio + .8, 'clic', .5]];
// perfiles de revolución [radio, altura]: pared de fuera, pared de dentro y bebida
const fuera = pieza(forma.torno([[0, 0], [27, 0], [29, 3], [29, 78], [20, 92], [18.5, 92], [27.4, 77], [27.4, 4], [0, 4]]), { color: COLOR.blanco }), dentro = pieza(forma.torno([[0, 8], [21, 8], [23, 11], [23, 76], [17.8, 90], [17.8, 98], [16.2, 98], [16.2, 90], [21.6, 75], [21.6, 11.5], [0, 9.6]]), { color: COLOR.claro });
const agua = pieza(forma.torno([[0, 9.8], [21.4, 11.6], [21.4, 70], [0, 70]]), { color: COLOR.medio }), tapa = grupo({ y: 0 }); pieza(forma.cilindro(16, 14), { color: COLOR.oscuro, y: 97, en: tapa }); pieza(forma.torno([[0, 128], [22, 128], [24, 125], [24, 100], [22.4, 100], [22.4, 126], [0, 126]]), { color: COLOR.blanco, en: tapa });

export function dibujar(t) {
  const [az, el, radio, y] = claves(t, [[0, [20, 16, 88, 62]], [T[0].fin, [34, 14, 84, 62]], [T[1].inicio + 1.1, [58, 10, elige(74, 84), 66]], [T[2].inicio + 1, [62, 6, elige(54, 58), 50]], [T[3].inicio + 1, [40, 14, 96, 72]]]); camara({ mira: [0, y, 0], az, el, radio, sube: elige(.04, .1) });
  const c = eio(seg(t, T[1].inicio, T[1].inicio + 1)) * (1 - eio(seg(t, T[3].inicio, T[3].inicio + .8))); if (c > .001) corte('x', lerp(30, 0, c)); tapa.position.y = 24 * eo(seg(t, T[1].inicio + .6, T[1].inicio + 1.4)) * (1 - eio(seg(t, T[3].inicio, T[3].inicio + .8)));
  tenir(agua, COLOR.medio, COLOR.acento, seg(t, T[2].inicio + .3, T[2].inicio + .8));
  const q = (i, d) => seg(t, T[i].inicio + d, T[i].inicio + d + .8) * (1 - seg(t, T[i].fin, T[i].fin + .3)); titular('El calor *no tiene salida*', { a: seg(t, .2, 1.2) * (1 - seg(t, T[1].inicio - .1, T[1].inicio + .2)), y: elige(330, 240), max: elige(620, 940) });
  etiqueta([0, 60, 28.4], 'Pared de fuera', { a: q(1, 1), x: elige(330, 60), y: elige(380, 300), num: '01' }); etiqueta([0, 40, 22], 'Pared de dentro', { a: q(1, 1.5), x: elige(330, 60), y: elige(640, 1290), num: '02' });
  etiqueta([0, 50, -25.3], 'Aquí no hay aire', { a: q(2, .9), x: elige(1330, 640), y: elige(330, 1290), detalle: 'sin aire, el calor no pasa' }); titular('12 horas *caliente*', { a: seg(t, T[3].inicio + .8, T[3].inicio + 1.6), y: elige(330, 240), max: elige(600, 940) });
}
