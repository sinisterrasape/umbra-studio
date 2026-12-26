// Publisher → Por publicar: las subidas en marcha y hechas, y los vídeos terminados que aún no están en ningún canal.
import { useCallback, useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { COLORES, type Canal } from '../paginas/Publisher';
import { sonar } from '../sonido';

interface Subida {
  id: string; proyecto: string; canal: string; formato: 'largo' | 'short'; estado: 'cola' | 'subiendo' | 'procesando' | 'lista' | 'error'; mensaje: string | null; avisos: string[];
  titulo: string; progreso: number; video: string | null; miniatura: boolean; subtitulos: { hechos: number; total: number }; incompleta: boolean;
}
interface Listo { proyecto: string; titulo: string; formato: 'largo' | 'short'; canales: string[] }
const FORMATO = { largo: 'Vídeo largo', short: 'Short' };
export const NombreCanal = ({ c }: { c: Canal }) => <><i className="canal-color" style={{ background: COLORES[c.color % COLORES.length] }} />{c.nombre}</>;

function Estado({ s }: { s: Subida }) {
  if (s.estado === 'error') return <p className="error" role="alert">{s.mensaje}</p>;
  return (
    <>
      {s.estado === 'cola' && <p className="suave">En cola</p>}
      {s.estado === 'subiendo' && <><p>Subiendo: {s.progreso} %</p><progress max={100} value={s.progreso} aria-label="Progreso de la subida" /></>}
      {s.estado === 'procesando' && <p>Ya está en YouTube, en privado. {s.mensaje ? '' : 'Falta que YouTube lo procese para poner la miniatura y los subtítulos.'}</p>}
      {s.estado === 'lista' && <p className="pc-on">✔ En YouTube, en privado{s.subtitulos.total > 0 && ` · subtítulos: ${s.subtitulos.hechos} de ${s.subtitulos.total}`}</p>}
      {s.mensaje && <p className="aviso">{s.mensaje}</p>}
      {s.avisos.map((a) => <p key={a} className="aviso">{a}</p>)}
    </>
  );
}

export function PorPublicar() {
  const [d, setD] = useState<{ publicaciones: Subida[]; listos: Listo[]; canales: Canal[] } | null>(null);
  const [error, setError] = useState('');
  const pedir = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([api<{ publicaciones: Subida[]; listos: Listo[] }>('/api/publisher/publicaciones'), api<{ canales: Canal[] }>('/api/publisher/canales')]);
      setD({ ...p, canales: c.canales }); setError('');
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void pedir(); const t = setInterval(() => void pedir(), 2500); return () => clearInterval(t); }, [pedir]);
  const hacer = async (f: () => Promise<unknown>) => { try { await f(); await pedir(); } catch (e) { alert((e as Error).message); sonar('error'); } };
  const quitar = (s: Subida) => {
    if (confirm(s.video ? '¿Quitar de la lista? El vídeo sigue en YouTube: si quieres borrarlo, hazlo en YouTube Studio.' : '¿Cancelar esta subida? El vídeo sigue en este equipo.')) void hacer(() => api(`/api/publisher/publicaciones/${s.id}`, { method: 'DELETE' }));
  };
  if (!d) return error ? <p className="error" role="alert">{error}</p> : <p className="suave">Cargando…</p>;
  const canal = (id: string) => d.canales.find((c) => c.id === id);
  const listos = d.listos.filter((l) => !d.canales.length || d.canales.some((c) => !l.canales.includes(c.id)));
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      {!d.canales.length && <div className="panel"><p>Para publicar, primero <a href="#/publisher/canales">conecta un canal de YouTube</a>.</p></div>}
      {d.publicaciones.length > 0 && (
        <div className="panel">
          <h2>Subidas</h2>
          <ul className="subidas">
            {d.publicaciones.map((s) => (
              <li key={s.id}>
                {s.miniatura ? <img className="foto" src={`/api/publisher/publicaciones/${s.id}/miniatura`} alt="" /> : <span className="foto" />}
                <div>
                  <p><b>{s.titulo}</b></p>
                  <p className="suave">{canal(s.canal) && <NombreCanal c={canal(s.canal)!} />} · {FORMATO[s.formato]}</p>
                  <Estado s={s} />
                </div>
                <div className="acciones">
                  {(s.estado === 'error' || s.incompleta) && <button onClick={() => void hacer(() => postJson(`/api/publisher/publicaciones/${s.id}/reintentar`, {}))}>Reintentar</button>}
                  {s.video && <a href={`https://studio.youtube.com/video/${encodeURIComponent(s.video)}/edit`} target="_blank" rel="noreferrer">Ver en YouTube Studio</a>}
                  <button className="borrar" onClick={() => quitar(s)}>{s.video ? 'Quitar de la lista' : 'Cancelar'}</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="panel">
        <h2>Vídeos terminados</h2>
        {!listos.length && <p className="suave">{d.listos.length ? 'Ya están todos en tus canales.' : 'Cuando termines un vídeo en Umbra, aparecerá aquí.'}</p>}
        <ul className="personas canales">
          {listos.map((l) => (
            <li key={l.proyecto + l.formato}>
              <div><a href={`#/p/${encodeURIComponent(l.proyecto)}`}>{l.titulo}</a><span className="suave">{FORMATO[l.formato]}</span></div>
              <div>{l.canales.length > 0 && <span className="suave">Ya en {l.canales.map((c) => canal(c)?.nombre).filter(Boolean).join(', ')}</span>}</div>
              <div className="acciones">{d.canales.length > 0 && <a className="boton" href={`#/publisher/publicar/${encodeURIComponent(l.proyecto)}/${l.formato}`}>Publicar</a>}</div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
