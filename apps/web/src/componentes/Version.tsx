// Versión de Umbra en este equipo y el botón que la actualiza.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { sonar } from '../sonido';

export interface EstadoVersion {
  version: string; nueva: { version: string; fecha: string; novedades: string[] } | null; desarrollo: boolean;
  estado: 'quieta' | 'descargando' | 'esperando' | 'reiniciando' | 'error'; mensaje: string | null; motivo: string | null;
}
export const actualizando = (v: EstadoVersion | null) => !!v && ['descargando', 'esperando', 'reiniciando'].includes(v.estado);

/** Pregunta cada 30 s, y cada 2 s mientras se actualiza. Con Umbra cerrada se queda con lo último que supo. */
export function useVersion() {
  const [v, setV] = useState<EstadoVersion | null>(null);
  const pedir = useCallback(() => api<EstadoVersion>('/api/version').then(setV, () => {}), []);
  const cada = actualizando(v) ? 2000 : 30_000;
  useEffect(() => {
    void pedir();
    const t = setInterval(() => void pedir(), cada);
    window.addEventListener('version', pedir);
    return () => { clearInterval(t); window.removeEventListener('version', pedir); };
  }, [pedir, cada]);
  return v;
}

export function PanelVersion() {
  const v = useVersion();
  const [error, setError] = useState('');
  const pedir = async () => {
    setError('');
    try { await api('/api/version/actualizar', { method: 'POST' }); sonar('ok'); } catch (e) { setError((e as Error).message); sonar('error'); }
    window.dispatchEvent(new Event('version'));
  };
  if (!v) return null;
  const n = v.nueva;
  return (
    <div className={`panel${n ? ' version-nueva' : ''}`} aria-live="polite">
      <h2>Tu Umbra</h2>
      {actualizando(v) ? <p><b>{v.estado === 'descargando' ? 'Descargando la versión nueva…' : v.estado === 'esperando' ? 'Actualización lista.' : 'Actualizando…'}</b> {v.mensaje ?? 'Umbra se cierra y se vuelve a abrir sola. Puede tardar unos minutos: no cierres su ventana.'}</p>
        : <>
          {!n ? <p>✔ Actualizada. Tienes la versión {v.version}.</p> : v.desarrollo ? <p><b>Hay cambios nuevos en este PC.</b> Vuelve a abrir Umbra para usarlos.</p> : <>
            <p><b>Hay una versión nueva: la {n.version}.</b> Tienes la {v.version}.</p>
            <ul>{n.novedades.map((x) => <li key={x}>{x}</li>)}</ul>
          </>}
          {v.estado === 'error' && v.mensaje && <p className="error" role="alert">{v.mensaje}</p>}
          {n && (v.motivo ? v.estado !== 'error' && <p className="aviso">{v.motivo}</p> : <>
            <button onClick={() => void pedir()}>{v.desarrollo ? 'Volver a abrir Umbra' : v.estado === 'error' ? 'Volver a intentarlo' : 'Actualizar mi Umbra'}</button>
            <p className="suave">Tus vídeos se conservan. Si hay uno haciéndose, espera a que termine.</p>
          </>)}
        </>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
