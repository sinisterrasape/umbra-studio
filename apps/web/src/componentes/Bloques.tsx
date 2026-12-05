import type { EstadoFase } from '../tipos';

const CLASE: Partial<Record<EstadoFase, string>> = {
  hecha: 'lleno', en_curso: 'curso', esperando: 'espera', error: 'mal', sin_sesion: 'mal', limite: 'espera', interrumpida: 'espera',
};

/** Barra de progreso por bloques, como una barra de vida: un bloque por fase. */
export function Bloques({ estados, grande = false }: { estados: EstadoFase[]; grande?: boolean }) {
  const hechas = estados.filter((e) => e === 'hecha').length;
  return (
    <span className={`bloques ${grande ? 'grande' : ''}`} role="img" aria-label={`${hechas} de ${estados.length} fases hechas`}>
      {estados.map((e, i) => <i key={i} className={CLASE[e] ?? ''} />)}
    </span>
  );
}
