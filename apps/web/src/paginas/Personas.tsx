// Personas de la web de Umbra, solo en el PC de su dueño: quién pide entrar, quién tiene acceso y qué ordenadores están encendidos.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { sonar } from '../sonido';
import { Fallo } from '../componentes/Fallo';
import { CifrasGente, VideosDe, type Cuentas } from '../componentes/Gente';

interface Persona {
  correo: string; nombre: string | null; mensaje: string | null; estado: 'pendiente' | 'activo' | 'bloqueado';
  pedidos: number; terminados: number; creado: string; visto: string | null; pc: string | null; encendido: boolean;
  cuentas?: Cuentas | null;
  /** Falta si la web todavía no lo cuenta. */
  umbra?: { version: string | null; estado: string } | null;
}
export interface EstadoNube { conectado: boolean; url: string | null; error: string | null; esperan: number | null; /** Sin la conexión, Umbra no se abre. */ exige?: boolean }

const hora = (t: string) => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Solicitudes sin contestar, o null si este PC no es el del dueño de la web. Al contestar una se pide otra vez. */
export function useEsperan() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const pedir = () => { api<EstadoNube>('/api/nube').then((e) => setN(e.esperan ?? null), () => { /* ya avisa la barra de caída */ }); };
    pedir();
    const t = setInterval(pedir, 10_000);
    window.addEventListener('personas', pedir);
    return () => { clearInterval(t); window.removeEventListener('personas', pedir); };
  }, []);
  return n;
}

export function Personas() {
  const [lista, setLista] = useState<Persona[] | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const pedir = useCallback(() => api<Persona[]>('/api/nube/personas').then((l) => { setLista(l); setError(''); }, (e: Error) => setError(e.message)), []);
  useEffect(() => {
    void pedir();
    api<EstadoNube>('/api/nube').then((e) => setUrl(e.url ?? ''), () => {});
    const t = setInterval(() => void pedir(), 15_000);
    return () => clearInterval(t);
  }, [pedir]);

  const quien = (p: Persona) => p.nombre ?? p.correo;
  const contestar = async (p: Persona, estado: 'activo' | 'bloqueado') => {
    if (estado === 'bloqueado' && !confirm(`¿Rechazar a ${quien(p)}? No podrá entrar. Si cambias de idea, puedes darle acceso desde la web.`)) return;
    setOcupado(true); setFallo('');
    try {
      await api(`/api/nube/personas/${encodeURIComponent(p.correo)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estado }) });
      sonar('ok');
    } catch (e) { setFallo((e as Error).message); sonar('error'); }
    await pedir();
    window.dispatchEvent(new Event('personas'));
    setOcupado(false);
  };

  const de = (estado: Persona['estado']) => lista?.filter((p) => p.estado === estado) ?? [];
  const esperan = de('pendiente'), activas = de('activo'), sin = de('bloqueado');
  const nombre = (p: Persona) => <div className="persona-quien"><b>{quien(p)}</b>{p.nombre && <span className="suave">{p.correo}</span>}</div>;
  return (
    <>
      <h1>Personas</h1>
      <p className="suave">Quién usa tu web de Umbra y qué ordenadores están conectados.</p>
      {(fallo || error) && <Fallo texto={fallo || error} />}
      {!lista && !error && <p className="suave">Cargando…</p>}
      {lista && (
        <>
          {lista.length > 0 && <CifrasGente gente={lista} />}
          {esperan.length > 0 && (
            <div className="panel personas-espera">
              <h2>Quieren entrar ({esperan.length})</h2>
              <ul className="personas">
                {esperan.map((p) => (
                  <li key={p.correo}>
                    {nombre(p)}
                    <div>{p.mensaje && <span>«{p.mensaje}»</span>}<span className="suave">Lo pidió el {hora(p.creado)}</span></div>
                    <div className="acciones">
                      <button disabled={ocupado} onClick={() => void contestar(p, 'activo')}>Aceptar</button>
                      <button className="borrar" disabled={ocupado} onClick={() => void contestar(p, 'bloqueado')}>Rechazar</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="panel">
            <h2>Con acceso ({activas.length})</h2>
            {!activas.length && <p className="suave">Todavía no hay nadie más. Comparte la dirección de tu web y aquí aparecerán las solicitudes.</p>}
            <ul className="personas con-boton">
              {activas.map((p) => (
                <li key={p.correo}>
                  {nombre(p)}
                  <div>
                    <span className={p.encendido ? 'pc-on' : 'suave'}>{p.encendido ? '● PC encendido' : p.pc ? `○ PC apagado, visto el ${hora(p.pc)}` : '○ Sin PC conectado'}</span>
                    <span className="suave">{p.visto ? `Entró en la web el ${hora(p.visto)}` : 'Aún no ha entrado en la web'}</span>
                  </div>
                  <div>
                    {p.umbra && (p.umbra.estado === 'al_dia' ? <span className="suave">Umbra {p.umbra.version}, al día</span> : <span className="aviso">Umbra {p.umbra.version ?? ''} {['pedida', 'en_marcha'].includes(p.umbra.estado) ? 'actualizándose' : 'sin actualizar'}</span>)}
                    <VideosDe de={p} />
                  </div>
                  {/* Quitar el acceso se hace con la sesión de la web: quien use este PC no puede dejar a nadie fuera. */}
                  <div className="acciones"><a className="boton borrar" href={`${url}/#/usuarios/${encodeURIComponent(p.correo)}`} target="_blank" rel="noreferrer">Bloquear</a></div>
                </li>
              ))}
            </ul>
          </div>
          {sin.length > 0 && <div className="panel"><h2>Bloqueadas ({sin.length})</h2><p className="suave">No pueden usar Umbra ni volver a pedir acceso con ese correo.</p><ul className="personas">{sin.map((p) => <li key={p.correo}>{nombre(p)}<div><VideosDe de={p} /></div></li>)}</ul></div>}
        </>
      )}
      {url && <p className="suave">Para devolver el acceso, eliminar una cuenta o desconectar un ordenador, <a href={`${url}/#/usuarios`} target="_blank" rel="noreferrer">abre la web</a>.</p>}
    </>
  );
}
