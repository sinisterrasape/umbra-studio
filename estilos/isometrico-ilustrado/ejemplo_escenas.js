// Ejemplo del API (copia la forma, no la historia): por qué embarcar un avión es tan lento.
import { M, T, W, eio, elige, etiqueta, fila, gente, hash, iso, lerp, losa, rotulado, seg } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'papel', .4], [T[1].inicio + .2, 'clic', .4], [T[2].inicio + .2, 'clic', .4], [T[3].inicio + .2, 'sello', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), q = eio(seg(t, b - .2, b + 1.2)), z = eio(seg(t, d - .2, d + 1.4)); let p = [0, 0];
  M.fotograma(() => {
    iso([lerp(lerp(1, -1, q), 1, z), 0, lerp(lerp(2, 0, q), 1, z)], lerp(lerp(elige(8, 8), elige(5.4, 6), q), elige(8, 8), z), { az: 45 + t * .5 });
    losa(0, 0, 80, 80, '#ece3cf'); for (let i = -6; i < 7; i++) M.caja(-9 + 0, .005, i * 4, .3, .02, 2, 'amarillo');
    M.redonda(0, .2, 0, 17, .5, 4.6, 'claro', { radio: .3 }); M.caja(0, .7, 0, 16, .06, .9, 'verde'); for (const s of [-1, 1]) M.caja(0, .7, s * 2.2, 16.4, .7, .16, 'claro'); M.en(-9.4, .2, 0, {}, () => M.cono(0, .8, 0, 4.4, 3, 1.6, 'claro', { gz: 90 })); M.en(-3, .1, 0, {}, () => { M.caja(0, .1, 6.2, 3, .3, 8, 'claro', { giro: 14 }); M.caja(0, .1, -6.2, 3, .3, 8, 'claro', { giro: -14 }); });
    for (let i = 0; i < 13; i++) for (const s of [-1, 1]) for (let j = 0; j < 2; j++) { const x = -6.4 + i * 1.1, zz = s * (.86 + j * .78); M.caja(x, .72, zz, .62, .34, .66, 'verde'); M.caja(x + .3, .72, zz, .16, .95, .66, 'verde'); const o = hash(i * 7 + s * 3 + j), lleno = t > d ? seg(t, d + .3 + o * 1.4, d + .5 + o * 1.4) : o < .32 ? 1 : 0; if (lleno > .5) M.muneco(x - .05, .62, zz, 1.4, { giro: -90, ropa: ['naranja', 'rojo', 'azul', 'morado', 'claro'][Math.floor(o * 50) % 5], pelo: ['#2a201c', '#5a3a24', '#c89a50'][Math.floor(o * 90) % 3] }); }
    if (t < d) { for (let i = 0; i < 9; i++) { const para = t > b, x = -4.6 + i * 1.15; gente(x, .02, { s: i, y: .76, giro: -90, anda: para ? undefined : t * 8 + i, lleva: i % 2 === 0, alto: 1.6 }); } M.en(-5.6, .76, 0, {}, () => { M.muneco(0, 0, 0, 1.6, { ropa: 'rojo', giro: 180, brazos: 'arriba', pelo: '#2a201c' }); M.caja(0, 1.7 + Math.sin(t * 4) * .06, -.3, .7, .4, .4, 'naranja'); }); p = M.punto(-5.6, 3, 0); }
    fila([[15, 12], [12.6, 7], [10.4, 3], [8.4, .2]], 14, t > d ? .3 + (t - d) * .3 : .92, { hueco: .07, lleva: true }); rotulado(t < d ? 'un solo pasillo' : 'sin orden, más rápido', elige(3.6, 3), elige(5.4, 5.2), elige(9, 8), {});
  });
  if (t < b) etiqueta('¿Por qué tarda tanto?', W / 2, elige(140, 290), seg(t, a + .3, a + .8), null, { size: elige(80, 76) }); else if (t < c) etiqueta('Uno guarda, todos esperan', W / 2, elige(150, 290), seg(t, b + 1, b + 1.6), p, { color: 'rojo', size: elige(64, 62) }); else if (t < d) etiqueta('24 minutos', W / 2, elige(150, 290), seg(t, c + .1, c + .6), p, { size: elige(90, 90) }); else etiqueta('15 minutos', W / 2, elige(150, 290), seg(t, d + .5, d + 1), null, { size: elige(90, 90), color: 'verde' });
}
