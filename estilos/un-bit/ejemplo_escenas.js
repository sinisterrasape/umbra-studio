// Ejemplo del API (copia la forma, no la historia): el primer satélite.
import { M, T, TAU, W, bloques, cosmos, elige, hash, lerp, letra, seg, suelo } from 'estilo';
export const EFECTOS = [[T[0].inicio + .2, 'clic', .4], [T[1].inicio, 'papel', .3], [T[2].inicio, 'clic', .4], [T[3].inicio + .2, 'sello', .4]];
const satelite = (x, y, z, g, e = 1) => M.en(x, y, z, { giro: g, gx: 16, escala: e }, () => { M.esfera(0, 0, 0, 3, 3, 3, '#dcdcdc', { materia: 'plastico' }); M.cilindro(0, -.08, 0, 3.14, .16, 3.14, '#707070'); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { M.barra([a * .6, .7, b * .6], [a * 2.2, 5.6, b * 2.2 - 2.6], .11, '#f0f0f0'); M.cilindro(a * .6, .9, b * .6, .4, .4, .4, '#8a8a8a'); } });
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio);
  M.fotograma(() => {
    if (t < b) { M.camara({ mira: [0, 2.4, 0], az: 20 + t * 5, el: 8, cabe: elige(5.4, 5) }); suelo(46, 1); cosmos(); satelite(0, 1.7, 0, t * 12); }
    else if (t < c) { M.camara({ mira: [0, 1.7, 0], az: -70 + t * 8, el: 16, cabe: elige(3.3, 3.4) }); satelite(0, 1.7, 0, 30 + t * 6); cosmos(60); }
    else if (t < d) { M.camara({ mira: [0, 0, 0], az: t * 6, el: 14, cabe: elige(15, 14) }); cosmos(); M.esfera(0, 0, 0, 17, 17, 17, '#9a9a9a'); for (let i = 0; i < 26; i++) { const lo = hash(i) * TAU, la = (hash(i + 4) - .5) * 2.2, s = 1.6 + hash(i + 2) * 3; M.esfera(Math.cos(lo) * Math.cos(la) * 7.6, Math.sin(la) * 7.6, Math.sin(lo) * Math.cos(la) * 7.6, s, s, s, '#3a3a3a'); } const g = t * .9; satelite(Math.cos(g) * 12, Math.sin(g * .7) * 3, Math.sin(g) * 12, t * 40, .5); }
    else { M.camara({ mira: [0, 3, 0], az: -20, el: 5, cabe: elige(6, 5.6) }); suelo(46, 1.4, 5); cosmos(); M.en(-1.2, .3, 0, { giro: 30 }, () => { M.muneco(0, 0, 0, 3.4, { ropa: '#c8c8c8', pantalon: '#6a6a6a', piel: '#e8e8e8', pelo: '#2a2a2a', brazos: 'senala' }); }); const k = seg(t, d, T.duracion); satelite(lerp(-14, 12, k), 8.4 + Math.sin(k * 3) * 1.6, -14, t * 30, .5); }
  });
  if (t < b) letra('83 KILOS', W / 2, elige(250, 380), elige(120, 96), seg(t, a + .2, a + .9), { align: 'center' }); else if (t > c && t < d) letra('BIP · BIP · BIP', W / 2, elige(210, 330), elige(74, 60), seg(t, c + .3, c + 1.4), { align: 'center', caja: true }); else if (t > d) letra('Y miramos arriba', W / 2, elige(860, 1290), elige(64, 56), seg(t, d + .3, d + 1.4), { align: 'center' });
  for (const x of [b, c, d]) bloques(seg(t, x - .22, x + .22));
}
