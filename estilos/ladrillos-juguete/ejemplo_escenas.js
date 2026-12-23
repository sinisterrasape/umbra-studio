// Ejemplo del API (copia la forma, no la historia): construir una casa, ladrillo a ladrillo.
import { M, T, W, base, construye, elige, ladrillo, mesa, muneco, rotulo, seg } from 'estilo';
export const EFECTOS = [[T[0].inicio + .8, 'sello', .4], [T[1].inicio + .3, 'clic', .5], [T[2].inicio + .3, 'clic', .5], [T[3].inicio + .2, 'sello', .4]];
const muro = (f) => [f, 'b....b', 'b....b', 'bbbbbb'], CASA = [muro('bbppbb'), muro('bbppbb'), muro('bvppvb'), ['bbbbbb', 'b....b', 'b....b', 'bbbbbb']], TECHO = [['rrrrrr', 'rrrrrr', 'rrrrrr', 'rrrrrr'], ['.rrrr.', '.rrrr.', '.rrrr.', '......'], ['..rr..', '..rr..', '......', '......']];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), u1 = seg(t, b + .1, c - .1), u2 = seg(t, c + .1, d - .3);
  M.fotograma(() => {
    if (t < b) M.camara({ mira: [0, 1.6, 0], az: 24 + t * 2, el: 16, cabe: elige(4, 3.4), sube: elige(-.12, -.05) }); else if (t < d) M.camara({ mira: [0, 2.2, 0], az: 26 - (t - b) * 5, el: 26, cabe: elige(6, 5.6) }); else M.camara({ mira: [.6, 2.4, 1.4], az: -14 + (t - d) * 2, el: 13, cabe: elige(6, 5.8), sube: elige(-.06, .06) });
    mesa(); base(16, 'verde');
    if (t < b) { ladrillo(0, 0, 0, 4, 2, 'rojo', { u: seg(t, a + .1, a + .9) }); if (t > a + .9) ladrillo(.5, 1, 0, 2, 2, 'azul', { u: seg(t, a + 1.2, a + 2) }); return; }
    M.en(0, 0, -1, { giro: 180 }, () => { construye(CASA, 0, 0, 0, { b: 'claro', p: 'marron', v: 'azul' }, u1); if (t > c) construye(TECHO, 0, 4, 0, { r: 'rojo' }, u2); });
    for (const [x, z] of [[-6, -4], [6, -5], [-6, 3]]) { ladrillo(x, 0, z, 1, 1, 'marron'); ladrillo(x, 1, z, 3, 3, 'verde'); ladrillo(x, 2, z, 2, 2, 'verde'); ladrillo(x, 3, z, 1, 1, 'verde'); }
    if (t > d) { const s = Math.abs(Math.sin(t * 6)) * .5; muneco(-1.6, .2 + s, 4, { ropa: 'azul', pantalon: 'rojo', brazos: 'arriba', giro: 10 }); muneco(2, .2, 4.4, { ropa: 'naranja', pantalon: 'verde', alto: 3.4, brazos: 'arriba', giro: -14, pelo: 'tinta' }); }
  });
  if (t < b) rotulo('Pieza a pieza', W / 2, elige(270, 420), elige(170, 140), seg(t, a + .4, a + .8)); else if (t < c) rotulo('64 ladrillos', W / 2, elige(210, 330), elige(120, 130), seg(t, b + .2, b + .6), { color: 'claro' }); else if (t > d) rotulo('¡Hogar!', W / 2, elige(230, 360), elige(200, 200), seg(t, d + .2, d + .6));
}
