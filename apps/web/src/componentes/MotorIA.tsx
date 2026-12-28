// Motor de IA de este equipo: elegirlo e iniciar sesión (Ajustes), y el aviso «conecta tu cuenta» del resto de páginas.
import { useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { EN_PC } from '../lugar';
import { sonar } from '../sonido';

export interface FichaMotor {
  id: string; nombre: string; cuenta: string; coste: string; aviso: string | null; clave: { url: string } | null;
  instalado: boolean; sesion: boolean; metodo?: string; detalle: string;
}
const putJson = (ruta: string, cuerpo: unknown) => api(ruta, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });

/** Estado del motor activo (o del que se pida); mientras espera una instalación o un inicio de sesión, lo consulta cada 3 s. */
export function useSesionIA(motor = 'activo') {
  const [estado, setEstado] = useState<FichaMotor | null>(null);
  const [esperando, setEsperando] = useState<'' | 'instalar' | 'login'>('');
  const [error, setError] = useState('');
  const vivo = useRef(true);
  const comprobar = () => api<FichaMotor>(`/api/motores/${motor}`).then((e) => { if (vivo.current) setEstado(e); return e; });
  useEffect(() => {
    vivo.current = true;
    // Las IA se conectan en el PC: en el celular no se pregunta.
    if (EN_PC) comprobar().catch((e: Error) => setError(e.message));
    return () => { vivo.current = false; };
  }, [motor]);
  useEffect(() => {
    if (!esperando) return;
    const t = setInterval(() => void comprobar().then((e) => { if (e.sesion || (esperando === 'instalar' && e.instalado)) setEsperando(''); }, () => {}), 3000);
    const limite = setTimeout(() => setEsperando(''), 10 * 60 * 1000);
    return () => { clearInterval(t); clearTimeout(limite); };
  }, [esperando]);
  const abrir = async (que: 'instalar' | 'login') => {
    setError('');
    try { await postJson(`/api/motores/${estado?.id}/${que}`, {}); setEsperando(que); } catch (e) { setError((e as Error).message); }
  };
  return { estado, esperando, error, abrir, comprobar };
}
type Sesion = ReturnType<typeof useSesionIA>;

