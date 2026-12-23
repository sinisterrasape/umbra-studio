// Ejemplo del API (copia la forma, no la historia): el café que no cierra nunca.
import { R, T, V, W, elige, enciende, letrero, muro, reflejo, signo, tubo } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'clic', .5], [T[1].inicio + .1, 'clic', .5], [T[2].inicio + .1, 'clic', .5], [T[3].inicio + .1, 'clic', .6]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), y = elige(930, 1500), B = enciende;
  if (t < b) { muro(y, { luces: [[W / 2, elige(480, 760), W * .7, '#ff5a7a']] }); letrero('Abierto', elige(690, 540), elige(500, 650), elige(270, 250), 'rosa', B(a + .2, 1)); letrero('de noche', elige(700, 540), elige(700, 860), elige(130, 140), 'azul', B(a + .8, 2)); signo('luna', elige(1420, 540), elige(480, 1130), elige(500, 380), 'amarillo', B(a + 1.2, 3)); }
  else if (t < c) { muro(y, { luces: [[elige(640, 540), elige(500, 640), W * .6, '#ff8a3a']] }); signo('taza', elige(620, 540), elige(500, 620), elige(640, 620), ['naranja', 'naranja', 'claro', 'claro'], B(b, 4)); letrero('24 h', elige(1370, 540), elige(620, 1210), elige(330, 300), 'verde', B(b + .6, 5)); }
  else if (t < d) { muro(y, { luces: [[W / 2, elige(450, 640), W * .7, '#38d8ff']] }); const m = Math.sin(t * 3) * 6; signo('gato', elige(640, 540), elige(480, 640), elige(760, 760), 'azul', B(c, 6), { giro: m * .3 }); signo('nota', elige(1290, 330), elige(360, 1100), elige(300, 260), 'rosa', B(c + .5, 7), { giro: m }); signo('nota', elige(1590, 760), elige(560, 1160), elige(230, 220), 'morado', B(c + .8, 8), { giro: -m }); }
  else { muro(y, { luces: [[W / 2, elige(450, 760), W * .8, '#a86aff']] }); tubo(R(elige(330, 80), elige(190, 400), elige(1260, 920), elige(560, 800), 60), 'morado', B(d, 9), { w: 14 }); letrero('Pasa,', W / 2, elige(420, 690), elige(200, 210), 'amarillo', B(d + .3, 10)); letrero('te esperábamos', W / 2, elige(620, 910), elige(150, 116), 'rosa', B(d + .7, 11)); signo('corazon', W / 2, elige(860, 1080), elige(1, 200), 'rojo', V ? B(d + 1, 12) : 0); }
  reflejo(y, .55);
}
