// Ejemplo del API (copia la forma, no la historia): deja de esperar el momento perfecto.
import { LIN, T, TAU, W, clamp, elige, eo, frase, golpe, linea, mira, repetida } from 'estilo';
export const EFECTOS = [[T[0].inicio, 'sello', .4], [T[1].inicio, 'sello', .4], [T[2].inicio, 'papel', .5], [T[3].inicio, 'sello', .5]];
export function dibujar(t) {
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => T[i].inicio);
  if (t < b) frase(0, { texto: 'Deja de esperar el momento perfecto' });
  else if (t < c) { frase(1, { texto: 'El reloj no espera a nadie', en: { 0: { fondo: 'rojo', color: 'claro' } } }); mira(); }
  else if (t < d) repetida('MAÑANA', 0, { color: 'amarillo' });
  else golpe('HOY', 2, d, { imagen: (f) => { for (let i = 0; i < 24; i++) { const g = i * TAU / 24; linea(LIN([W / 2 + Math.cos(g) * elige(560, 420), elige(470, 740) + Math.sin(g) * elige(330, 420)], [W / 2 + Math.cos(g) * 1300, elige(470, 740) + Math.sin(g) * 1300]), { w: 20, color: 'oscuro', u: eo(clamp(f / .35)), alfa: .35 }); } } });
}
