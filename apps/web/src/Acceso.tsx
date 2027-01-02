// Antes de enseñar Umbra se mira si esta persona tiene permiso para usarla (apps/server/src/acceso.ts). Sin él, solo se ve cómo entrar.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { App } from './App';
import { api, SIN_SERVIDOR } from './api';
import { Compas } from './componentes/Logo';
import { Fallo } from './componentes/Fallo';
import { actualizando, PanelVersion, useVersion } from './componentes/Version';

interface Ficha { estado: 'abierta' | 'entrar' | 'comprobando' | 'bloqueada' | 'caducada'; correo: string | null; error: string | null; web: string | null; entrada?: string; sinRed: number | null }

export function Acceso() {
  const [f, setF] = useState<Ficha | null>(null);
  const [caida, setCaida] = useState(false);
  const pedir = useCallback(() => api<Ficha>('/api/acceso', { cache: 'no-store' }).then((x) => { setF(x); setCaida(false); }, () => setCaida(true)), []);
  useEffect(() => {
    void pedir();
    const t = setInterval(() => void pedir(), 4000);
    window.addEventListener('acceso', pedir);
    return () => { clearInterval(t); window.removeEventListener('acceso', pedir); };
  }, [pedir]);
  // Con Umbra apagada, la propia App ya dice cómo abrirla.
  if (!f && !caida) return null;
  if (!f || f.estado === 'abierta') return <>
    {f?.sinRed != null && f.sinRed <= 3 && <p className="acc-red" role="status"><b>Sin conexión con la web de Umbra.</b> Puedes seguir usando Umbra {f.sinRed === 1 ? '1 día' : `${f.sinRed} días`}. Después tendrás que conectarte un momento.</p>}
    <App />
  </>;
  return <Cerrada f={f} caida={caida} pedir={pedir} />;
}

function Cerrada({ f, caida, pedir }: { f: Ficha; caida: boolean; pedir: () => Promise<unknown> }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const version = useVersion(), primera = useRef('');
  // Tras actualizarse, esta página sigue siendo la vieja.
  useEffect(() => { if (!version) return; primera.current ||= version.version; if (version.version !== primera.current) location.reload(); }, [version]);
  const hacer = async (ruta: string) => {
    setOcupado(true); setError('');
    try { await api(ruta, { method: 'POST' }); } catch (e) { setError((e as Error).message); }
    // La web tarda un momento en contestar.
    if (ruta.endsWith('comprobar')) await new Promise((r) => setTimeout(r, 1500));
    await pedir(); setOcupado(false);
  };
  const hoja = (titulo: string, x: ReactNode) => <section className="acc-hoja"><Compas className="logo-simbolo" /><h1>{titulo}</h1>{x}
    {error && <Fallo texto={error} />}
    {(version?.nueva || actualizando(version)) && <PanelVersion />}
  </section>;
  const salir = (texto: string) => <button className="secundario" disabled={ocupado} onClick={() => void hacer('/api/acceso/salir')}>{texto}</button>;
  return <main className="acc-puerta" aria-live="polite">
    {caida ? hoja('Umbra está apagada', <p>{SIN_SERVIDOR}</p>)
      : f.estado === 'entrar' ? hoja('Umbra Studio', <>
        <p>Umbra es privada. Entra con tu correo para usarla.</p>
        {f.error && <p className="error" role="alert">{f.error}</p>}
        <div className="acciones"><a className="boton" href={f.entrada}>Entrar con mi correo</a></div>
        <p className="acc-nota">Te llegará un código al correo. Solo se pide la primera vez en este ordenador.</p>
      </>)
      : f.estado === 'bloqueada' ? hoja('Sin acceso', <>
        <p>{f.correo ? <>La cuenta <b>{f.correo}</b></> : 'Tu cuenta'} no puede usar Umbra. Si crees que es un error, habla con el administrador.</p>
        <div className="acciones">
          <button className="secundario" disabled={ocupado} onClick={() => void hacer('/api/acceso/carpeta')}>Abrir la carpeta de mis vídeos</button>
          {salir('Entrar con otro correo')}
        </div>
        <p className="acc-nota">Los vídeos que ya hiciste siguen en tu ordenador. Si te devuelven el acceso, esta pantalla se abre sola.</p>
      </>)
      : f.estado === 'caducada' ? hoja('Conéctate un momento', <>
        <p>Llevas varios días sin conexión. Umbra tiene que comprobar que sigues teniendo acceso.</p>
        <div className="acciones"><button disabled={ocupado} onClick={() => void hacer('/api/acceso/comprobar')}>{ocupado ? 'Comprobando…' : 'Comprobar ahora'}</button></div>
        {f.web && !ocupado && <p className="aviso">Todavía no hay conexión con la web de Umbra. Revisa tu internet.</p>}
        <p className="acc-nota">Tus proyectos siguen guardados.</p>
      </>)
      : hoja('Comprobando tu acceso', <>
        {f.web ? <p>No se puede hablar con la web de Umbra. Revisa tu internet: se sigue intentando solo.</p> : <p>Un momento…</p>}
        {f.web && <div className="acciones"><button disabled={ocupado} onClick={() => void hacer('/api/acceso/comprobar')}>{ocupado ? 'Comprobando…' : 'Comprobar ahora'}</button>{salir('Entrar otra vez')}</div>}
      </>)}
  </main>;
}
