// Página de un canal: qué temas y títulos le funcionan, cómo está ese nicho en cada idioma y qué vídeos hacer.
import { useCallback, useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { corto, enlace, hace, Marcha, NIVELES, SelectorIA, useEleccion, useSeguir, veces, type Estado, type Nivel, type Video } from '../componentes/ComunTendencias';
import { copia, EN_PC } from '../lugar';
import { sonar } from '../sonido';
import { Fallo } from '../componentes/Fallo';

interface Grupo { nombre: string; explica: string; videos: number; mediana: number; mejor: Video }
interface Rival { id: string; nombre: string; suscriptores: number | null; videos: number; masVideos: boolean; ritmo: number; mediana: number; mejor: { id: string; titulo: string; vistas: number } }
interface Mercado { idioma: string; busqueda: string; mirados: number; propios: number; nivel: Nivel; rivales: Rival[] }
export interface Idea { titulo: string; tema: string; formula: string; enfoque: string; gancho: string; puntos: string[]; porque: string; base: Video; competencia: { id: string; titulo: string; canal: string; vistas: number }[] | null }
export interface Estudio {
  id: string; nombre: string; idiomaCanal: string; idioma: string; idiomas: string[]; estado: Estado; paso: string | null; avance: number; avisos: string[]; creado: string;
  nicho: string; leidos: number; mediana: number; temas: Grupo[]; formulas: Grupo[]; mercado: Mercado[]; ideas: Idea[];
}
interface Ficha { canal: { nombre: string; idioma: string; suscriptores: number | null } | null; estudio: Estudio | null }
const MAX = 5;

function TablaGrupos({ titulo, grupos }: { titulo: string; grupos: Grupo[] }) {
  return (
    <section className="panel">
      <h2>{titulo}</h2>
      <ul className="grupos">
        {grupos.map((g) => (
          <li key={g.nombre}>
            <div><b>{g.nombre}</b><p className="suave">{g.explica}</p>
              <p className="suave">Mejor: <a href={enlace(g.mejor.id)} target="_blank" rel="noreferrer">{g.mejor.titulo}</a> ({veces(g.mejor.outlier)})</p></div>
            <div className="marcas"><span className={g.videos < 2 ? '' : g.mediana >= 1.3 ? 'si' : g.mediana < 0.8 ? 'no' : ''}>{veces(g.mediana)}</span>
              <small>{g.videos} {g.videos === 1 ? 'vídeo: puede ser suerte' : 'vídeos'}{g.videos > 1 && g.mediana < 0.8 && ' · no le funciona'}</small></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EstudioCanal({ id }: { id: string }) {
  const [d, setD] = useState<Ficha | null>(() => copia(`/api/tendencias/estudios/${id}`));
  const [idiomas, setIdiomas] = useState<{ codigo: string; nombre: string }[]>(() => copia<{ idiomas: { codigo: string; nombre: string }[] }>('/api/tendencias')?.idiomas ?? []);
  const [mio, setMio] = useState('es');
  const [comparar, setComparar] = useState<string[]>(['en', 'pt']);
  const [eleccion, elegir] = useEleccion();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState('');
  const pedir = useCallback(() => api<Ficha>(`/api/tendencias/estudios/${id}`).then((x) => { setD(x); return x; }), [id]);
  const fallo = (e: unknown) => { setError(e instanceof Error ? e.message : String(e)); sonar('error'); };
  useEffect(() => {
    void api<{ idiomas: typeof idiomas }>('/api/tendencias').then((x) => setIdiomas(x.idiomas), () => {});
    pedir().then((x) => { if (x.estudio) { setMio(x.estudio.idioma); setComparar(x.estudio.idiomas.filter((i) => i !== x.estudio!.idioma)); } }).catch(fallo);
  }, [id]);
  const e = d?.estudio, enCurso = e?.estado === 'en_curso';
  useSeguir(enCurso, pedir, id);
  const nombre = (c: string) => idiomas.find((i) => i.codigo === c)?.nombre ?? c;
  const otros = comparar.filter((c) => c !== mio);
  const estudiar = async () => {
    setError('');
    try { await postJson(`/api/tendencias/estudios/${id}`, { idioma: mio, idiomas: otros, ia: eleccion.ia }); setAbierto(false); await pedir(); } catch (x) { fallo(x); }
  };
  const borrar = async () => {
    if (!confirm('¿Borrar este estudio?')) return;
    try { await api(`/api/tendencias/estudios/${id}`, { method: 'DELETE' }); location.hash = '#/tendencias/estudios'; } catch (x) { fallo(x); }
  };
  const formulario = d && !enCurso && (!e || abierto || e.estado !== 'lista');

  return (
    <>
      <p><a href="#/tendencias">← Tendencias</a></p>
      <h1>{e?.nombre ?? d?.canal?.nombre ?? 'Estudio del canal'}</h1>
      <p className="suave"><a href={`https://www.youtube.com/channel/${id}/videos`} target="_blank" rel="noreferrer">Ver en YouTube</a>
        {d?.canal && ` · ${nombre(d.canal.idioma)}`}{d?.canal?.suscriptores != null && ` · ${corto.format(d.canal.suscriptores)} suscriptores`}
        {!!e?.leidos && ` · ${e.leidos} vídeos leídos · lo normal: ${corto.format(e.mediana)} vistas`}</p>
      {error && <Fallo texto={error} />}

      {!d && !error && <p className="suave">{EN_PC ? 'Cargando…' : 'Preguntando a tu ordenador…'}</p>}
      {formulario && (
        <form className="panel" onSubmit={(x) => { x.preventDefault(); void estudiar(); }}>
          <h2>{e ? 'Estudiarlo otra vez' : 'Estudiar este canal'}</h2>
          <p className="suave">Umbra lee sus últimos 60 vídeos largos, separa qué temas y qué títulos le funcionan, mira la competencia del mismo nicho en cada idioma y te propone 5 vídeos para un canal tuyo.</p>
          <label htmlFor="mio">Idioma de tu canal</label>
          <select id="mio" value={mio} onChange={(x) => setMio(x.target.value)}>{idiomas.map((i) => <option key={i.codigo} value={i.codigo}>{i.nombre}</option>)}</select>
          <label id="comparar">Comparar la competencia con otros idiomas (hasta {MAX - 1})</label>
          <div className="fichas-idioma" role="group" aria-labelledby="comparar">
            {idiomas.filter((i) => i.codigo !== mio).map((i) => {
              const puesto = otros.includes(i.codigo);
              return <button type="button" key={i.codigo} aria-pressed={puesto} disabled={!puesto && otros.length >= MAX - 1} onClick={() => setComparar(puesto ? otros.filter((x) => x !== i.codigo) : [...otros, i.codigo])}>{i.nombre}</button>;
            })}
          </div>
          <SelectorIA texto="IA que hace el estudio" valor={eleccion.ia} onChange={(ia) => elegir({ ia })} />
          <div className="acciones">
            <button>Estudiar canal</button>
            {e && <button type="button" className="secundario" onClick={() => setAbierto(false)} hidden={e.estado !== 'lista'}>Cancelar</button>}
            <span className="suave">Tarda unos minutos y usa tu IA. No gasta NexLev ni vidIQ.</span>
          </div>
        </form>
      )}
      {e && <Marcha t={e} cancelada="Estudio cancelado. Se conserva lo que ya estaba hecho." repetir={() => void estudiar()} />}

      {e && e.temas.length > 0 && <>
        <section className="panel"><h2>De qué va</h2><p>{e.nicho}</p></section>
        {e.ideas.length > 0 && <section>
          <h2>Ideas para tu canal en {nombre(e.idioma).toLowerCase()}</h2>
          <div className="canales-yt">
            {e.ideas.map((x, i) => (
              <article className="panel canal-yt" key={i}>
                <h3>{x.titulo}</h3>
                <div className="marcas">{x.tema && <span>{x.tema}</span>}
                  {x.competencia && <span className={x.competencia.length ? x.competencia.length > 2 ? 'no' : 'duda' : 'si'}>{x.competencia.length ? `Ya hecho por ${x.competencia.length}` : 'Nadie en los primeros resultados'}</span>}</div>
                <p>{x.enfoque}</p>
                <p><b>Por qué:</b> {x.porque}</p>
                <p className="suave">Se apoya en «<a href={enlace(x.base.id)} target="_blank" rel="noreferrer">{x.base.titulo}</a>» ({veces(x.base.outlier)}, {corto.format(x.base.vistas)} vistas)</p>
                {!!x.competencia?.length && <ul className="lista-corta">{x.competencia.map((k) => <li key={k.id}><a href={enlace(k.id)} target="_blank" rel="noreferrer">{k.titulo}</a> <span className="suave">{k.canal} · {corto.format(k.vistas)} vistas</span></li>)}</ul>}
                <a className="boton" href={`#/tendencias/video/${x.base.id}/${e.id}/${i + 1}`}>Preparar este vídeo</a>
              </article>
            ))}
          </div>
        </section>}
        {e.mercado.length > 0 && <section>
          <h2>Competencia por idioma</h2>
          <div className="canales-yt">
            {e.mercado.map((m) => (
              <article className="panel canal-yt" key={m.idioma}>
                <header><h3>{nombre(m.idioma)}</h3><div className="marcas"><span className={NIVELES[m.nivel][0]}>{NIVELES[m.nivel][1]}</span></div></header>
                <p>{NIVELES[m.nivel][2]}</p>
                <p className="suave">{m.propios} de {m.mirados} canales mirados publican en este idioma. Búsqueda: «{m.busqueda}»</p>
                <ul className="lista-corta">{m.rivales.map((r) => (
                  <li key={r.id}><a href={`https://www.youtube.com/channel/${r.id}/videos`} target="_blank" rel="noreferrer">{r.nombre}</a>
                    <span className="suave">{[r.suscriptores !== null && `${corto.format(r.suscriptores)} suscriptores`, `${r.masVideos ? `más de ${r.videos - 1}` : r.videos} vídeos`, `${r.ritmo} en el último mes`, `lo normal: ${corto.format(r.mediana)} vistas`].filter(Boolean).join(' · ')}</span></li>
                ))}</ul>
              </article>
            ))}
          </div>
        </section>}
        <TablaGrupos titulo="Qué temas le funcionan" grupos={e.temas} />
        <TablaGrupos titulo="Cómo titula" grupos={e.formulas} />
        <p className="suave">«2x» es el doble de lo normal en ese canal (la mitad de los vídeos del grupo rinde más y la otra mitad, menos). Estudio del {new Date(e.creado).toLocaleDateString('es')}.</p>
        {!enCurso && <div className="acciones">
          {!formulario && <button className="secundario" onClick={() => setAbierto(true)}>Estudiar otra vez</button>}
          <button className="borrar" onClick={() => void borrar()}>Borrar estudio</button>
        </div>}
      </>}
    </>
  );
}
