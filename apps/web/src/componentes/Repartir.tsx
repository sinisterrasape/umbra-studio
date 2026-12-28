// Programar varios vídeos de una vez en un canal, en los huecos de su horario o uno cada tantos días, con los textos y la miniatura que trae cada uno.
import { useState } from 'react';
import { api, postJson } from '../api';
import { bonita, dia, juntar, propuesta, hora, recordarHora, sumarDias } from '../fechas';
import { repartirEnHuecos } from '../huecos';
import { SiNo, type Material } from '../paginas/Publicar';
import type { Canal } from '../paginas/Publisher';
import { sonar } from '../sonido';
import { CampoFecha } from './Cuando';
import { Dialogo } from './Dialogo';
import { NombreCanal, type Listo, type Subida } from './Subidas';

const CADA: [number, string][] = [[1, 'Cada día'], [2, 'Cada 2 días'], [3, 'Cada 3 días'], [7, 'Cada semana']];
export const primeraMiniatura = (m: string[]) => (m.includes('propia') ? 'propia' : m.includes('estilo') ? 'estilo' : m[0] ?? '');

export function Repartir({ videos: v, canales, canal: inicial, publicaciones, onCerrar }: { videos: Listo[]; canales: Canal[]; publicaciones: Subida[]; canal: string; onCerrar: (hechos: string[]) => void }) {
  const ok = canales.filter((c) => c.estado === 'conectado');
  const [videos] = useState(v), [puestos] = useState(publicaciones); // las listas de fuera cambian al irse programando
  const [canal, setCanal] = useState(inicial || (ok.length === 1 ? ok[0].id : ''));
  const [desde, setDesde] = useState<number | null>(() => propuesta(dia(sumarDias(new Date(), 1))));
  const [cada, setCada] = useState(1);
  const [aMano, setAMano] = useState(false);
  const [ninos, setNinos] = useState<boolean | null>(null);
  const [sintetico, setSintetico] = useState<boolean | null>(null);
  const [derechos, setDerechos] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [res, setRes] = useState<Record<number, string>>({}); // '' = programado
  const mio = ok.find((c) => c.id === canal), conHorario = !!mio?.horario?.length, enHuecos = conHorario && !aMano, huecos = enHuecos ? repartirEnHuecos(mio, videos, puestos) : [];
  const fecha = (i: number) => (enHuecos ? huecos[i] ?? 0 : desde ? juntar(dia(sumarDias(desde, i * cada)), hora(desde)) : 0); // por días del calendario: la hora no se mueve con el cambio de horario
  const faltaFecha = !canal ? 'Elige un canal.' : enHuecos ? (huecos.includes(null) ? 'El horario no tiene huecos para todos: cámbialo o usa «Cada tantos días».' : '') : !desde ? 'Elige el primer día.' : desde < Date.now() + 10 * 60_000 ? 'Esa hora ya pasó o es demasiado pronto.' : '', falta = faltaFecha || (ninos === null || sintetico === null ? 'Responde a las dos preguntas.' : !derechos ? 'Confirma que tienes los derechos.' : '');
  const hechos = videos.filter((_, i) => res[i] === ''), acabado = hechos.length === videos.length;
  const cerrar = () => onCerrar(hechos.map((l) => `${l.proyecto}/${l.formato}`));
  const programar = async () => {
    setOcupado(true);
    const r = { ...res };
    for (const [i, l] of videos.entries()) {
      if (r[i] === '') continue;
      try {
        const m = await api<Material>(`/api/publisher/material/${encodeURIComponent(l.proyecto)}/${l.formato}`), t = m.idiomas[0].textos!;
        await postJson('/api/publisher/publicaciones', { proyecto: l.proyecto, formato: l.formato, canal, ...t, miniatura: primeraMiniatura(m.miniaturas) || null, ninos, sintetico, derechos, modo: 'fecha', cuando: fecha(i) });
        r[i] = '';
      } catch (e) { r[i] = (e as Error).message; }
      setRes({ ...r });
    }
    if (!enHuecos) recordarHora(desde!);
    setOcupado(false); sonar(Object.values(r).some(Boolean) ? 'error' : 'ok');
  };
  return (
    <Dialogo titulo={`Repartir ${videos.length} ${videos.length === 1 ? 'vídeo' : 'vídeos'}`} ocupado={ocupado} onCerrar={cerrar} ancho>
      <label>Canal</label>
      <div className="ops">{ok.map((c) => <button key={c.id} type="button" className="op" aria-pressed={canal === c.id} onClick={() => setCanal(c.id)}><NombreCanal c={c} /></button>)}</div>
      {conHorario && <><label>Cuándo</label><div className="ops"><button type="button" className="op" aria-pressed={enHuecos} disabled={ocupado || hechos.length > 0} onClick={() => setAMano(false)}>En los huecos del horario</button><button type="button" className="op" aria-pressed={!enHuecos} disabled={ocupado || hechos.length > 0} onClick={() => setAMano(true)}>Cada tantos días</button></div></>}
      {!enHuecos && <><label>Primer vídeo</label>
      <CampoFecha nombre="Día y hora del primer vídeo" valor={desde} onValor={setDesde} />
      <label>Los siguientes</label>
      <div className="ops">{CADA.map(([n, t]) => <button key={n} type="button" className="op" aria-pressed={cada === n} onClick={() => setCada(n)}>{t}</button>)}</div></>}
      <div className="tabla-scroll">
        <table className="tabla"><tbody>
          {videos.map((l, i) => <tr key={l.proyecto + l.formato}><td>{l.titulo}</td><td>{fecha(i) ? bonita(fecha(i)) : enHuecos ? 'Sin hueco' : '—'}</td><td>{res[i] === '' ? <span className="pc-on">✔ Programado</span> : res[i] && <span className="error">{res[i]}</span>}</td></tr>)}
        </tbody></table>
      </div>
      {!acabado && (
        <>
          <p className="suave">Cada uno usa el título, la descripción y la miniatura que trae. Para cambiarlos, publícalo aparte. Los audios doblados se añaden después, en «Por publicar».</p>
          <SiNo texto="¿Son contenido para niños?" ayuda="Vale para todos. Si alguno es distinto, publícalo aparte." valor={ninos} onValor={setNinos} />
          <SiNo texto="¿Parecen reales sin serlo (hechos o cambiados con IA)?" ayuda="Por ejemplo, una persona o un hecho realista que no existió." valor={sintetico} onValor={setSintetico} />
          <label className="permiso"><input type="checkbox" checked={derechos} onChange={(e) => setDerechos(e.target.checked)} />Tengo los derechos para publicar estos vídeos en este canal</label>
        </>
      )}
      <div className="acciones">
        {!acabado && <button disabled={!!falta || ocupado} onClick={() => void programar()}>{ocupado ? 'Programando…' : 'Programar'}</button>}
        <button className="secundario" disabled={ocupado} onClick={cerrar}>Cerrar</button>
        {!acabado && falta && <span className="suave">{falta}</span>}
      </div>
    </Dialogo>
  );
}
