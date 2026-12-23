// Ejemplo del API (copia la forma, no la historia): la vida de una abuela, medida en llamadas.
import { T, banda, claves, ejes, elige, hoja, nota, seg, serie, titulo } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'lapiz', .4], [T[1].inicio + .2, 'lapiz', .4], [T[2].inicio + .2, 'lapiz', .4], [T[3].inicio + .2, 'papel', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), D = [2, 3, 2, 4, 3, 5, 4, 6, 5, 6, 8, 12, 15, 14, 16, 15, 17, 16, 18, 21].map((y, i) => [2005 + i, y]); hoja(); titulo('Llamadas a la abuela', 'llamadas al mes · ejemplo inventado', seg(t, a + .1, a + 1));
  const g = ejes({ x: [2004.6, 2024.4], y: [0, 25], marcasX: elige([2005, 2010, 2015, 2020, 2024], [2005, 2012, 2018, 2024]).map((n) => [n, String(n)]), marcasY: [0, 10, 20].map((n) => [n, String(n)]) }, seg(t, a + .3, a + 1.2)), u = claves(t, [[a + .7, 0], [b - .1, 5 / 19], [b + .9, 10 / 19], [c, 10 / 19], [c + 1.3, 14 / 19], [d, 14 / 19], [d + 1.2, 1]]);
  if (t > c) banda(g, 2015, 2016.4, elige('emigro', ''), seg(t, c, c + .5)); serie(g, D, u, { puntos: true, tono: (v) => (v > 11 ? 'rojo' : v > 5 ? 'amarillo' : 'azul') });
  nota(g, [2007, 2], 'vivía a dos calles', elige(130, 150), elige(-190, -260), seg(t, a + 1.3, a + 2.2), { color: 'azul' }); nota(g, [2014, 6], elige('me mudo de barrio', 'me mudo\nde barrio'), elige(-150, -120), elige(-230, -290), seg(t, b + .8, b + 1.8), { color: 'naranja' }); nota(g, [2017, 15], elige('otro país', 'otro\npaís'), elige(-120, -110), elige(-130, -190), seg(t, c + 1.1, c + 2), {}); nota(g, [2024, 21], elige('ahora llama ella', 'ahora\nllama ella'), elige(-280, -200), elige(-60, -80), seg(t, d + 1, d + 1.8), {});
}
