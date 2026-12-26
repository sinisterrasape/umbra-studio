import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Ventana sobre la página, fuera del cristal que la abre (que la recortaría). Se cierra con Escape o pulsando fuera, salvo mientras trabaja. */
export function Dialogo({ titulo, ocupado, onCerrar, children, ancho, peligro }: { titulo: string; ocupado?: boolean; onCerrar: () => void; children: ReactNode; ancho?: boolean; peligro?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !ocupado) onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [ocupado, onCerrar]);
  return createPortal(
    <div className="velo" onClick={() => !ocupado && onCerrar()}>
      <div className={`dialogo ${peligro ? 'grave' : ''} ${ancho ? 'ancho' : ''}`} role={peligro ? 'alertdialog' : 'dialog'} aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <h2>{titulo}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}
