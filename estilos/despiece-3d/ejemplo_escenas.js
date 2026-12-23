// Ejemplo del API (copia la forma, no la historia): una linterna que se abre pieza a pieza.
import { MAT, T, camara, clamp, claves, dato, desenfoque, eio, elige, eo, etiqueta, forma, grupo, pieza, seg, suelo, titular } from 'estilo';

export const EFECTOS = [[T[1].inicio, 'motor', .35], [T[2].inicio + .3, 'brillo', .3], [T[3].inicio + .9, 'clic', .6]];
// [grupo, altura montado, separación, nombre, detalle]
const P = []; const capaDe = (y, d, n, det, fn) => { const g = grupo({ y }); fn(g); P.push([g, y, d, n, det]); return g; };
capaDe(-52, -46, 'Tapa', 'rosca de aluminio', (g) => { pieza(forma.torno([[0, 0], [15, 0], [17, 2], [17, 12], [0, 12]]), { ...MAT.negro, en: g }); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; pieza(forma.caja(1.2, 9, 1.2, .3), { ...MAT.negro, x: Math.cos(a) * 17, z: Math.sin(a) * 17, y: 6, en: g }); } });
capaDe(-38, -14, 'Batería', '3,7 V', (g) => { pieza(forma.cilindro(11, 50), { ...MAT.acento, y: 25, en: g }); pieza(forma.cilindro(4, 3), { ...MAT.laton, y: 51.5, en: g }); pieza(forma.cilindro(11.1, 5), { ...MAT.acero, y: 3, en: g }); });
capaDe(-40, 18, 'Cuerpo', 'aluminio', (g) => { pieza(forma.aro(16.5, 13.5, 62), { ...MAT.aluminio, en: g }); pieza(forma.caja(9, 13, 4, 1.6), { ...MAT.goma, z: 16.5, y: 44, en: g }); for (let i = 0; i < 5; i++) pieza(forma.aro(17.2, 16, 2), { ...MAT.negro, y: 8 + i * 5, en: g }); });
const led = {}; capaDe(23, 40, 'Luz', 'LED de 5 W', (g) => { pieza(forma.cilindro(12, 2.4), { ...MAT.placa, en: g }); led.m = pieza(forma.caja(5, 2, 5, .6), { ...MAT.luz, y: 2, en: g }); for (const a of [0, 2.1, 4.2]) pieza(forma.cilindro(1.1, 2), { ...MAT.laton, x: Math.cos(a) * 9, z: Math.sin(a) * 9, y: 1.6, en: g }); });
capaDe(26, 58, 'Reflector', 'concentra el haz', (g) => pieza(forma.torno([[4, 0], [8, 3], [14, 9], [19, 17], [21, 20], [22, 20], [20, 16], [15, 8], [9, 1.6], [4.6, -1]]), { ...MAT.acero, rugoso: .12, en: g }));
capaDe(24, 82, 'Cabeza y cristal', 'templado', (g) => { pieza(forma.aro(25, 22.4, 24), { ...MAT.aluminio, en: g }); pieza(forma.cilindro(22.4, 1.6), { ...MAT.cristal, y: 21, en: g }); });

export function dibujar(t) {
  const ab = eio(seg(t, T[1].inicio, T[1].inicio + 1.6)) * (1 - eio(seg(t, T[3].inicio, T[3].inicio + 1.3))); P.forEach(([g, y, d]) => { g.position.y = y + d * ab; });
  const [az, el, radio, y] = claves(t, [[0, [30, 16, 66, 0]], [T[0].fin, [12, 18, 62, 0]], [T[1].inicio + 1.6, [28, 20, elige(124, 122), 14]], [T[2].inicio - .2, [34, 20, elige(124, 122), 14]], [T[2].inicio + 1, [40, 34, elige(48, 56), 70]], [T[2].fin, [46, 30, elige(46, 54), 70]], [T[3].inicio + 1.3, [20, 14, 70, 2]]]); camara({ mira: [0, y, 0], az, el, radio, sube: elige(.03, .08) }); suelo(-53 + -46 * ab);
  led.m.material.emissiveIntensity = 1 + 7 * seg(t, T[2].inicio + .3, T[2].inicio + .8); desenfoque(9000 * seg(t, T[2].inicio, T[2].inicio + .8) * (1 - seg(t, T[3].inicio, T[3].inicio + .5)));
  titular('Seis piezas, *una luz*', { a: seg(t, .3, 1.2) * (1 - seg(t, T[1].inicio - .1, T[1].inicio + .2)), y: elige(380, 250), max: elige(560, 940), size: elige(74, 80) });
  P.forEach(([g, , , n, d], i) => { const a = seg(t, T[1].inicio + 1.2 + i * .12, T[1].inicio + 1.8 + i * .12) * (1 - seg(t, T[1].fin, T[1].fin + .3)); etiqueta([12, g.position.y + 9, 8], n, { a, x: elige(1290, 730), y: elige(850, 1260) - i * elige(140, 178), num: `0${i + 1}`, detalle: d, size: elige(32, 34) }); });
  etiqueta(led.m, 'LED de 5 W', { a: seg(t, T[2].inicio + 1, T[2].inicio + 1.6) * (1 - seg(t, T[2].fin, T[2].fin + .3)), x: elige(1360, 760), y: elige(300, 1090) }); dato('600', 'lm', 'con una sola batería', { a: seg(t, T[3].inicio + 1.2, T[3].inicio + 2), y: elige(640, 270), size: elige(130, 150) });
}
