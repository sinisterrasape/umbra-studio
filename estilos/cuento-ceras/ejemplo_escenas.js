// Ejemplo del API (copia la forma, no la historia): la nube que no quería llover.
import { H, SU, T, W, carita, elige, en, eo, estrellas, forma, hash, hoja, objeto, persona, seg, texto } from 'estilo';
export const EFECTOS = [[T[1].inicio + .2, 'papel', .35], [T[2].inicio + .4, 'clic', .3], [T[3].inicio + .3, 'papel', .35]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), noche = t < c; hoja(noche ? '#2f3d86' : '#79b6df'); const nx = elige(1240, 620) + Math.sin(t * .8) * 20, ny = elige(330, 560) + Math.sin(t * 1.3) * 14, sy = elige(820, 1280);
  if (noche) { estrellas(elige(46, 40), t, sy - 180); carita(elige(300, 230), elige(230, 440), elige(110, 100), 'amarillo', 'dormido'); } else objeto('sol', elige(300, 230), elige(350, 420), elige(230, 220), { t });
  forma(SU([[-60, sy + 30], [W * .3, sy - 40], [W * .7, sy + 20], [W + 60, sy - 30], [W + 60, H + 60], [-60, H + 60]], true, 8), t > d ? 'verde' : '#c79a4f', { borde: false });
  en(nx, ny, { escala: 1 + .04 * Math.sin(t * 2.2) }, () => { forma(SU([[-210, 40], [-220, -40], [-150, -100], [-90, -160], [20, -175], [90, -120], [180, -110], [225, -30], [200, 50], [0, 70]], true, 8), t > c ? 'claro' : 'gris'); carita(0, -30, 130, t > c ? 'claro' : 'gris', t < b + .8 ? 'dormido' : t < c ? 'triste' : 'feliz', { mx: -1, my: 1 }); });
  if (t > c + .4) for (let i = 0; i < 26; i++) { const f = (t * .7 + hash(i)) % 1; objeto('gota', nx - 190 + hash(i + 3) * 380, ny + 110 + f * (sy - ny - 90), 40, { color: 'azul' }); }
  const fx = elige(620, 320), cr = eo(seg(t, d, d + 1.2)); objeto('flor', fx, sy + 20, 90 + 230 * cr, { color: 'rosa', gira: Math.sin(t) * .1 }); for (let i = 0; i < 5; i++) if (cr > 0) objeto('flor', fx - 260 + i * elige(300, 180), sy + 60, 150 * eo(seg(t, d + .3 + i * .12, d + 1 + i * .12)), { color: ['rojo', 'amarillo', 'morado', 'naranja', 'rosa'][i] });
  persona(elige(860, 860), sy + 20, elige(300, 320), { espejo: true, pose: t < c ? 'triste' : 'celebra', cara: t < c ? 'triste' : 'feliz', ropa: 'rojo', pelo: 'coleta', vestido: true, t }); texto('La nube que no quería llover', W / 2, elige(120, 200), elige(84, 88), { align: 'center', max: elige(1500, 960), color: 'amarillo', alfa: 1 - seg(t, a + 2.3, a + 2.7), u: seg(t, a, a + .9) });
}
