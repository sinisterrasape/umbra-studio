import { useEffect, useRef, useState } from 'react';
import type { Archivo } from './api';
import { iphone } from './Celular';

/** Por encima de esto, el iPhone puede quedarse sin memoria al prepararlo. */
const MAX = 300e6;

/**
 * Descarga un archivo. En iPhone, los vídeos se guardan en Fotos con el menú de compartir, que exige una pulsación
 * con el archivo ya bajado: por eso son dos pasos.
 */
export function Guardar({ archivo: a }: { archivo: Archivo }) {
  const [parte, setParte] = useState<number | null>(null);
  const [listo, setListo] = useState<File | null>(null);
  const [error, setError] = useState('');
  const corte = useRef<AbortController>(null);
  useEffect(() => () => corte.current?.abort(), []);
  const ruta = `/api/archivos/${encodeURIComponent(a.id)}?descargar=1`;
  const fotos = iphone && a.tam <= MAX && a.tipo.startsWith('video/') && !!navigator.canShare?.({ files: [new File([''], 'a.mp4', { type: 'video/mp4' })] });
  const preparar = async () => {
    setError(''); setParte(0);
    try {
      corte.current = new AbortController();
      const r = await fetch(ruta, { redirect: 'manual', signal: corte.current.signal });
      if (!r.ok || !r.body) throw new Error();
      const trozos: Uint8Array<ArrayBuffer>[] = [], lector = r.body.getReader();
      for (let n = 0; ;) { const { done, value } = await lector.read(); if (done) break; trozos.push(value); n += value.length; setParte(n / a.tam); }
      setListo(new File(trozos, a.nombre, { type: a.tipo }));
    } catch { setError('No se pudo preparar. Comprueba la conexión y repite.'); }
    setParte(null);
  };
  const guardar = async () => { try { await navigator.share({ files: [listo!] }); } catch (e) { if ((e as Error).name !== 'AbortError') setError('No se pudo guardar. Usa «Descargar».'); } };
  return (
    <>
      {fotos && (listo ? <button onClick={guardar}>Guardar en Fotos</button>
        : <button disabled={parte !== null} onClick={preparar}>{parte === null ? 'Preparar para Fotos' : `Preparando… ${Math.round(parte * 100)} %`}</button>)}
      <a className={`boton ${fotos ? 'secundario' : ''}`} href={ruta} download={a.nombre}>{a.tipo === 'application/zip' ? 'Descargar ZIP' : 'Descargar'}</a>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
