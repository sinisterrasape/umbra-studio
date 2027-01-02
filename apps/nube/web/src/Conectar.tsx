// El ordenador manda aquí a su dueño para que entre con su correo. Con la cuenta aceptada, un botón le devuelve el código que lo conecta.
import { useState } from 'react';
import { Compas } from '../../../web/src/componentes/Logo';
import { api, useSondeo, type Estado } from './api';

const SITIO = 'conectar';
/** «?conectar=PUERTO.SECRETO». Se guarda en esta pestaña: hay que entrar, pedir acceso y esperar antes de usarlo. */
export function apuntarOrdenador() {
  const x = new URLSearchParams(location.search).get(SITIO);
  if (x === null) return;
  if (/^\d{4,5}\.[0-9a-f]{48}$/.test(x)) sessionStorage.setItem(SITIO, x);
  history.replaceState(null, '', location.pathname + location.hash);
}
export const hayOrdenador = () => !!sessionStorage.getItem(SITIO);
export const olvidarOrdenador = () => sessionStorage.removeItem(SITIO);

/** Vuelve a Umbra con el código en el cuerpo del envío: nunca en la dirección, que se queda en el historial. */
function volver(codigo: string) {
  const [puerto, estado] = sessionStorage.getItem(SITIO)!.split('.');
  olvidarOrdenador();
  const f = document.createElement('form');
  f.method = 'post'; f.action = `http://localhost:${puerto}/api/acceso/volver`;
  for (const [name, value] of Object.entries({ estado, codigo })) f.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }));
  document.body.append(f); f.submit();
}

export function ConectarOrdenador({ admin, correo, alSalir }: { admin: boolean; correo: string; alSalir: () => void }) {
  const { dato: e } = useSondeo<Estado>('/estado', 60_000);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const conectar = async () => {
    setOcupado(true); setError('');
    try { volver((await api<{ codigo: string }>('/equipo', 'POST')).codigo); } catch (x) { setError((x as Error).message); setOcupado(false); }
  };
  const fuera = () => { olvidarOrdenador(); alSalir(); };
  return <section className="acc-hoja">
    <Compas className="logo-simbolo" />
    <h1>Ya tienes acceso</h1>
    {admin ? <p>Eres el administrador. Por seguridad, tu ordenador no se conecta desde aquí, sino con <code>conectar.mjs</code>, en la carpeta <code>apps/nube</code>.</p>
      : <p>Conecta este ordenador a tu cuenta, <b>{correo}</b>, y Umbra se abrirá.</p>}
    {!admin && e?.pc.conectado && <p className="aviso">Tu cuenta ya tiene un ordenador. Si es otro, allí Umbra se cerrará: cada cuenta usa uno.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="acciones">
      {!admin && <button disabled={ocupado} onClick={() => void conectar()}>{ocupado ? 'Conectando…' : 'Conectar este ordenador'}</button>}
      <button className="secundario" disabled={ocupado} onClick={fuera}>{admin ? 'Ir a la web' : 'Ahora no'}</button>
    </div>
  </section>;
}
