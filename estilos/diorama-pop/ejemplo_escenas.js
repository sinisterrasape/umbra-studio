// Ejemplo del API (copia la forma, no la historia): un barrio en quince minutos.
import { M, T, W, arbol, casa, coche, eio, elige, formas, lerp, peana, rotulo, seg } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'sello', .4], [T[1].inicio + .2, 'clic', .4], [T[2].inicio + .2, 'clic', .4], [T[3].inicio + .2, 'sello', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), B = (n, i = 0) => seg(t, n + i * .16, n + i * .16 + .4);
  M.fotograma(() => {
    M.camara({ mira: [0, 1, 0], az: 32 - t * 2.4, el: 34, cabe: lerp(elige(8, 7.6), elige(6.8, 7), eio(seg(t, b, d))), sube: elige(-.06, .02), fov: 24 }); peana(15, 12, 'verde', { estampa: 'garabato', colorEstampa: '#5ad8b8' }); M.caja(0, .02, 1.6, 15, .04, 2, '#4a4460'); for (let i = 0; i < 8; i++) M.caja(-6.6 + i * 1.9, .05, 1.6, .9, .03, .14, 'claro'); M.caja(-1, .03, 0, 1.8, .04, 12, '#4a4460');
    casa(-5.2, -2.6, 2.6, 2.6, 2.4, { color: 'rosa', techo: 'pico', colorTecho: 'azul', u: B(a, 1) }); casa(2.2, -3, 2.8, 3.8, 2.6, { color: 'amarillo', techo: 'plano', colorTecho: 'rojo', u: B(a, 2) }); casa(5.6, -2.8, 2.4, 2.2, 2.4, { color: 'claro', techo: 'arco', colorTecho: 'morado', u: B(a, 3) });
    casa(-4.6, 4.4, 3, 1.8, 2, { color: 'naranja', techo: 'plano', colorTecho: 'claro', rotulo: 'PAN', u: B(b, 1) }); casa(2.6, 4.4, 3, 1.9, 2, { color: 'azul', techo: 'plano', colorTecho: 'amarillo', rotulo: 'COLE', u: B(b, 4) }); casa(5.9, 4.4, 2.2, 2.4, 2, { color: 'rojo', techo: 'pico', colorTecho: 'verde', rotulo: 'SALUD', u: B(b, 7) });
    [[-7, -4.8, 'bola', 'rosa'], [-3, -4.4, 'cono', 'morado'], [0, -5, 'bola', 'naranja'], [7, -5, 'cubos', 'amarillo'], [-6.9, 3, 'cono', 'rosa'], [.2, 5.4, 'bola', 'amarillo']].forEach(([x, z, k, q], i) => arbol(x, z, 1.9, q, k, B(a + .4, i))); coche(((t * 3) % 17) - 8.5, 2.05, 0, 'rojo'); coche(8.5 - ((t * 2.4 + 5) % 17), 1.1, 180, 'amarillo'); formas(elige(10, 8), 3.4);
    if (t > c) { const u = eio(seg(t, c, d - .3)), x = lerp(-5.2, 2.6, u); M.muneco(x, .05, .1, 1.7, { giro: 90, anda: t * 9, ropa: 'morado', pelo: 'pelo' }); M.muneco(x - .9, .05, .1, 1.2, { giro: 90, anda: t * 11, ropa: 'rosa', pelo: 'naranja' }); }
  });
  if (t < b) rotulo('Barrio a mano', W / 2, elige(220, 360), elige(180, 150), B(a)); else if (t < c) rotulo('todo cerca', W / 2, elige(200, 340), elige(150, 170), B(b), { sombra: 'amarillo' }); else if (t < d) rotulo('15 min', W / 2, elige(210, 350), elige(200, 230), B(c), { sombra: 'verde' }); else rotulo('¡y a pie!', W / 2, elige(210, 350), elige(200, 210), B(d), { sombra: 'azul' });
}
