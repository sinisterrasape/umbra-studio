// Ejemplo del API (copia la forma, no la historia): aprender algo nuevo cada día, contado como un juego.
import { T, V, aviso, barra, dialogo, elige, eo, heroe, lerp, objeto, rotulo, seg, terreno } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'sello', .4], [T[1].inicio + .1, 'clic', .4], [T[2].inicio + .1, 'clic', .4], [T[3].inicio + .1, 'sello', .5]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), s = elige(128, 154), y0 = elige(-60, -60);
  const filas = V ? ['gghgggg', 'ggggghg', 'mmgggmm', 'ppgcgpp', 'hggcggg', 'gggcghg', 'gggccgg', 'ghggcgg', 'aaggcga', 'aaatcaa', 'aaatcaa', 'gggccgg', 'ggcghgg'] : ['gghgggggghggggg', 'ggggghgggggggha', 'mmmmgggggmmgaaa', 'pppgcccccppgaaa', 'hggccgggcgggaaa', 'gggcghggcccttcc', 'ghgcggggggggaaa', 'ggccghggghggaaa', 'ggcgggggggggaaa']; terreno(filas, 0, y0, s);
  objeto('castillo', elige(330, 540), elige(330, 460), elige(300, 330), { color: 'gris', color2: 'rojo' }); objeto('arbol', elige(1130, 160), elige(380, 780), elige(230, 240), { color: 'verde' }); objeto('arbol', elige(780, 900), elige(900, 900), elige(230, 240), { color: 'verde' });
  const [hx, hy] = V ? [540, lerp(1240, 960, seg(t, a, a + 2.6))] : [lerp(1700, 960, seg(t, a, a + 2.6)), 660]; heroe(hx, hy, elige(230, 260), { ropa: 'azul', pelo: 'corto', anda: t < a + 2.6 ? 1 : undefined, espejo: true, pose: t > d ? 'celebra' : 'normal' });
  if (t > b - .3 && t < d) heroe(elige(700, 300), hy, elige(230, 260), { ropa: 'morado', pelo: 'sombrero', barba: true, colorPelo: 'claro', pose: 'senala' });
  if (t > d) { for (let i = 0; i < 12; i++) { const f = (t * .8 + i / 12) % 1; objeto('chispa', hx + Math.cos(i * 2.4) * 150, hy - f * 330, 60 * (1 - f), { color: 'amarillo' }); } }
  if (t < b) rotulo('MISIÓN DIARIA', elige(250, 420), elige(100, 74), seg(t, a + .2, a + .8)); else if (t < c) dialogo('Sabio', 'Quince minutos al día. Nada más.', seg(t, b + .1, b + 1.9)); else if (t < d) dialogo('Sabio', 'En un año serán noventa horas.', seg(t, c + .1, c + 1.9)); else { aviso('¡NIVEL 2!', '+90 h de guitarra', elige(110, 250), seg(t, d + .1, d + .5)); barra(elige(1330, 90), elige(870, 1330), elige(460, 900), eo(seg(t, d + .4, d + 1.6)), 'Experiencia'); }
}
