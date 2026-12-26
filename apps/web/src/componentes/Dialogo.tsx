import { useEffect, type ReactNode } from 'react';

/** Ventana sobre la página. Se cierra con Escape o pulsando fuera, salvo mientras trabaja. */
export function Dialogo({ titulo, ocupado, onCerrar, children, ancho }: { titulo: string; ocupado?: boolean; onCerrar: () => void; children: ReactNode; ancho?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !ocupado) onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [ocupado, onCerrar]);
  return (
    <div className="velo" onClick={() => !ocupado && onCerrar()}>
      <div className={`dialogo sereno ${ancho ? 'ancho' : ''}`} role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <h2>{titulo}</h2>
        {children}
      </div>
    </div>
  );
}
