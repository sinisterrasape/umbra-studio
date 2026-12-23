// Ejemplo del API (copia la forma, no la historia): la guardiana del puerto.
import { M, T, W, agua, casa, dialogo, eio, elige, eo, farol, figura, heroe, lerp, objeto, seg, suelo, texto } from 'estilo';
export const EFECTOS = [[T[0].inicio + .3, 'papel', .4], [T[1].inicio + .2, 'clic', .4], [T[2].inicio + .2, 'papel', .4], [T[3].inicio + .4, 'sello', .4]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), k = eio(seg(t, a, a + 4));
  M.fotograma(() => {
    if (t < c) M.camara({ mira: [lerp(-6, 0, k), 1.6, 0], az: lerp(24, 4, k), el: lerp(24, 15, k), cabe: lerp(9, elige(4.6, 4), k) }); else if (t < d) M.camara({ mira: [0, 2, -2], az: -20 + t * 2, el: 12, cabe: elige(6, 5) }); else M.camara({ mira: [0, 2.6, -5], az: 0, el: 20, cabe: lerp(6, 11, eio(seg(t, d, d + 3))) });
    suelo(0, 1, 16, 7, 'marron', { tablas: true, tam: .5 }); agua(0, 26, 90, 50); suelo(0, -7, 40, 9, 'gris'); casa(-7, -7, 4, 3, 3); casa(-1.5, -8.5, 3.4, 2.4, 3, { techo: '#33508c', luz: false }); casa(6, -7.5, 5, 3.6, 3, { techo: '#6a5a2a' }); farol(-3.4, 1.6); farol(3.6, .2); for (const x of [-7.6, 7.6]) M.cilindro(x, -1.5, 4, .4, 2.4, .4, '#3a2418');
    for (let i = 0; i < 4; i++) figura(`pino${i}`, -12 + i * 8, 0, -12, 4, 6, (w, h) => objeto('pino', w / 2, h, h * .95, { color: '#24483c' }));
    if (t > d) { M.cilindro(0, 0, -12, 2.4, 8, 2, '#c8b8a8'); M.caja(0, 8, -12, 1.8, 1.2, 1.8, '#ffe9a0', { materia: 'luz' }); M.cono(0, 9.2, -12, 2.6, 1.6, 2.6, '#8c2f34'); M.foco(0, 8.6, -10, '#ffe0a0', 60 * seg(t, d + .3, d + .8), 30); }
    heroe('guardiana', lerp(-5, -.7, eo(seg(t, a + .4, a + 3))), 0, 1.4, 2.1, { ropa: 'rojo', pelo: 'largo', colorPelo: '#7a3a20', anda: t < a + 3 ? t * 9 : undefined, pose: t > d ? 'celebra' : 'normal' }); if (t > b - .3 && t < d) heroe('viejo', .9, 0, 1.2, 2, { ropa: 'azul', pelo: 'sombrero', barba: true, colorPelo: '#c8c8c8', espejo: true, habla: t > b });
  });
  if (t < b) texto('El puerto dormido', W / 2, elige(170, 280), elige(64, 50), { titulo: true, align: 'center', color: 'claro', sombra: '#0c0f20', sx: 6, sy: 6, u: seg(t, a + .6, a + 1.8) }); else if (t < d) dialogo('Farero', t < c ? 'El faro lleva tres noches apagado.' : '¿Subirías tú, muchacha?', seg(t, t < c ? b + .2 : c + .1, (t < c ? b + .2 : c + .1) + 1.3));
}
