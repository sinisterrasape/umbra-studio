// Ejemplo del API (copia la forma, no la historia): el barquero que no luchaba con el río.
import { E, H, SU, T, W, bandada, camara, capa, claves, elige, en, forma, montes, pantalla, persona, pincelada, rama, seg, sello, texto } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'pluma', .3], [T[2].inicio + .3, 'pluma', .3], [T[3].inicio + 1, 'sello', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), y = elige(690, 1090); camara({ x: W / 2 + (t - 6) * 10, y: H / 2, z: 1.05 });
  capa(.15); forma(E(elige(960, 760), elige(250, 400), elige(96, 90)), 'rojo', { alfa: .85 * seg(t, a + 1, a + 2) });
  capa(.25); montes(y - 60, elige(430, 520), .1, 1.3, { alfa: seg(t, a, a + 1) }); capa(.45); montes(y - 20, elige(350, 430), .34, 4.2, { alfa: seg(t, a + .4, a + 1.4) }); capa(.7); montes(y + 20, elige(230, 260), .72, 8.4, { alfa: seg(t, a + .8, a + 1.8) }); bandada(elige(700, 380) + t * 22, elige(230, 380), 7, t, .9);
  capa(1); for (let i = 0; i < 9; i++) { const x = (i * 340 + t * 26) % (W + 400) - 200, r = y + 70 + (i % 5) * elige(38, 56); pincelada([[x - 120, r], [x, r - 7], [x + 130, r + 4]], 1, 5, 'gris', { alfa: .7 }); }
  const bx = claves(t, [[b, elige(-260, -260)], [b + 2.4, elige(720, 470)], [T.duracion, elige(960, 600)]]), by = y + 120 + Math.sin(t * 1.4) * 7; en(bx, by, { giro: Math.sin(t * 1.1) * 2, escala: 1.15 }, () => { persona(30, -12, 230, { tipo: 'silueta', vestido: true, pelo: 'sombrero', pose: { d: [70 + Math.sin(t * 1.4) * 14, 20], i: [60 + Math.sin(t * 1.4) * 14, 20] } }); pincelada([[150, -230], [130, -60], [110 + Math.sin(t * 1.4) * 40, 120]], 1, 8); forma(SU([[-210, -34], [-110, 4], [90, 6], [220, -46], [150, 34], [-120, 36]], true, 6), 'tinta'); });
  pantalla(() => { rama(elige(-20, -30), elige(70, 210), elige(330, 260), 14, seg(t, c, c + 2), {}); texto('No empujes el río', elige(1800, 540), elige(200, 1350), elige(92, 104), { align: elige('right', 'center'), u: seg(t, d, d + 1.2) }); sello('AGUA', elige(1730, 930), elige(320, 640), elige(110, 120), seg(t, d + 1, d + 1.3)); });
}
