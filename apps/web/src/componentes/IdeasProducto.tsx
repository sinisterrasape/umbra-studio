// «Que Umbra proponga»: cinco ideas de libro sobre un tema o un canal, para elegir una.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import type { Ficha, IdeasProducto } from '../tipos';
import { Marcha, SelectorIA, useSeguir } from './ComunTendencias';
import { ElegirCanal, useIA } from './FichaProducto';
import { Fallo } from './Fallo';

export function Ideas({ onElegir }: { onElegir: (x: Pick<Ficha, 'titulo' | 'idea' | 'publico' | 'canal'>) => void }) {
  const [d, setD] = useState<IdeasProducto | null>(null);
  const [tema, setTema] = useState('');
  const [canal, setCanal] = useState<Ficha['canal']>(null);
  const [ia, setIa] = useIA();
  const [error, setError] = useState('');
  const pedir = useCallback(() => api<IdeasProducto | null>('/api/productos/ideas').then(setD), []);
  useEffect(() => { pedir().catch((e: Error) => setError(e.message)); }, [pedir]);
  const enCurso = d?.estado === 'en_curso';
  useSeguir(enCurso, pedir, 'ideas');
  const proponer = async (e: FormEvent) => { e.preventDefault(); setError(''); try { setD(await postJson('/api/productos/ideas', { tema, canal, ia })); } catch (x) { setError((x as Error).message); } };
  return (
    <>
      <form className="panel" onSubmit={proponer}>
        <h2>Cinco ideas para elegir</h2>
        <label>Tema<input value={tema} maxLength={500} disabled={enCurso} onChange={(e) => setTema(e.target.value)} placeholder="Cocina rápida para quien vive solo" /></label>
        <ElegirCanal valor={canal} onCambio={setCanal} texto="Canal (opcional)" />
        <SelectorIA texto="IA que propone" valor={ia} onChange={setIa} />
        {error && <Fallo texto={error} />}
        <div className="acciones"><button disabled={enCurso || (!tema.trim() && !canal)}>{enCurso ? 'Pensando…' : d?.ideas.length ? 'Proponer otras 5' : 'Proponer 5 ideas'}</button></div>
      </form>
      {d && <Marcha t={d} cancelada="Propuesta cancelada." cancelar="/api/productos/cancelar" />}
      {!!d?.ideas.length && !enCurso && <>
        <p className="suave">{[d.tema && `Sobre «${d.tema}»`, d.canal && `del canal «${d.canal}»`, `por ${d.por}`].filter(Boolean).join(', ')}. Son propuestas: la IA no ha comprobado si se venden.</p>
        <div className="ideas">{d.ideas.map((x) => (
          <article className="panel" key={x.titulo}>
            <h3>{x.titulo}</h3>
            <p>{x.idea}</p>
            {x.publico && <p className="suave">Para: {x.publico}</p>}
            {x.porque && <p className="suave">{x.porque}</p>}
            <button type="button" className="secundario" aria-label={`Elegir «${x.titulo}»`} onClick={() => onElegir({ titulo: x.titulo, idea: x.idea, publico: x.publico, canal: canal?.nombre === d.canal ? canal : null })}>Elegir esta</button>
          </article>
        ))}</div>
      </>}
    </>
  );
}
