// Ejemplo del API (copia la forma, no la historia): el faro que nunca se apagó.
import { E, H, PL, R, T, VANO, W, camara, claves, eio, elige, en, lerp, muro, ojiva, pieza, rayo, recorta, seg, texto, vidrio } from 'estilo';
export const EFECTOS = [[T[1].inicio + .2, 'clic', .3], [T[2].inicio + .1, 'papel', .3]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), v = VANO, on = (i) => .12 + .88 * eio(seg(t, i, i + 1.1)), m = v.x + v.w * elige(.62, .58), s = v.y + v.h * .74, lx = m, ly = v.y + v.h * .3;
  camara({ x: W / 2, y: H / 2 + claves(t, [[a, elige(20, 40)], [T.duracion, 0]], (x) => x), z: claves(t, [[a, 1.1], [T.duracion, 1]], (x) => x) });
  recorta(ojiva(), () => {
    vidrio(R(v.x, v.y, v.w, v.h), 'azul', { n: elige(130, 130), on: on(a + .1), semilla: 3 }); vidrio(E(v.x + v.w * .2, v.y + v.h * .38, 90), 'claro', { n: 70, on: on(a + .8), semilla: 8 });
    for (let i = 0; i < 9; i++) { const g = -2.75 + i * .3, g2 = g + .15; if (t > b) vidrio(PL([[lx, ly], [lx + Math.cos(g) * 1300, ly + Math.sin(g) * 1300], [lx + Math.cos(g2) * 1300, ly + Math.sin(g2) * 1300]]), 'amarillo', { n: 170, on: on(b + i * .08) * (.75 + .25 * Math.sin(t * 2 + i)), semilla: i, plomo: 3 }); }
    vidrio(PL([[m - 92, s + 90], [m - 54, ly + 60], [m + 54, ly + 60], [m + 92, s + 90]]), 'claro', { n: 90, on: on(a + .5), semilla: 5 }); for (const f of [.28, .66]) vidrio(PL([[m - 62 - f * 26, lerp(ly + 60, s + 90, f)], [m + 62 + f * 26, lerp(ly + 60, s + 90, f)], [m + 70 + f * 28, lerp(ly + 60, s + 90, f + .16)], [m - 70 - f * 28, lerp(ly + 60, s + 90, f + .16)]]), 'rojo', { n: 70, on: on(a + .7) }); pieza(R(m - 62, ly - 44, 124, 104), 'amarillo', { on: on(b) }); pieza(PL([[m - 84, ly - 44], [m, ly - 130], [m + 84, ly - 44]]), 'rojo', { on: on(a + .9) });
    for (let k = 0; k < 4; k++) { const y = s + 40 + k * v.h * .06, p = []; for (let x = v.x - 80; x <= v.x + v.w + 80; x += 40) p.push([x, y + Math.sin(x * .014 + t * 1.2 + k * 1.7) * 26]); vidrio(PL([...p, [v.x + v.w + 80, v.y + v.h + 40], [v.x - 80, v.y + v.h + 40]]), ['cielo', 'verde', 'azul', 'morado'][k], { n: 100, on: on(a + .4 + k * .15), semilla: k + 2 }); }
    if (t > c - .4) { const bx = lerp(v.x - 200, v.x + v.w * .3, eio(seg(t, c - .4, c + 2))), by = s + 60 + Math.sin(t * 1.8) * 14; en(bx, by, { giro: Math.sin(t * 1.5) * 4 }, () => { pieza(PL([[8, -40], [8, -290], [150, -64]]), 'claro', { on: on(c) }); pieza(PL([[-8, -40], [-8, -240], [-104, -64]]), 'rojo', { on: on(c) }); vidrio(PL([[-140, -40], [170, -40], [110, 34], [-90, 34]]), 'marron', { n: 80, on: on(c) }); }); }
  });
  muro(); if (t > b) for (let i = 0; i < 3; i++) rayo(lx - 200 + i * 200, ly, 62 + i * 22, 90, seg(t, b + .4, b + 1.6) * .7, ['amarillo', 'rojo', 'azul'][i]); texto('Siempre encendido', W / 2, elige(850, 1290) - elige(0, 10), elige(92, 78), { titulo: true, align: 'center', color: 'claro', borde: 'tinta', wb: 22, alfa: seg(t, d + .3, d + 1) });
}
