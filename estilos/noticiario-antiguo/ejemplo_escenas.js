// Ejemplo del API (copia la forma, no la historia): el pánico al primer ascensor.
import { F, H, K, LIN, R, T, W, arranque, cartela, elige, forma, linea, lugar, periodico, persona, plano, proyecta, seg } from 'estilo';
export const EFECTOS = [[T[0].inicio + .1, 'engrane', .5], [T[1].inicio + .1, 'papel', .6], [T[2].inicio, 'clic', .5], [T[3].inicio, 'clic', .5]];
const calle = () => F.gente({ n: elige(8, 5), fondo: () => F.ciudad({ y: H * .72 }), persona: { pelo: 'sombrero' } }), ascensor = () => { F.sala({ pared: '#8c8478' }); const x = W / 2, y = H * .8, q = Math.sin(K.t * .7) * .5 + .5; forma(R(x - 330, H * .1, 660, H * .7), '#2c2824'); const Y = y - q * H * .22; linea(LIN([x, H * .1], [x, Y - 420]), { w: 8, color: '#d0ccc0' }); forma(R(x - 260, Y - 420, 520, 420), '#a49c8c'); persona(x - 100, Y, 330, { ropa: '#3c3834', pelo: 'sombrero', pose: 'asusta' }); persona(x + 110, Y, 330, { ropa: '#6c645c', pose: 'asusta' }); for (let i = 0; i <= 10; i++) linea(LIN([x - 260 + i * 52, Y - 420], [x - 260 + i * 52, Y]), { w: 6, color: '#2c2824' }); };
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio);
  proyecta(() => {
    if (t < a + 1.2) arranque(seg(t, a, a + 1.2)); else if (t < b) cartela(['El invento', 'que sube solo'], seg(t, a + 1.2, a + 2)); else if (t < c) { plano(null, calle, 0, { luz: .45 }); periodico('¡TERROR EN EL ASCENSOR!', null, ascensor, seg(t, b, b + .9), { cabecera: 'La Gaceta Inventada' }); } else if (t < d) { plano(null, ascensor, seg(t, c, d)); lugar('Nueva York, 1857', seg(t, c + .3, c + 1)); } else if (t < d + 1.5) { plano(null, calle, seg(t, d, d + 1.5)); lugar('La cola del día siguiente', seg(t, d + .1, d + .7)); } else cartela(['Fin'], 1, { size: 260 });
  });
}
