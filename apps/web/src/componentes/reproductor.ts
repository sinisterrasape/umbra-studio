// Un solo audio a la vez: al pulsar otra voz, la anterior se calla.
import { useEffect, useRef, useState } from 'react';
import { SIN_SERVIDOR } from '../api';
import { sonar } from '../sonido';

export function useReproductor() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const turno = useRef(0);
  const [sonando, setSonando] = useState<string | null>(null);
  const [cargando, setCargando] = useState<string | null>(null);
  const [error, setError] = useState('');
  function parar() {
    turno.current++;
    audio.current?.pause();
    if (audio.current) URL.revokeObjectURL(audio.current.src);
    audio.current = null;
    setSonando(null);
    setCargando(null);
  }
  useEffect(() => () => { turno.current++; audio.current?.pause(); }, []);

  /** Reproduce una URL (la primera vez el servidor puede tardar en generarla); si ya suena o carga, la para. */
  async function escuchar(clave: string, url: string) {
    const misma = sonando === clave || cargando === clave;
    parar();
    setError('');
    if (misma) return;
    const mio = turno.current;
    setCargando(clave);
    try {
      const r = await fetch(url).catch(() => { throw new Error(SIN_SERVIDOR); });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Error ${r.status}`);
      const datos = await r.blob();
      if (mio !== turno.current) return;
      const a = new Audio(URL.createObjectURL(datos));
      audio.current = a;
      a.onended = parar;
      await a.play();
      if (mio === turno.current) { setSonando(clave); setCargando(null); }
    } catch (e) {
      if (mio !== turno.current) return;
      parar();
      setError(e instanceof Error ? e.message : String(e));
      sonar('error');
    }
  }
  const texto = (clave: string) => (cargando === clave ? '… generando' : sonando === clave ? '■ Parar' : '▶ Escuchar');
  return { escuchar, parar, sonando, error, texto };
}
