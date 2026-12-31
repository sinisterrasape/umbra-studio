// Tendencias: buscar canales de YouTube que destacan en varios idiomas, guardarlos y partir de uno de sus vídeos.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, postJson } from '../api';
import { corto, enlace, hace, Marcha, NIVELES, SelectorIA, useEleccion, veces, type Estado, type Nivel, type Video } from '../componentes/ComunTendencias';
import type { Fuente } from '../componentes/FuentesTendencias';
import { copia, EN_PC, RITMO } from '../lugar';
import { sonar } from '../sonido';
import { Fallo } from '../componentes/Fallo';

interface Canal {
  id: string; nombre: string; usuario: string | null; idioma: string; suscriptores: number | null; leidos: number; mediana: number; outlier: number; exitos: number;
  videos: Video[]; hallado: { id: string; titulo: string; vistas: number }; faceless?: 'probable' | 'dudoso' | 'no'; motivo?: string; guardado?: string; fuentes?: string[]; ritmo?: number;
}
interface Resumen { id: string; tema: string; idiomas: string[]; estado: Estado; paso: string | null; avance: number; creado: string; cuantos: number }
interface Busqueda extends Omit<Resumen, 'cuantos'> { avisos: string[]; canales: Canal[]; mercado: Record<string, { mirados: number; propios: number; nivel: Nivel }> }
interface Datos { idiomas: { codigo: string; nombre: string }[]; busquedas: Resumen[]; guardados: Canal[]; fuentes: Fuente[]; analisis: Record<string, Analisis>; costeAnalisis: number;
  estudios: { id: string; nombre: string; nicho: string; idioma: string; estado: Estado; creado: string; ideas: number }[]; desmontados: { id: string; titulo: string; canal: string | null; estado: Estado; creado: string }[] }
interface Rango { bajo: number; medio: number; alto: number }
interface Analisis { pais: string | null; vistasMes: number | null; suscriptoresMes: number | null; videosMes: number | null; mes: Rango | null; video: (Rango & { id: string }) | null; creado: string }
interface Cuotas { nexlev: { plan: string; limite: number; quedan: number; vuelve: string } | null; vidiq: { quedan: number | null; tope: number | null; vuelve: string | null } | null }

const FACELESS = { probable: ['si', 'Faceless: probable'], dudoso: ['duda', 'Faceless: dudoso'], no: ['no', 'Sale el creador'] } as const;
const MAX_IDIOMAS = 6;
const MODOS = [['auto', 'Automático', 'Tu IA y NexLev. Si no quedan consultas, tu IA hace una segunda ronda.'], ['ia', 'Solo mi IA', 'Dos rondas con tu IA. No gasta consultas de nadie.'], ['gusto', 'A mi gusto', 'Tú marcas qué se usa.']] as const;
const dinero = (n: number) => `${corto.format(n < 10 ? Math.round(n * 10) / 10 : Math.round(n))} $`;
const entre = (r: Rango) => `entre ${dinero(r.bajo)} y ${dinero(r.alto)}`;
const mas = (n: number) => `${n > 0 ? '+' : ''}${corto.format(n)}`;

function PanelAnalisis({ a }: { a: Analisis }) {
  const cifras = [a.vistasMes !== null && `${corto.format(a.vistasMes)} vistas`, a.suscriptoresMes !== null && `${mas(a.suscriptoresMes)} suscriptores`, a.videosMes !== null && `${a.videosMes} ${a.videosMes === 1 ? 'vídeo' : 'vídeos'}`].filter(Boolean);
  return (
    <div className="analisis">
      <p><b>{a.mes ? `Ganaría ${entre(a.mes)} al mes` : 'Sin estimación de lo que gana al mes'}</b></p>
      {cifras.length > 0 && <p>Últimos 30 días: {cifras.join(' · ')}</p>}
      {a.video && <p>Su mejor vídeo habrá ganado {entre(a.video)}</p>}
      <p className="suave">Estimación con datos de vidIQ del {new Date(a.creado).toLocaleDateString('es')}{a.pais && ` · País: ${a.pais}`}. Solo anuncios, y como si todas sus vistas fueran de vídeos largos: con Shorts gana bastante menos.</p>
    </div>
  );
}

