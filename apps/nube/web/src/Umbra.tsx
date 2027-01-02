// Versión de la Umbra de cada persona y el botón que la actualiza. La cambia su propio PC; aquí solo se pide.
import { useState } from 'react';
import { api, LINEA_MAC, type Umbra } from './api';

/** En una línea, para las listas del dueño. */
export function VersionDe({ umbra: u }: { umbra: Umbra | null }) {
  if (!u) return null;
  return u.estado === 'al_dia' ? <span className="suave">Umbra {u.version}, al día</span>
    : <span className="aviso">{u.version ? `Umbra ${u.version}, ` : 'Umbra '}{u.estado === 'en_marcha' || u.estado === 'pedida' ? 'actualizándose' : 'sin actualizar'}</span>;
}

export function TuUmbra({ umbra: u, alCambiar }: { umbra: Umbra | null; alCambiar: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const pedir = async () => {
    setOcupado(true); setError('');
    try { await api('/equipo/actualizar', 'POST'); await alCambiar(); } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  };
  if (!u) return <section className="n-umbra"><h2>Tu Umbra</h2><p className="suave">Cuando conectes tu ordenador, aquí verás si está actualizada. <a href="#/pc">Conectarlo</a></p></section>;
  return (
    <section className="n-umbra" aria-live="polite">
      <h2>Tu Umbra</h2>
      {u.estado === 'al_dia' && <p className="n-on">✔ Actualizada. Tienes la versión {u.version}.</p>}
      {u.estado === 'en_marcha' && <p><b>Actualizando…</b> {(u.encendido && u.mensaje) || 'Tu Umbra se cierra y se vuelve a abrir sola. Puede tardar unos minutos.'}</p>}
      {u.estado === 'pedida' && <p><b>Actualización pedida.</b> {u.encendido ? 'Tu ordenador empieza en unos segundos.' : 'Tu ordenador está apagado o tiene Umbra cerrada: se actualizará cuando la abras.'}</p>}
      {(u.estado === 'vieja' || u.estado === 'error') && <>
        <p className="aviso"><b>Hay una versión nueva.</b> Tienes la {u.version}{u.ultima !== u.version && <> y ya está la {u.ultima}</>}.</p>
        <ul>{u.novedades.map((n) => <li key={n}>{n}</li>)}</ul>
        {u.estado === 'error' && u.mensaje && <p className="error" role="alert">{u.mensaje}</p>}
        <button disabled={ocupado} onClick={() => void pedir()}>{u.estado === 'error' ? 'Volver a intentarlo' : 'Actualizar mi Umbra'}</button>
        <p className="suave">Tus vídeos se conservan. Si hay uno haciéndose, espera a que termine.</p>
      </>}
      {u.estado === 'manual' && <>
        <p className="aviso"><b>Hay una versión nueva ({u.ultima}).</b> Esta vez hay que ponerla a mano; las siguientes serán con un botón.</p>
        <p><b>En Mac:</b> cierra Umbra, <a href="/api/umbra/mac" download>descarga la versión nueva</a>, abre Terminal, pega esta línea y pulsa Intro.</p>
        <textarea readOnly rows={3} value={LINEA_MAC} aria-label="Línea para actualizar Umbra en Mac" onFocus={(x) => x.target.select()} />
        <p><b>En Windows:</b> cierra Umbra, <a href="/api/umbra/windows" download>descarga la versión nueva</a>, copia su contenido encima de tu carpeta de Umbra, acepta reemplazar y abre <code>iniciar.cmd</code>.</p>
        <p className="suave">Tus vídeos y ajustes se conservan.</p>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