export function FormularioClave({ url, onGuardada }: { url: string; onGuardada: () => void }) {
  const [clave, setClave] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const guardar = async () => {
    setOcupado(true); setError('');
    try { await putJson('/api/motores/gemini/clave', { clave }); setClave(''); sonar('ok'); onGuardada(); } catch (e) { setError((e as Error).message); sonar('error'); }
    setOcupado(false);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <p>Crea tu clave gratis en <a href={url} target="_blank" rel="noreferrer">Google AI Studio</a> y pégala aquí. Se guarda solo en este equipo.</p>
      <p>
        <input type="password" autoComplete="off" aria-label="Clave de Gemini" className="clave" value={clave} onChange={(e) => setClave(e.target.value)} />{' '}
        <button disabled={!clave.trim() || ocupado}>{ocupado ? 'Comprobando…' : 'Guardar clave'}</button>
      </p>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

/** Botones para instalar o conectar un motor que todavía no está listo. */
function Conectar({ sesion }: { sesion: Sesion }) {
  const { estado: m, esperando, error, abrir, comprobar } = sesion;
  if (!m || m.sesion) return null;
  const que = m.instalado ? 'login' : 'instalar';
  return (
    <>
      {m.instalado && m.clave ? <FormularioClave url={m.clave.url} onGuardada={() => void comprobar()} /> : (
        <>
          <p>{m.instalado ? 'Se abrirá una ventana y después tu navegador: entra con tu cuenta y autoriza el acceso. Umbra no ve ni guarda tu contraseña.' : 'Falta su programa oficial. Se abrirá una ventana que lo descarga e instala.'}</p>
          {esperando === que && <p className="aviso"><span className="pulso">●</span> {m.instalado ? 'Esperando a que inicies sesión en el navegador…' : 'Esperando a que termine la instalación…'} (se detecta sola)</p>}
          <div className="acciones">
            <button onClick={() => void abrir(que)}>{esperando === que ? 'Abrir otra vez la ventana' : m.instalado ? 'Iniciar sesión' : 'Instalar'}</button>
            <button className="secundario" onClick={() => void comprobar()}>Comprobar</button>
          </div>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

/** Paso «Conecta tu motor de IA». No muestra nada si ya está conectado (salvo que se pida `siempre`). */
export function PasoSesion({ sesion, siempre = false }: { sesion: Sesion; siempre?: boolean }) {
  const { estado: m, error } = sesion;
  if (!EN_PC) return null;
  if (!m) return <div className="panel sesion"><p className={error ? 'error' : 'suave'}>{error || 'Comprobando el motor de IA…'}</p></div>;
  if (m.sesion) return siempre ? <p className="sesion-ok">✔ Lo hará {m.nombre}. <a href="#/ajustes">Cambiar</a></p> : null;
  return (
    <div className="panel sesion">
      <h3>Conecta {m.nombre}</h3>
      <Conectar sesion={sesion} />
      <p className="suave">¿Prefieres otra IA? Elígela en <a href="#/ajustes">Ajustes</a>.</p>
    </div>
  );
}

function TarjetaMotor({ m, puesto, activo, fija, onPrimera, onCambio }: { m: FichaMotor; puesto: number; activo: boolean; fija: boolean; onPrimera: () => void; onCambio: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const quitar = async () => {
    if (!confirm('¿Quitar la clave de Gemini de este equipo?')) return;
    await api('/api/motores/gemini/clave', { method: 'DELETE' });
    onCambio();
  };
  return (
    <div className={`motor ${activo ? 'activo' : ''}`}>
      <h3>{puesto}. {m.nombre}</h3>
      <p className="suave">{m.cuenta}. {m.coste}.</p>
      {m.aviso && <p className="aviso">{m.aviso}</p>}
      <p className={m.sesion ? 'sesion-ok' : 'suave'}>{m.sesion ? '✔ ' : ''}{m.detalle}</p>
      {abierto && !m.sesion ? <ConectarMotor id={m.id} onConectado={() => { setAbierto(false); sonar('ok'); onCambio(); }} /> : (
        <div className="acciones">
          {activo && <b>▶ Empieza los vídeos</b>}
          {!m.sesion && <button onClick={() => setAbierto(true)}>Conectar</button>}
          {m.sesion && puesto > 1 && <button className="secundario" onClick={onPrimera}>Poner primera</button>}
          {fija && puesto === 1 && <span className="suave">La pusiste primera</span>}
          {m.sesion && m.clave && <button className="secundario" onClick={() => void quitar()}>Quitar clave</button>}
        </div>
      )}
    </div>
  );
}

function ConectarMotor({ id, onConectado }: { id: string; onConectado: () => void }) {
  const sesion = useSesionIA(id);
  useEffect(() => { if (sesion.estado?.sesion) onConectado(); }, [sesion.estado?.sesion]);
  return sesion.estado ? <Conectar sesion={sesion} /> : <p>Comprobando…</p>;
}

/** Ajustes → Motor de IA: conectar cada una y ver o cambiar el orden. */
export function ElegirMotor({ onCambio }: { onCambio: () => void }) {
  const [d, setD] = useState<{ primera: string | null; motores: FichaMotor[] } | null>(null);
  const [error, setError] = useState('');
  const cargar = () => api<{ primera: string | null; motores: FichaMotor[] }>('/api/motores').then(setD, (e: Error) => setError(e.message));
  useEffect(() => { void cargar(); }, []);
  const cambio = () => { void cargar(); onCambio(); };
  const primera = async (id: string | null) => {
    setError('');
    try { await putJson('/api/motores', { primera: id }); sonar('ok'); cambio(); } catch (e) { setError((e as Error).message); sonar('error'); }
  };
  const activo = d?.motores.find((m) => m.sesion)?.id;
  return (
    <div className="panel">
      <h2>Motor de IA</h2>
      <p className="suave">La IA que escribe y dibuja tus vídeos, con tu propia cuenta. Empieza la primera que tengas conectada y, si llega a su límite, sigue sola la siguiente.</p>
      {!d && !error && <p>Comprobando…</p>}
      <div className="motores">{d?.motores.map((m, i) => <TarjetaMotor key={m.id} m={m} puesto={i + 1} activo={m.id === activo} fija={d.primera === m.id} onPrimera={() => void primera(m.id)} onCambio={cambio} />)}</div>
      {d?.primera && <p><button className="secundario" onClick={() => void primera(null)}>Volver al orden automático</button></p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
