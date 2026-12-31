// Publisher → Por publicar: las subidas en marcha y hechas, y los vídeos terminados que aún no están en ningún canal.
import { useState } from 'react';
import { sonar } from '../sonido';
import { EN_PC } from '../lugar';
import { cambiable, DialogoSubida, Estado, FORMATO, MiniaturaListo, NombreCanal, PcApagado, quitarSubida, reintentarSubida, usarSubidas } from './Subidas';
import { Fallo } from './Fallo';

export function PorPublicar() {
  const { d, error, pedir } = usarSubidas();
  const [abierta, setAbierta] = useState('');
  const [mal, setMal] = useState('');
  const hacer = async (f: () => Promise<unknown>) => { setMal(''); try { await f(); await pedir(); } catch (e) { setMal((e as Error).message); sonar('error'); } };
  if (!d) return error ? <Fallo texto={error} /> : <p className="suave">Cargando…</p>;
  const canal = (id: string) => d.canales.find((c) => c.id === id);
  const listos = d.listos.filter((l) => !d.canales.length || d.canales.some((c) => !l.canales.includes(c.id))).sort((a, b) => Math.min(a.canales.length, 1) - Math.min(b.canales.length, 1));
  const elegida = d.publicaciones.find((s) => s.id === abierta);
  // En el celular, lo que se puede publicar va primero.
  const antes = !EN_PC && listos.some((l) => !l.canales.length);
  const terminados = (
    <div className="panel">
      <h2>Vídeos terminados</h2>
      {!listos.length && <p className="suave">{d.listos.length ? 'Ya están todos en tus canales.' : 'Cuando termines un vídeo en Umbra, aparecerá aquí.'}</p>}
      <ul className={`personas canales ${EN_PC ? '' : 'con-foto'}`}>
        {listos.map((l) => (
          <li key={l.proyecto + l.formato}>
            <MiniaturaListo l={l} />
            <div><a href={`#/p/${encodeURIComponent(l.proyecto)}`}>{l.titulo}</a><span className="suave">{FORMATO[l.formato]}</span></div>
            <div>{l.canales.length > 0 && <span className="suave">Ya en {[...new Set(l.canales)].map((c) => canal(c)?.nombre).filter(Boolean).join(', ')}</span>}</div>
            <div className="acciones">{d.canales.length > 0 && <a className="boton" href={`#/publisher/publicar/${encodeURIComponent(l.proyecto)}/${l.formato}`}>Publicar</a>}</div>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <>
      {error && <Fallo texto={error} />}
      {mal && <Fallo texto={mal} />}
      <PcApagado d={d} />
      {!d.canales.length && <div className="panel"><p>Para publicar, primero <a href="#/publisher/canales">conecta un canal de YouTube</a>.</p></div>}
      {antes && terminados}
      {d.publicaciones.length > 0 && (
        <div className="panel">
          <h2>Subidas</h2>
          <ul className="subidas">
            {d.publicaciones.map((s) => {
              const faltan = s.audios.filter((a) => !a.hecho).length;
              return (
                <li key={s.id}>
                  {s.miniatura ? <img className="foto" src={`/api/publisher/publicaciones/${s.id}/miniatura`} alt="" /> : <span className="foto" />}
                  <div>
                    <p><b>{s.titulo}</b></p>
                    <p className="suave">{canal(s.canal) && <NombreCanal c={canal(s.canal)!} />} · {FORMATO[s.formato]}{s.doblado && ` · ${s.idioma}`}</p>
                    <Estado s={s} />
                    {s.video && s.audios.length > 0 && s.privacidad !== 'borrado' && <p><a href={`#/publisher/audios/${s.id}`}>{faltan ? `Añadir los audios: ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`}` : '✔ Audios añadidos'}</a></p>}
                  </div>
                  <div className="acciones">
                    {(s.estado === 'error' || s.incompleta) && <button onClick={() => void hacer(() => reintentarSubida(s))}>Reintentar</button>}
                    {cambiable(s) && <button className="secundario" onClick={() => setAbierta(s.id)}>Cambiar fecha</button>}
                    {s.video && s.privacidad !== 'borrado' && <a href={`https://studio.youtube.com/video/${encodeURIComponent(s.video)}/edit`} target="_blank" rel="noreferrer">Ver en YouTube Studio</a>}
                    <button className="borrar" onClick={() => void hacer(() => quitarSubida(s))}>{s.video ? 'Quitar de la lista' : 'Cancelar'}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {!antes && terminados}
      {elegida && <DialogoSubida s={elegida} canales={d.canales} publicaciones={d.publicaciones} onCerrar={() => { setAbierta(''); void pedir(); }} />}
    </>
  );
}
