// Publisher: vídeos por publicar con sus subidas, calendario y canales de YouTube conectados en este PC.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { EN_PC } from '../lugar';
import { porSemana, type Franja } from '../huecos';
import { sonar } from '../sonido';
import { Calendario } from '../componentes/Calendario';
import { Dialogo } from '../componentes/Dialogo';
import { Horario } from '../componentes/Horario';
import { PorPublicar } from '../componentes/PorPublicar';
import { Fallo } from '../componentes/Fallo';

export interface Canal { programados: number; id: string; nombre: string; usuario: string | null; color: number; estado: 'conectado' | 'caducado';
  /** Falta si el ordenador tiene una Umbra anterior. */
  horario?: Franja[] }
export const COLORES = ['#1597c9', '#e0408c', '#8a4dff', '#c98a00', '#2a9d47', '#d95b00', '#3f74e8', '#8e8e93'];

function Conectar({ texto }: { texto: string }) {
  return <a className="boton" href="/api/publisher/conectar" target="_blank" rel="noreferrer">{texto}</a>;
}

const PESTANAS = { '': ['Por publicar', PorPublicar], calendario: ['Calendario', Calendario], canales: ['Canales', Canales] } as const;
export function Publisher({ pestana }: { pestana?: string }) {
  const actual = pestana && pestana in PESTANAS ? pestana as keyof typeof PESTANAS : '', Pagina = PESTANAS[actual][1];
  return (
    <>
      <h1>Publisher</h1>
      <nav className="pestanas" aria-label="Publisher">
        {Object.entries(PESTANAS).map(([k, [nombre]]) => <a key={k} href={`#/publisher${k && `/${k}`}`} aria-current={k === actual ? 'page' : undefined}>{nombre}</a>)}
      </nav>
      <Pagina />
    </>
  );
}

/** El permiso se da en la página de Google, en otra pestaña. */
function Canales() {
  const [datos, setDatos] = useState<{ listo: boolean; canales: Canal[] } | null>(null);
  const [quitar, setQuitar] = useState<Canal | null>(null);
  const [horario, setHorario] = useState<Canal | null>(null);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const pedir = useCallback(() => api<{ listo: boolean; canales: Canal[] }>('/api/publisher/canales').then((d) => { setDatos(d); setError(''); }, (e: Error) => setError(e.message)), []);
  // Al volver de la pestaña de Google, el canal nuevo aparece solo.
  useEffect(() => {
    void pedir();
    const t = setInterval(() => { if (!document.hidden) void pedir(); }, EN_PC ? 4000 : 15_000);
    window.addEventListener('focus', pedir);
    return () => { clearInterval(t); window.removeEventListener('focus', pedir); };
  }, [pedir]);
  const canales = datos?.canales ?? [];
  return (
    <>
      <p className="suave">Los canales de YouTube donde Umbra puede subir tus vídeos.</p>
      {error && <Fallo texto={error} />}
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {!datos && !error && <p className="suave">Cargando…</p>}
      {datos && !datos.listo && <div className="panel">{EN_PC ? <p>Falta conectar este equipo a la web de Umbra: hazlo en <a href="#/ajustes">Ajustes</a> y Publisher se prepara solo en unos segundos. Si ya está conectado, espera un momento.</p> : <p>Abre Umbra en tu ordenador, con la última versión: Publisher se prepara solo.</p>}</div>}
      {datos && (datos.listo || canales.length > 0) && (
        <div className="panel">
          <h2>Canales</h2>
          {canales.length > 0 && (
            <ul className="personas canales">
              {canales.map((c) => (
                <li key={c.id}>
                  <div><b><i className="canal-color" style={{ background: COLORES[c.color % COLORES.length] }} />{c.nombre}</b>{c.usuario && <span className="suave">{c.usuario}</span>}</div>
                  <div>{c.estado === 'conectado' ? <><span className="pc-on">✔ Conectado</span><span className="suave">{c.programados === 1 ? '1 vídeo programado' : `${c.programados} vídeos programados`}{!!c.horario?.length && ` · ${porSemana(c.horario) === 1 ? '1 hueco' : `${porSemana(c.horario)} huecos`} por semana`}</span></> : <><span className="aviso">Hay que volver a conectarlo</span><span className="suave">Si no, se quita de aquí a los 7 días.</span></>}</div>
                  <div className="acciones">
                    {EN_PC && c.estado === 'caducado' && <Conectar texto="Conectar" />}
                    {c.horario && <button className="secundario" onClick={() => { setAviso(''); setHorario(c); }}>Horario</button>}
                    {EN_PC && <button className="secundario" onClick={() => { setAviso(''); setQuitar(c); }}>Desconectar</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {!canales.length && <p>Aún no hay ningún canal conectado.</p>}
          {!EN_PC && <p className="suave">Los canales se conectan y se desconectan en tu ordenador, en Umbra → Publisher → Canales. Allí se queda guardado el permiso.</p>}
          {EN_PC && datos.listo && (
            <>
              <p><Conectar texto={canales.length ? '+ Conectar otro canal' : '+ Conectar un canal'} /></p>
              <p className="suave">Se abre la página de Google para que elijas cuenta y canal. Umbra nunca ve tu contraseña, y el permiso se guarda cifrado solo en este equipo.</p>
              <p className="suave">Si Google avisa de que no ha verificado la aplicación, es normal en aplicaciones pequeñas: comprueba que pone «Umbra Studio», pulsa «Configuración avanzada» y continúa. Marca todos los permisos que pida.</p>
            </>
          )}
        </div>
      )}
      {horario && <Horario canal={horario} onCerrar={(si) => { setHorario(null); if (si) { setAviso(`Horario de «${horario.nombre}» guardado.`); void pedir(); } }} />}
      {quitar && <DialogoQuitar canal={quitar} onCerrar={() => setQuitar(null)} onListo={(a) => { setQuitar(null); setAviso(a ?? ''); void pedir(); }} />}
    </>
  );
}

function DialogoQuitar({ canal, onCerrar, onListo }: { canal: Canal; onCerrar: () => void; onListo: (aviso: string | null) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const quitar = async () => {
    setOcupado(true); setError('');
    try {
      const { aviso } = await api<{ aviso: string | null }>(`/api/publisher/canales/${encodeURIComponent(canal.id)}`, { method: 'DELETE' });
      sonar('ok'); onListo(aviso);
    } catch (e) { setError((e as Error).message); setOcupado(false); sonar('error'); }
  };
  return (
    <Dialogo titulo="¿Desconectar este canal?" peligro ocupado={ocupado} onCerrar={onCerrar}>
      <p><b>{canal.nombre}</b></p>
      <p>Umbra retira el permiso en Google y borra lo que guarda de este canal, también sus subidas pendientes. El canal y sus vídeos en YouTube no cambian: los que ya tengan fecha se publicarán ese día.</p>
      <p className="suave">Si tienes más canales de la misma cuenta de Google, puede que haya que volver a conectarlos.</p>
      {error && <Fallo texto={error} />}
      <div className="acciones">
        <button className="secundario" disabled={ocupado} onClick={onCerrar} autoFocus>Cancelar</button>
        <button className="peligro" disabled={ocupado} onClick={() => void quitar()}>{ocupado ? 'Desconectando…' : 'Desconectar'}</button>
      </div>
    </Dialogo>
  );
}
