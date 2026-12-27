// Vídeo de referencia elegido en Tendencias: acompaña al usuario hasta que crea el vídeo o lo quita.
import { useState } from 'react';

export interface Referencia { link: string; titulo: string;
  /** Análisis del vídeo con los cambios de la persona, y el título que le ha puesto. */
  plan?: string; propio?: string }
const CLAVE = 'umbra-referencia';
export function referencia(): Referencia | null {
  try { return JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null'); } catch { return null; }
}
export const quitarReferencia = () => sessionStorage.removeItem(CLAVE);
export function usarReferencia(r: Referencia) {
  sessionStorage.setItem(CLAVE, JSON.stringify(r));
  location.hash = '#/estilos';
}

export function AvisoReferencia({ onQuitar, sinUso }: { onQuitar?: (r: Referencia) => void; sinUso?: boolean }) {
  const [r, setR] = useState(referencia);
  if (!r) return null;
  return (
    <div className="panel referencia">
      <p><b>Vídeo de referencia:</b> <a href={r.link} target="_blank" rel="noreferrer">{r.titulo}</a><br />
        <span className="suave">{sinUso ? 'Este estilo parte de una imagen o un clip y no puede usarlo: elige otro estilo.' : onQuitar ? r.plan ? 'Se usa con su análisis y tus cambios.' : 'Ya está puesto como punto de partida.' : 'Elige el estilo con el que quieres hacer el tuyo.'}</span></p>
      <button className="secundario" onClick={() => { quitarReferencia(); setR(null); onQuitar?.(r); }}>Quitar</button>
    </div>
  );
}
