// Ejemplo del API (copia la forma, no la historia): del cacao al chocolate.
import { E, R, SU, T, TAU, boceto, elige, en, flecha, gama, linea, marcada, nota, objeto, seg, texto } from 'estilo';
export const EFECTOS = [[T[0].inicio + .3, 'lapiz_largo', .35], [T[1].inicio + .2, 'lapiz', .35], [T[2].inicio + .2, 'lapiz_largo', .35], [T[3].inicio + .3, 'pluma', .4]];
const mazorca = SU([[0, -150], [70, -90], [82, 20], [40, 130], [0, 165], [-40, 130], [-82, 20], [-70, -90]], true, 8);
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio);
  marcada('Del cacao', elige(140, 90), elige(170, 240), elige(120, 128), seg(t, a, a + 1.1)); texto('al chocolate', elige(160, 110), elige(270, 360), elige(100, 110), { u: seg(t, a + .7, a + 1.5) });
  en(elige(330, 300), elige(560, 660), { giro: 16, escala: elige(1.25, 1.35) }, () => { boceto(mazorca, 'naranja', seg(t, a + .5, a + 2.2)); for (const x of [-42, 0, 42]) linea(SU([[x * .3, -140], [x, 0], [x * .3, 150]]), { w: 2.6, u: seg(t, a + 1.4, a + 2.2) }); });
  linea(SU([[elige(330, 300) + 40, elige(380, 470)], [elige(420, 420), elige(330, 400)], [elige(520, 560), elige(330, 400)]]), { w: 9, color: 'marron', u: seg(t, a + 1.6, a + 2.2) }); en(elige(520, 560), elige(330, 400), { giro: 95 }, () => objeto('hoja', 0, 0, 150, { u: seg(t, a + 1.9, a + 2.6) }));
  const px = elige(840, 760), py = elige(560, 640); en(px, py, { escala: 1.2 }, () => { boceto(E(0, 0, 130), 'claro', seg(t, b, b + .8)); for (let i = 0; i < 7; i++) { const g = i * TAU / 7; en(Math.cos(g) * 72, Math.sin(g) * 72, { giro: g * 57 + 90 }, () => boceto(E(0, 0, 22, 34), 'marron', seg(t, b + .5 + i * .08, b + 1.1 + i * .08), 4, 3)); } });
  nota('40 semillas', elige(960, 760), elige(330, 440), px + 90, py - 130, seg(t, b + 1.2, b + 2.2)); flecha([elige(470, 440), elige(570, 690)], [elige(650, 560), elige(570, 680)], { u: seg(t, b - .2, b + .4) });
  const tx = elige(1430, 540), ty = elige(560, 1070); flecha([elige(1030, 760), elige(580, 830)], [elige(1190, 700), elige(580, 920)], { u: seg(t, c - .2, c + .4), curva: elige(0, -20) });
  for (let i = 0; i < 8; i++) boceto(R(tx - 210 + (i % 4) * 108, ty - 110 + Math.floor(i / 4) * 108, 100, 100, 12), i === 7 && t > d ? 'papel' : 'marron', seg(t, c + .2 + i * .1, c + .9 + i * .1), 5, 5);
  gama([['verde', 'crudo'], ['naranja', 'tostado'], ['marron', 'listo']], elige(1240, 250), elige(130, 1220) - elige(0, 30), seg(t, c + 1.2, c + 2.4), elige(74, 80)); nota('¡ñam!', elige(1690, 880), elige(420, 960), tx + 205, ty + 40, seg(t, d + .2, d + 1), { color: 'rojo', curva: -50 });
}
