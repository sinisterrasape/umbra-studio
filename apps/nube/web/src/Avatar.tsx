export const COLORES: Record<string, string> = { cian: '#22e6ff', verde: '#4dff8a', amarillo: '#ffd23f', naranja: '#ff9a3d', rojo: '#ff4d6a', rosa: '#ff7ad9', morado: '#c77dff', azul: '#5b8cff' };

/** Personaje de píxeles, simétrico, que sale siempre igual del mismo correo. */
export function Avatar({ correo, color = 'cian', lado = 44 }: { correo: string; color?: string; lado?: number }) {
  let h = 2166136261;
  for (const c of correo) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const puntos: [number, number][] = [];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 4; x++) {
    h = Math.imul(h ^ (h >>> 13), 1540483477) ^ (y * 4 + x);
    // El centro casi siempre lleno, para que parezca un cuerpo; dos huecos fijos hacen de ojos.
    if ((y === 2 && x === 2) || !((h >>> 8) % 10 < (x > 1 ? 8 : 4))) continue;
    puntos.push([x, y]); if (x < 3) puntos.push([6 - x, y]);
  }
  return (
    <svg className="n-avatar" width={lado} height={lado} viewBox="-1 -1 9 9" shapeRendering="crispEdges" aria-hidden="true" style={{ borderColor: COLORES[color] }}>
      {puntos.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={COLORES[color] ?? COLORES.cian} />)}
    </svg>
  );
}
