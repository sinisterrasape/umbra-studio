// Añadir los audios doblados a un vídeo que ya está en YouTube. Su API no lo permite: Umbra deja todo abierto y preparado.
import { useState } from 'react';
import { api, postJson } from '../api';
import { EN_PC } from '../lugar';
import { usarSubidas } from '../componentes/Subidas';
import { sonar } from '../sonido';
import { Fallo } from '../componentes/Fallo';

export function Audios({ id }: { id: string }) {
  const { d, error, pedir } = usarSubidas();
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const s = d?.publicaciones.find((x) => x.id === id);
  const hacer = async (f: () => Promise<unknown>) => { setOcupado(true); setAviso(''); try { await f(); await pedir(); } catch (e) { setAviso((e as Error).message); sonar('error'); } setOcupado(false); };
  const faltan = s?.audios.filter((a) => !a.hecho).length ?? 0;
  return (
    <>
      <p><a href="#/publisher">← Publisher</a></p>
      <h1>Audios en otros idiomas</h1>
      {!s?.video ? <p className={error ? 'error' : 'suave'}>{error || (d ? 'Ese vídeo aún no está en YouTube o ya no está en la lista.' : 'Cargando…')}</p> : (
        <>
          <p><b>{s.titulo}</b></p>
          <p>{faltan ? `${faltan === 1 ? 'Falta 1 audio' : `Faltan ${faltan} audios`}. YouTube solo deja añadirlos a mano, así que Umbra te lo deja todo abierto y preparado.` : '✔ Todos los audios están añadidos.'}</p>
          {!EN_PC && faltan > 0 && <p className="aviso">Hazlo en tu ordenador: allí están los audios. Aquí puedes ver cuáles faltan y marcarlos.</p>}
          {EN_PC && <div className="acciones">
            <a className="boton" href={`https://studio.youtube.com/video/${encodeURIComponent(s.video)}/translations`} target="_blank" rel="noreferrer">Abrir este vídeo en YouTube</a>
            <button className="secundario" disabled={ocupado} onClick={() => void hacer(() => postJson(`/api/publisher/publicaciones/${id}/audios/carpeta`, {}))}>{ocupado ? 'Preparando…' : 'Abrir la carpeta de audios'}</button>
          </div>}
          {aviso && <Fallo texto={aviso} />}
          <div className="tabla-scroll">
            <table className="tabla">
              <thead><tr><th>Idioma</th><th>Archivo</th><th></th></tr></thead>
              <tbody>
                {s.audios.map((a) => (
                  <tr key={a.codigo}>
                    <td>{a.nombre}</td><td>{a.archivo}</td>
                    <td>{a.hecho && <span className="pc-on">✔ Añadido </span>}<button className="secundario" disabled={ocupado} onClick={() => void hacer(() => api(`/api/publisher/publicaciones/${id}/audios/${a.codigo}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hecho: !a.hecho }) }))}>{a.hecho ? 'Deshacer' : 'Ya lo añadí'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="suave">En YouTube: Idiomas → el idioma → Doblaje → Añadir → elige el archivo → Publicar.</p>
          <p className="suave">Si no ves «Doblaje», tu canal necesita las funciones avanzadas: YouTube Studio → Configuración → Canal. Si YouTube ya dobló solo ese idioma, quita antes ese doblaje.</p>
        </>
      )}
    </>
  );
}