function FichaCanal({ c, idioma, guardado, onGuardar, analisis, onAnalizar, coste, estudiado }: { estudiado: boolean; c: Canal; idioma: string; guardado: boolean; onGuardar: () => void; analisis?: Analisis; onAnalizar: (() => Promise<void>) | null; coste: number }) {
  const [todos, setTodos] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const analizar = async () => {
    if (analisis && !confirm(`¿Analizar otra vez «${c.nombre}»? Gasta ${coste} créditos de vidIQ.`)) return;
    setOcupado(true); await onAnalizar!(); setOcupado(false);
  };
  return (
    <article className="panel canal-yt">
      <header>
        <h3><a href={`https://www.youtube.com/channel/${c.id}/videos`} target="_blank" rel="noreferrer">{c.nombre}</a></h3>
        <button className={guardado ? 'borrar' : 'secundario'} aria-label={`${guardado ? 'Quitar' : 'Guardar'} ${c.nombre}`} onClick={onGuardar}>{guardado ? 'Quitar' : 'Guardar'}</button>
      </header>
      <p className="suave">{idioma}{c.suscriptores !== null && ` · ${corto.format(c.suscriptores)} suscriptores`} · lo normal: {corto.format(c.mediana)} vistas{c.ritmo !== undefined && ` · ${c.ritmo} ${c.ritmo === 1 ? 'vídeo' : 'vídeos'} en el último mes`}</p>
      <div className="marcas">
        <span title="Vistas de su mejor vídeo del último año, comparadas con lo normal del canal">Destaca {veces(c.outlier)}</span>
        <span title="Vídeos del último año que triplican lo normal del canal">{c.exitos} {c.exitos === 1 ? 'éxito' : 'éxitos'}</span>
        {c.faceless && <span className={FACELESS[c.faceless][0]}>{FACELESS[c.faceless][1]}</span>}
        {c.fuentes?.map((f) => <span key={f} title={`También lo señala ${f}`}>{f}</span>)}
        {c.leidos < 10 && <span className="duda">Pocos datos: {c.leidos} {c.leidos === 1 ? 'vídeo' : 'vídeos'}</span>}
      </div>
      {c.motivo && <p className="suave">{c.motivo}</p>}
      <p className="suave">Apareció por «<a href={enlace(c.hallado.id)} target="_blank" rel="noreferrer">{c.hallado.titulo}</a>»{c.hallado.vistas > 0 && ` (${corto.format(c.hallado.vistas)} vistas)`}</p>
      <ul className="videos-yt">
        {c.videos.slice(0, todos ? undefined : 2).map((v) => (
          <li key={v.id}>
            <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" />
            <div>
              <a href={enlace(v.id)} target="_blank" rel="noreferrer">{v.titulo}</a>
              <small>{[veces(v.outlier), `${corto.format(v.vistas)} vistas`, hace(v.dias)].filter(Boolean).join(' · ')}</small>
              <a className="boton secundario" href={`#/tendencias/video/${v.id}`}>Rehacer este vídeo</a>
            </div>
          </li>
        ))}
      </ul>
      {analisis && <PanelAnalisis a={analisis} />}
      <div className="acciones">
        <a className="boton" href={`#/tendencias/canal/${c.id}`}>{estudiado ? 'Ver su estudio' : 'Estudiar canal'}</a>
        {onAnalizar && <button className={analisis ? 'enlace' : 'secundario'} disabled={ocupado} onClick={() => void analizar()}>{ocupado ? 'Analizando…' : analisis ? 'Actualizar el análisis' : `Ver cuánto gana · ${coste} créditos de vidIQ`}</button>}
        {c.videos.length > 2 && <button className="enlace" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver ${c.videos.length - 2} más`}</button>}
      </div>
    </article>
  );
}

export function Tendencias({ pestana }: { pestana?: string }) {
  const enGuardados = pestana === 'guardados', enEstudios = pestana === 'estudios', enBuscar = !enGuardados && !enEstudios;
  const [datos, setDatos] = useState<Datos | null>(() => copia('/api/tendencias'));
  const [actual, setActual] = useState<Busqueda | null>(() => { const b = copia<Datos>('/api/tendencias')?.busquedas[0]; return b ? copia(`/api/tendencias/busquedas/${b.id}`) : null; });
  const [tema, setTema] = useState('');
  const [idiomas, setIdiomas] = useState<string[]>(['es', 'en', 'pt']);
  const [mirar, setMirar] = useState(true);
  const [cuotas, setCuotas] = useState<Cuotas | null>(() => copia('/api/tendencias/cuotas'));
  const [eleccion, elegir] = useEleccion();
  const verCuotas = useCallback(() => void api<Cuotas>('/api/tendencias/cuotas').then(setCuotas, () => {}), []);
  useEffect(verCuotas, []);
  const [filtro, setFiltro] = useState({ idioma: '', faceless: false, tope: 0, orden: '' });
  const [error, setError] = useState('');
  const pedir = useCallback(() => api<Datos>('/api/tendencias').then((d) => { setDatos(d); return d; }), []);
  const abrir = useCallback((id: string) => api<Busqueda>(`/api/tendencias/busquedas/${id}`).then(setActual), []);
  const fallo = (e: unknown) => { setError(e instanceof Error ? e.message : String(e)); sonar('error'); };

  // Al entrar se abre la última búsqueda.
  useEffect(() => { pedir().then((d) => (d.busquedas[0] ? abrir(d.busquedas[0].id) : undefined)).catch((e: Error) => setError(e.message)); }, []);
  const enCurso = actual?.estado === 'en_curso';
  useEffect(() => {
    if (!enCurso) return;
    const t = setInterval(() => void abrir(actual.id).catch(() => {}), RITMO);
    return () => { clearInterval(t); void pedir().catch(() => {}); verCuotas(); };
  }, [enCurso, actual?.id]);

  const nombre = (c: string) => datos?.idiomas.find((i) => i.codigo === c)?.nombre ?? c;
  const buscar = async (que = { tema, idiomas }) => {
    setError('');
    try {
      const { id } = await postJson<{ id: string }>('/api/tendencias/busquedas', { ...que, faceless: mirar, ...eleccion });
      setFiltro({ idioma: '', faceless: false, tope: 0, orden: '' });
      await abrir(id); await pedir();
    } catch (e) { fallo(e); }
  };
  const guardar = async (c: Canal, ya: boolean) => {
    setError('');
    try {
      await api(`/api/tendencias/guardados/${c.id}`, ya ? { method: 'DELETE' } : { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ busqueda: actual?.id }) });
      if (!ya) sonar('ok');
      await pedir();
    } catch (e) { fallo(e); }
  };
  const analizar = async (c: Canal) => {
    setError('');
    try { await postJson(`/api/tendencias/analisis/${c.id}`, {}); await pedir(); sonar('ok'); } catch (e) { fallo(e); }
    verCuotas();
  };
  const borrar = async () => {
    try {
      await api(`/api/tendencias/busquedas/${actual!.id}`, { method: 'DELETE' });
      const d = await pedir();
      if (d.busquedas[0]) await abrir(d.busquedas[0].id); else setActual(null);
    } catch (e) { fallo(e); }
  };

  const base = enEstudios ? [] : enGuardados ? datos?.guardados ?? [] : actual?.canales ?? [];
  const visibles = useMemo(() => {
    const xs = base.filter((c) => (!filtro.idioma || c.idioma === filtro.idioma) && (!filtro.faceless || c.faceless === 'probable') && (!filtro.tope || (c.suscriptores ?? Infinity) <= filtro.tope));
    const por: Record<string, (c: Canal) => number> = { outlier: (c) => c.outlier, vistas: (c) => c.videos[0]?.vistas ?? 0, pequenos: (c) => -(c.suscriptores ?? Infinity) };
    return por[filtro.orden] ? [...xs].sort((a, b) => por[filtro.orden](b) - por[filtro.orden](a)) : xs;
  }, [base, filtro]);
  const conVidiq = !!datos?.fuentes.some((f) => f.id === 'vidiq' && f.estado === 'conectado');
  const nexlev = cuotas?.nexlev, vidiq = cuotas?.vidiq;
  const usaNexlev = eleccion.modo === 'auto' || (eleccion.modo === 'gusto' && eleccion.nexlev);
  const cuando = (f: string) => new Date(f).toLocaleString('es', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  const guardados = new Set(datos?.guardados.map((c) => c.id));

  return (
    <>
      <h1>Tendencias</h1>
      <nav className="pestanas" aria-label="Tendencias">
        <a href="#/tendencias" aria-current={enBuscar ? 'page' : undefined}>Buscar</a>
        <a href="#/tendencias/guardados" aria-current={enGuardados ? 'page' : undefined}>Guardados{datos?.guardados.length ? ` (${datos.guardados.length})` : ''}</a>
        <a href="#/tendencias/estudios" aria-current={enEstudios ? 'page' : undefined}>Estudios{datos?.estudios.length ? ` (${datos.estudios.length})` : ''}</a>
      </nav>
      {error && <Fallo texto={error} />}

      {!datos && !error && <p className="suave">{EN_PC ? 'Cargando…' : 'Preguntando a tu ordenador…'}</p>}
      {enEstudios && datos && <>
        <section className="panel"><h2>Canales estudiados</h2>
          {!datos.estudios.length && <p className="suave">Todavía no hay ninguno. Busca canales y pulsa «Estudiar canal» en el que te interese.</p>}
          <ul className="lista-corta">{datos.estudios.map((e) => <li key={e.id}><a href={`#/tendencias/canal/${e.id}`}>{e.nombre}</a> <span className="suave">{e.estado === 'en_curso' ? 'En marcha' : `${e.ideas} ideas en ${nombre(e.idioma).toLowerCase()} · ${new Date(e.creado).toLocaleDateString('es')}`}</span>{e.nicho && <span className="suave">{e.nicho}</span>}</li>)}</ul></section>
        <section className="panel"><h2>Vídeos analizados</h2>
          {!datos.desmontados.length && <p className="suave">Todavía no hay ninguno. Pulsa «Rehacer este vídeo» en cualquier vídeo.</p>}
          <ul className="lista-corta">{datos.desmontados.map((v) => <li key={v.id}><a href={`#/tendencias/video/${v.id}`}>{v.titulo || 'Vídeo'}</a> <span className="suave">{[v.canal, v.estado === 'en_curso' ? 'En marcha' : new Date(v.creado).toLocaleDateString('es')].filter(Boolean).join(' · ')}</span></li>)}</ul></section>
      </>}

      {enBuscar && datos && (
        <form className="panel" onSubmit={(e) => { e.preventDefault(); void buscar(); }}>
          <label htmlFor="tema">Un tema, o el enlace de un canal que te guste</label>
          <input id="tema" value={tema} maxLength={200} placeholder="historias de volcanes  ·  https://www.youtube.com/@canal" onChange={(e) => setTema(e.target.value)} />
          <label id="idiomas">Idiomas en los que buscar (hasta {MAX_IDIOMAS})</label>
          <div className="fichas-idioma" role="group" aria-labelledby="idiomas">
            {datos?.idiomas.map((i) => {
              const puesto = idiomas.includes(i.codigo);
              return <button type="button" key={i.codigo} aria-pressed={puesto} disabled={!puesto && idiomas.length >= MAX_IDIOMAS} onClick={() => setIdiomas(puesto ? idiomas.filter((x) => x !== i.codigo) : [...idiomas, i.codigo])}>{i.nombre}</button>;
            })}
          </div>
          <label className="permiso"><input type="checkbox" checked={mirar} onChange={(e) => setMirar(e.target.checked)} /><span>Mirar si son faceless. Tu IA ve unos fotogramas de cada canal y gasta un poco de su uso.</span></label>
          <label id="modos">Cómo buscar</label>
          <div className="fichas-idioma" role="group" aria-labelledby="modos">
            {MODOS.map(([id, texto]) => <button type="button" key={id} aria-pressed={eleccion.modo === id} onClick={() => elegir({ modo: id })}>{texto}</button>)}
          </div>
          <p className="suave">{MODOS.find(([id]) => id === eleccion.modo)![2]}</p>
          {eleccion.modo === 'gusto' && <>
            {nexlev && <label className="permiso"><input type="checkbox" checked={eleccion.nexlev} onChange={(e) => elegir({ nexlev: e.target.checked })} /><span>Preguntar a NexLev</span></label>}
            <label className="permiso"><input type="checkbox" checked={eleccion.ronda} onChange={(e) => elegir({ ronda: e.target.checked })} /><span>Segunda ronda de tu IA: mira lo encontrado e inventa otras búsquedas. Encuentra más y tarda más.</span></label>
          </>}
          <SelectorIA texto="IA que hace la búsqueda" valor={eleccion.ia} onChange={(ia) => elegir({ ia })} />
          <div className="cuotas">
            {nexlev && usaNexlev && <p>{nexlev.quedan > 0
              ? <><b>NexLev:</b> te quedan {nexlev.quedan} de {nexlev.limite} consultas hoy. Esta búsqueda gasta 1: quedarán {nexlev.quedan - 1}.</>
              : <><b>NexLev:</b> no quedan consultas hasta el {cuando(nexlev.vuelve)}. {eleccion.modo === 'auto' && 'Tu IA hará una segunda ronda en su lugar.'}</>}</p>}
            {nexlev && usaNexlev && <p className="suave">Umbra cuenta las consultas que hace ella; si usas NexLev en otro sitio, pueden quedar menos.</p>}
            {vidiq && <p><b>vidIQ:</b> {vidiq.quedan === null ? 'créditos sin límite.' : `te quedan ${vidiq.quedan} créditos, para ${Math.floor(vidiq.quedan / (datos?.costeAnalisis ?? 10))} análisis de canal${vidiq.vuelve ? `. Se renuevan el ${new Date(vidiq.vuelve).toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : ''}.`} Buscar no los gasta.</p>}
            {datos?.fuentes.some((f) => f.estado !== 'conectado') && <p className="suave">Conecta {datos.fuentes.filter((f) => f.estado !== 'conectado').map((f) => f.nombre).join(' y ')} en {EN_PC ? <a href="#/ajustes">Ajustes</a> : 'Ajustes, en tu ordenador,'} para {datos.fuentes.some((f) => f.id === 'nexlev' && f.estado !== 'conectado') ? 'encontrar más canales' : 'saber cuánto gana un canal'}.</p>}
          </div>
          <div className="acciones">
            <button disabled={!tema.trim() || !idiomas.length || enCurso}>{enCurso ? 'Buscando…' : 'Buscar canales'}</button>
            <span className="suave">Vídeos de más de 3 minutos del último año. Tarda uno o dos minutos.</span>
          </div>
        </form>
      )}

      {enBuscar && !!datos?.busquedas.length && (
        <div className="mandos">
          <select aria-label="Búsquedas anteriores" style={{ flex: '1 1 260px', width: 'auto', minWidth: 0, maxWidth: '100%' }} value={actual?.id ?? ''} onChange={(e) => void abrir(e.target.value).catch(fallo)}>
            {datos.busquedas.map((b) => <option key={b.id} value={b.id}>{b.tema} · {b.idiomas.map(nombre).join(', ')} · {new Date(b.creado).toLocaleDateString('es')}</option>)}
          </select>
          {actual && !enCurso && <button className="borrar" onClick={() => void borrar()}>Borrar búsqueda</button>}
        </div>
      )}
      {enBuscar && actual && (
        <div aria-live="polite">
          <Marcha t={actual} cancelada="Búsqueda cancelada. Se conserva lo encontrado hasta ese momento." repetir={() => void buscar({ tema: actual.tema, idiomas: actual.idiomas })} />
          {actual.estado === 'lista' && !actual.canales.length && <p className="suave">No se ha encontrado ningún canal. Prueba con un tema más general o con otros idiomas.</p>}
        </div>
      )}
      {enGuardados && datos && !datos.guardados.length && <p className="suave">Todavía no hay canales guardados. Búscalos y pulsa «Guardar» en los que te sirvan de referencia.</p>}

      {enBuscar && !!actual?.canales.length && Object.keys(actual.mercado).length > 0 && <section className="panel">
        <h2>Competencia por idioma</h2>
        <ul className="lista-corta">{Object.entries(actual.mercado).map(([i, m]) => <li key={i}><b>{nombre(i)}</b> <span className="marcas en-linea"><span className={NIVELES[m.nivel][0]}>{NIVELES[m.nivel][1]}</span></span> <span className="suave">{m.propios} {m.propios === 1 ? 'canal propio' : 'canales propios'} de {m.mirados} mirados. {NIVELES[m.nivel][2]}</span></li>)}</ul>
        <p className="suave">Es una primera pista con los canales de esta búsqueda. «Estudiar canal» compara un nicho concreto en cada idioma, con los suscriptores, los vídeos y el ritmo de sus rivales.</p>
      </section>}

      {base.length > 0 && <>
        <div className="filtros-voces">
          <label>Idioma<select value={filtro.idioma} onChange={(e) => setFiltro({ ...filtro, idioma: e.target.value })}><option value="">Todos</option>{[...new Set(base.map((c) => c.idioma))].map((c) => <option key={c} value={c}>{nombre(c)}</option>)}</select></label>
          <label>Tamaño<select value={filtro.tope} onChange={(e) => setFiltro({ ...filtro, tope: Number(e.target.value) })}><option value={0}>Cualquiera</option><option value={10000}>Hasta 10 mil suscriptores</option><option value={100000}>Hasta 100 mil</option><option value={1000000}>Hasta 1 millón</option></select></label>
          <label>Ordenar por<select value={filtro.orden} onChange={(e) => setFiltro({ ...filtro, orden: e.target.value })}><option value="">Más interesantes</option><option value="outlier">Cuánto destacan</option><option value="vistas">Vistas del mejor vídeo</option><option value="pequenos">Canales más pequeños</option></select></label>
        </div>
        <label className="permiso"><input type="checkbox" checked={filtro.faceless} onChange={(e) => setFiltro({ ...filtro, faceless: e.target.checked })} /><span>Solo faceless probables</span></label>
        <p className="suave">{visibles.length} de {base.length} canales. «Destaca» compara cada vídeo con lo normal de su canal: YouTube no publica el CTR de los demás.</p>
        <div className="canales-yt">
          {visibles.map((c) => <FichaCanal key={c.id} c={c} idioma={nombre(c.idioma)} guardado={guardados.has(c.id)} onGuardar={() => void guardar(c, guardados.has(c.id))} analisis={datos?.analisis[c.id]} onAnalizar={conVidiq ? () => analizar(c) : null} coste={datos?.costeAnalisis ?? 10} estudiado={!!datos?.estudios.some((e) => e.id === c.id && e.estado === 'lista')} />)}
        </div>
      </>}
    </>
  );
}
