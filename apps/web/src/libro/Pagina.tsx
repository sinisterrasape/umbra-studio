// La página real del libro, al lado del texto.
import { useEffect, useRef, useState } from 'react';
import { postJson } from '../api';
import { EN_PC } from '../lugar';
import type { EstadoTypst } from '../tipos';
import type { Vista } from './usarLibro';
import { Fallo } from '../componentes/Fallo';

/** «vez»: al cambiar, la página vuelve a donde se le dice aunque se hubiera pasado a mano. «donde»: el bloque o el capítulo que se está escribiendo; la página lo sigue hasta que se pasa de página a mano. */
export function Pagina({ ruta, vista, fallo, typst, bloque, capitulo, vez = 0, alDia, onTypst }: { ruta: string; vista: Vista | null; fallo: string; typst: EstadoTypst; bloque: string | null; capitulo: string; vez?: number; alDia: boolean; onTypst: () => Promise<unknown> }) {
  const [n, setN] = useState(1), [visto, setVisto] = useState<{ src: string; n: number } | null>(null), [mal, setMal] = useState('');
  const aMano = useRef(false), donde = useRef('');
  useEffect(() => {
    if (!vista) return;
    const aqui = `${capitulo}/${bloque}/${vez}`;
    if (donde.current !== aqui) { donde.current = aqui; aMano.current = false; }
    const suya = (bloque && vista.marcas[bloque]) || vista.marcas[capitulo];
    setN((x) => Math.min(Math.max(1, aMano.current || !suya ? x : suya), vista.paginas));
  }, [vista, bloque, capitulo, vez]);
  // La página de antes se queda hasta que la nueva está dibujada: no parpadea.
  const src = vista ? `${ruta}/vista/${vista.huella}/${n}` : '';
  useEffect(() => {
    if (!src) return;
    const i = new Image(); let vale = true;
    i.onload = () => { if (vale) { setVisto({ src, n }); setMal(''); } };
    i.onerror = () => { if (vale) setMal('No se pudo dibujar esta página.'); };
    i.src = src;
    return () => { vale = false; };
  }, [src, n]);
  useEffect(() => {
    if (!typst.instalando) return;
    const t = setInterval(() => void onTypst().catch(() => {}), 1000);
    return () => clearInterval(t);
  }, [typst.instalando, onTypst]);
  const pasar = (a: number) => { aMano.current = true; setN(a); };

  if (!typst.instalado) return (
    <div className="panel">
      <h2>La página real</h2>
      <p>Aquí verás cada página tal como saldrá en el PDF. Umbra usa Typst, un programa gratuito: lo descarga una sola vez de su GitHub oficial (unos 25 MB) y lo guarda en {EN_PC ? 'este' : 'tu'} ordenador.</p>
      {typst.instalando ? <div role="status"><p><b>{typst.instalando}…</b></p><progress aria-label="Descargando" /></div>
        : <>{typst.error && <Fallo texto={typst.error} tarea />}{!EN_PC ? <p className="aviso">Se prepara una sola vez, en tu ordenador: abre allí este libro y pulsa «Preparar la página».</p> : <button type="button" className="ancho-entero" onClick={() => void postJson('/api/productos/typst', {}).then(onTypst).catch((e: Error) => setMal(e.message))}>Preparar la página</button>}</>}
      {mal && <Fallo texto={mal} />}
      <p className="suave">Mientras tanto puedes escribir.</p>
    </div>
  );
  return (
    <>
      <div className="hoja-real" aria-busy={!alDia || visto?.src !== src}>
        {visto ? <img src={visto.src} alt={`Página ${visto.n} del libro`} /> : !fallo && <p className="suave">Maquetando…</p>}
      </div>
      {(fallo || mal) && <Fallo texto={fallo || mal} />}
      {vista && <div className="paginador">
        <button type="button" className="secundario" disabled={n <= 1} onClick={() => pasar(n - 1)} aria-label="Página anterior">Anterior</button>
        <span role="status">Hoja {n} de {vista.paginas}</span>
        <button type="button" className="secundario" disabled={n >= vista.paginas} onClick={() => pasar(n + 1)} aria-label="Página siguiente">Siguiente</button>
      </div>}
    </>
  );
}
