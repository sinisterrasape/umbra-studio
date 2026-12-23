// Ejemplo del API (copia la forma, no la historia): qué puedes llevar en la maleta de mano.
import { DENTRO, T, caza, consola, eio, elige, en, eo, ficha, lerp, maleta, seg, visor } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'papel', .3], [T[1].inicio + .3, 'clic', .5], [T[2].inicio + .2, 'clic', .5], [T[3].inicio + .4, 'sello', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), entra = eo(seg(t, a, a + 1.6)), z = lerp(1, 1.5, eio(seg(t, b - .2, b + .7)) * (1 - eio(seg(t, c - .4, c + .3)))), e = elige(1, .86); consola('CONTROL 03', 'cinta 0,20 m/s'); let fx = lerp(-1300, 0, entra);
  visor(() => en(0, 0, { escala: e * z }, () => en(z > 1 ? -(z - 1) * -330 : 0, z > 1 ? (z - 1) * 170 : 0, {}, () => { maleta(980, 640); en(-300, -120, { giro: -12 }, () => DENTRO.bateria(280)); en(40, -110, { giro: 6 }, () => DENTRO.portatil(290)); en(-330, 160, {}, () => DENTRO.zapato(230)); en(330, 110, { giro: 14 }, () => DENTRO.botella(300)); en(130, 170, { giro: 70 }, () => DENTRO.tijeras(270)); en(-70, 180, { giro: -10 }, () => DENTRO.llaves(200)); en(400, -170, {}, () => DENTRO.reloj(170)); })), { dx: fx });
  if (t < b) ficha('Tu maleta', [['Objetos', String(Math.round(7 * entra))], ['Orgánico', 'naranja'], ['Metal', 'azul'], ['Mezcla', 'verde']].slice(0, elige(4, 3)), seg(t, a + .6, a + 1.8));
  else if (t < c) { caza(elige(-203, -174), elige(-52, -45), 440 * e, 330 * e, 'BATERÍA', seg(t, b + .5, b + 1)); ficha('Batería', [['Capacidad', '20 000 mAh'], ['Energía', '74 Wh']], seg(t, b + .6, b + 1.9), { veredicto: 'PUEDE PASAR', ok: true }); }
  else if (t < d) { caza(330 * e, 110 * e, 200 * e, 340 * e, 'AGUA', seg(t, c + .3, c + .8), 'rojo'); ficha('Botella', [['Contiene', '500 ml'], ['Límite', '100 ml']], seg(t, c + .4, c + 1.7), { veredicto: 'NO PASA', ok: false }); }
  else { caza(330 * e, 110 * e, 200 * e, 340 * e, '', 1, 'rojo'); caza(130 * e, 170 * e, 320 * e, 220 * e, 'TIJERAS', seg(t, d + .1, d + .5), 'rojo'); ficha('Resumen', [['Pasan', '5'], ['Se quedan', '2']], seg(t, d + .3, d + 1.6), { veredicto: 'REVISAR', ok: false }); }
}
