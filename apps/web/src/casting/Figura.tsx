// La figura de un personaje, dibujada con el mismo código que los vídeos: lo que se ve aquí es lo que se mueve allí. No gasta IA.
import { useEffect, useMemo, useRef } from 'react';
import { rasgosDe, type Ficha, type Gesto } from '../../../server/src/casting/rasgos';
// @ts-expect-error El dibujo es de los estilos y va sin tipos.
import { figura, MOVIMIENTOS as LISTA } from '../../../../estilos/_comun/biblioteca/web/figura.js';

export type Vista = 'frente' | 'tres' | 'perfil' | 'espalda';
export const MOVIMIENTOS = LISTA as [string, string][];
export function Figura({ f, vista = 'frente', gesto = 'normal', busto = false, mueve = 'quieto', vivo = false, ancho = 300, alto = 420 }: { f: Ficha; vista?: Vista; gesto?: Gesto; busto?: boolean; mueve?: string; /** Se mueve; si no, es una imagen fija. */ vivo?: boolean; ancho?: number; alto?: number }) {
  const lienzo = useRef<HTMLCanvasElement>(null), clave = JSON.stringify(rasgosDe(f)), rasgos = useMemo(() => JSON.parse(clave), [clave]);
  useEffect(() => {
    const pinta = figura(lienzo.current!, rasgos) as (q: object) => void, q = { vista, gesto, busto, mueve };
    pinta({ ...q, t: 1 });
    if (!vivo || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0, antes = 0; const t0 = performance.now(), paso = (t: number) => { if (t - antes > 30) { antes = t; pinta({ ...q, t: 1 + (t - t0) / 1000 }); } id = requestAnimationFrame(paso); };
    id = requestAnimationFrame(paso); return () => cancelAnimationFrame(id);
  }, [rasgos, vista, gesto, busto, mueve, vivo]);
  return <canvas ref={lienzo} className="retrato" width={ancho} height={alto} role="img" aria-label={f.nombre || 'Tu personaje'} />;
}
