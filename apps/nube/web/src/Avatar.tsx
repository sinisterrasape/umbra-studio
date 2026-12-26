export const COLORES: Record<string, string> = { cian: '#0a7ea8', verde: '#1f7d36', amarillo: '#a06c00', naranja: '#bf4b00', rojo: '#d70015', rosa: '#c2286b', morado: '#8944ab', azul: '#0062cc' };

/** Inicial del correo sobre el color que eligió cada persona. */
export function Avatar({ correo, color = 'cian', lado = 44 }: { correo: string; color?: string; lado?: number }) {
  return <span className="n-avatar" aria-hidden="true" style={{ width: lado, height: lado, fontSize: lado * 0.46, background: COLORES[color] ?? COLORES.cian }}>{correo.slice(0, 1).toUpperCase()}</span>;
}
