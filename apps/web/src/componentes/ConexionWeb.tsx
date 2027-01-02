// Ajustes → Web de Umbra: pegar el código de la web para que este PC haga los vídeos que su dueño pide desde ella.
import { useEffect, useState } from 'react';
import { api } from '../api';
import type { EstadoNube } from '../paginas/Personas';
import { sonar } from '../sonido';
import { Fallo } from './Fallo';

export function ConexionWeb() {
  const [e, setE] = useState<EstadoNube | null>(null);
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { api<EstadoNube>('/api/nube').then(setE, (x: Error) => setError(x.message)); }, []);
  const hacer = async (init: RequestInit) => {
    setOcupado(true); setError('');
    try { setE(await api<EstadoNube>('/api/nube', init)); setCodigo(''); sonar('ok'); } catch (x) { setError((x as Error).message); sonar('error'); }
    setOcupado(false);
  };
  return (
    <div className="panel">
      <h2>Web de Umbra</h2>
      <p className="suave">Pide y revisa vídeos desde cualquier sitio. Los hace este PC, con tu motor de IA, mientras Umbra esté abierta.</p>
      {e?.conectado ? (
        <>
          <p>✔ Conectado a <a href={e.url!} target="_blank" rel="noreferrer">{e.url}</a></p>
          {e.esperan != null && <p><a href="#/personas">Ver las personas y sus ordenadores</a></p>}
          {e.error && <p className="error">{e.error}. Se sigue intentando.</p>}
          <button className="secundario" disabled={ocupado} onClick={() => { if (confirm(e.exige ? '¿Salir de Umbra en este ordenador? Se para lo que esté haciendo y tendrás que volver a entrar con tu correo. Los vídeos siguen aquí.' : '¿Desconectar este PC de la web? Los vídeos siguen aquí.')) void hacer({ method: 'DELETE' }).then(() => window.dispatchEvent(new Event('acceso'))); }}>{e.exige ? 'Salir de mi cuenta' : 'Desconectar'}</button>
        </>
      ) : e && (
        <form onSubmit={(x) => { x.preventDefault(); void hacer({ method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codigo }) }); }}>
          <p className="suave">En la web, abre «Mi PC», crea tu código y pégalo aquí. Se guarda solo en este equipo.</p>
          <p>
            <input type="password" autoComplete="off" aria-label="Código de conexión" className="clave" value={codigo} placeholder="UMBRA-…" onChange={(x) => setCodigo(x.target.value)} />{' '}
            <button disabled={!codigo.trim() || ocupado}>{ocupado ? 'Conectando…' : 'Conectar'}</button>
          </p>
        </form>
      )}
      {error && <Fallo texto={error} />}
    </div>
  );
}
