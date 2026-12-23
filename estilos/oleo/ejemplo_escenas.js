// Ejemplo del API (copia la forma, no la historia): el farolero que encendía la ciudad.
import { H, LIN, PL, R, T, W, camara, capa, cielo, claves, elige, forma, hash, linea, luz, mezcla, persona, reflejos, seg, titulo } from 'estilo';
export const EFECTOS = [[T[1].inicio + .8, 'clic', .4], [T[2].inicio + .5, 'clic', .3]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio), n = seg(t, a, T.duracion), s = elige(760, 1130); camara({ x: W / 2 + claves(t, [[a, -60], [T.duracion, 60]], (x) => x), y: H / 2, z: 1.08 });
  capa(.3); cielo([mezcla('#4a4a86', '#1f2350', n), mezcla('#b45f86', '#4c4284', n), mezcla('#f3a24c', '#a55a74', n)], s, t); luz(elige(1000, 560), s - 60, 520, 'naranja', .8 * (1 - n * .8));
  capa(.6); for (let i = 0; i < 9; i++) { const w = elige(230, 190), x = i * w - 60, h = 230 + hash(i) * 220; forma(R(x, s - h, w + 6, h + 10), ['#6b5078', '#7d5a74', '#5a4a72'][i % 3]); forma(PL([[x - 10, s - h], [x + w / 2, s - h - 90 * hash(i + 4)], [x + w + 16, s - h]]), '#4a3a5c'); for (let j = 0; j < 6; j++) forma(R(x + 34 + (j % 3) * 62, s - h + 46 + Math.floor(j / 3) * 92, 30, 48), hash(i * 5 + j) < n * 1.1 ? 'amarillo' : '#3a3256'); }
  capa(1); const F = elige([420, 960, 1500], [220, 640, 1010]), on = F.map((_, i) => seg(t, b + .8 + i * 1.5, b + 1.1 + i * 1.5)); reflejos(s, H + 80, '#5a4c74', F.map((x, i) => [x, on[i] ? 'amarillo' : '#6b5d88', 80]), t);
  const px = claves(t, [[a, F[0] - 330], [b, F[0] - 80], [b + 1.1, F[0] - 80], [b + 2.3, F[1] - 80], [b + 2.9, F[1] - 80], [b + 3.9, F[2] - 80]], (x) => x), anda = [[a, b], [b + 1.1, b + 2.3], [b + 2.9, b + 3.9]].some(([p, q]) => t > p && t < q);
  F.forEach((x, i) => { linea(LIN([x, s + 30], [x, s - 330]), { color: 'oscuro', w: 16 }); forma(PL([[x - 30, s - 330], [x + 30, s - 330], [x + 40, s - 410], [x - 40, s - 410]]), on[i] ? 'claro' : '#5b5470'); forma(PL([[x - 48, s - 410], [x + 48, s - 410], [x, s - 450]]), 'oscuro'); if (on[i]) luz(x, s - 370, 330 * on[i] + Math.sin(t * 9 + i) * 8, 'amarillo', .85); });
  persona(px, s + 60, elige(330, 350), { ropa: '#33405f', pantalon: 'oscuro', pelo: 'sombrero', anda: anda ? t * 7 : undefined, pose: 'senala', d: anda ? undefined : [150, 8], lleva: () => linea(LIN([0, 14], [0, -52]), { color: 'marron', w: 9 }) });
  titulo('El farolero', W / 2, elige(210, 330), elige(150, 150), seg(t, a + .3, a + 1.2) * (1 - seg(t, b - .5, b)));
}
