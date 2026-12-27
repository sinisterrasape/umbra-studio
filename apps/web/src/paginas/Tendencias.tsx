// Tendencias: buscar canales de YouTube que destacan en varios idiomas, guardarlos y partir de uno de sus vídeos.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, postJson } from '../api';
import type { Fuente } from '../componentes/FuentesTendencias';
import { usarReferencia } from '../componentes/Referencia';
import { sonar } from '../sonido';

interface Video { id: string; titulo: string; vistas: number; segundos: number; dias: number | null; outlier: number }
interface Canal {
  id: string; nombre: string; usuario: string | null; idioma: string; suscriptores: number | null; leidos: number; mediana: number; outlier: number; exitos: number;
  videos: Video[]; hallado: { id: string; titulo: string; vistas: number }; faceless?: 'probable' | 'dudoso' | 'no'; motivo?: string; guardado?: string; fuentes?: string[];
}
interface Resumen { id: string; tema: string; idiomas: string[]; estado: 'en_curso' | 'lista' | 'error' | 'cancelada'; paso: string | null; avance: number; creado: string; cuantos: number }
interface Busqueda extends Omit<Resumen, 'cuantos'> { avisos: string[]; canales: Canal[] }
interface Datos { idiomas: { codigo: string; nombre: string }[]; busquedas: Resumen[]; guardados: Canal[]; fuentes: Fuente[] }

const corto = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });
const veces = (n: number) => `${n.toLocaleString('es', { maximumFractionDigits: n < 10 ? 1 : 0 })}x`;
const hace = (d: number | null) => (d === null ? '' : d < 1 ? 'hoy' : d < 30 ? `hace ${d} ${d === 1 ? 'día' : 'días'}` : d < 365 ? `hace ${Math.round(d / 30)} ${Math.round(d / 30) === 1 ? 'mes' : 'meses'}` : 'hace un año');
const enlace = (id: string) => `https://www.youtube.com/watch?v=${id}`;
const FACELESS = { probable: ['si', 'Faceless: probable'], dudoso: ['duda', 'Faceless: dudoso'], no: ['no', 'Sale el creador'] } as const;
const MAX_IDIOMAS = 6;

function FichaCanal({ c, idioma, guardado, onGuardar }: { c: Canal; idioma: string; guardado: boolean; onGuardar: () => void }) {
  const [todos, setTodos] = useState(false);
  return (
    <article className="panel canal-yt">
      <header>
        <h3><a href={`https://www.youtube.com/channel/${c.id}/videos`} target="_blank" rel="noreferrer">{c.nombre}</a></h3>
        <button className={guardado ? 'borrar' : 'secundario'} aria-label={`${guardado ? 'Quitar' : 'Guardar'} ${c.nombre}`} onClick={onGuardar}>{guardado ? 'Quitar' : 'Guardar'}</button>
      </header>
      <p className="suave">{idioma}{c.suscriptores !== null && ` · ${corto.format(c.suscriptores)} suscriptores`} · lo normal: {corto.format(c.mediana)} vistas</p>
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
              <button className="secundario" onClick={() => usarReferencia({ link: enlace(v.id), titulo: v.titulo })}>Crear vídeo con esta referencia</button>
            </div>
          </li>
        ))}
      </ul>
      {c.videos.length > 2 && <button className="enlace" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver ${c.videos.length - 2} más`}</button>}
    </article>
  );
}

export function Tendencias({ pestana }: { pestana?: string }) {
  const enGuardados = pestana === 'guardados';
  const [datos, setDatos] = useState<Datos | null>(null);
  const [actual, setActual] = useState<Busqueda | null>(null);
  const [tema, setTema] = useState('');
  const [idiomas, setIdiomas] = useState<string[]>(['es', 'en', 'pt']);
  const [mirar, setMirar] = useState(true);
  const [sin, setSin] = useState<string[]>([]);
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
    const t = setInterval(() => void abrir(actual.id).catch(() => {}), 1500);
    return () => { clearInterval(t); void pedir().catch(() => {}); };
  }, [enCurso, actual?.id]);

  const nombre = (c: string) => datos?.idiomas.find((i) => i.codigo === c)?.nombre ?? c;
  const buscar = async () => {
    setError('');
    try {
      const { id } = await postJson<{ id: string }>('/api/tendencias/busquedas', { tema, idiomas, faceless: mirar, fuentes: datos?.fuentes.filter((f) => f.estado === 'conectado' && !sin.includes(f.id)).map((f) => f.id) });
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
  const borrar = async () => {
    try {
      await api(`/api/tendencias/busquedas/${actual!.id}`, { method: 'DELETE' });
      const d = await pedir();
      if (d.busquedas[0]) await abrir(d.busquedas[0].id); else setActual(null);
    } catch (e) { fallo(e); }
  };

  const base = enGuardados ? datos?.guardados ?? [] : actual?.canales ?? [];
  const visibles = useMemo(() => {
    const xs = base.filter((c) => (!filtro.idioma || c.idioma === filtro.idioma) && (!filtro.faceless || c.faceless === 'probable') && (!filtro.tope || (c.suscriptores ?? Infinity) <= filtro.tope));
    const por: Record<string, (c: Canal) => number> = { outlier: (c) => c.outlier, vistas: (c) => c.videos[0]?.vistas ?? 0, pequenos: (c) => -(c.suscriptores ?? Infinity) };
    return por[filtro.orden] ? [...xs].sort((a, b) => por[filtro.orden](b) - por[filtro.orden](a)) : xs;
  }, [base, filtro]);
  const guardados = new Set(datos?.guardados.map((c) => c.id));

  return (
    <>
      <h1>Tendencias</h1>
      <nav className="pestanas" aria-label="Tendencias">
        <a href="#/tendencias" aria-current={enGuardados ? undefined : 'page'}>Buscar</a>
        <a href="#/tendencias/guardados" aria-current={enGuardados ? 'page' : undefined}>Guardados{datos?.guardados.length ? ` (${datos.guardados.length})` : ''}</a>
      </nav>
      {error && <p className="error" role="alert">{error}</p>}

      {!enGuardados && (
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
          {datos?.fuentes.filter((f) => f.estado === 'conectado').map((f) => (
            <label key={f.id} className="permiso"><input type="checkbox" checked={!sin.includes(f.id)} onChange={(e) => setSin(e.target.checked ? sin.filter((x) => x !== f.id) : [...sin, f.id])} /><span>Preguntar también a {f.nombre}. Gasta {idiomas.length} {idiomas.length === 1 ? 'consulta' : 'consultas'} de tu cuenta, una por idioma.</span></label>
          ))}
          {datos?.fuentes.some((f) => f.estado !== 'conectado') && <p className="suave">Conecta {datos.fuentes.filter((f) => f.estado !== 'conectado').map((f) => f.nombre).join(' y ')} en <a href="#/ajustes">Ajustes</a> para encontrar más canales.</p>}
          <div className="acciones">
            <button disabled={!tema.trim() || !idiomas.length || enCurso}>{enCurso ? 'Buscando…' : 'Buscar canales'}</button>
            <span className="suave">Vídeos de más de 3 minutos del último año. Tarda uno o dos minutos.</span>
          </div>
        </form>
      )}

      {!enGuardados && !!datos?.busquedas.length && (
        <div className="mandos">
          <select aria-label="Búsquedas anteriores" style={{ flex: '1 1 260px', width: 'auto' }} value={actual?.id ?? ''} onChange={(e) => void abrir(e.target.value).catch(fallo)}>
            {datos.busquedas.map((b) => <option key={b.id} value={b.id}>{b.tema} · {b.idiomas.map(nombre).join(', ')} · {new Date(b.creado).toLocaleDateString('es')}</option>)}
          </select>
          {actual && !enCurso && <button className="borrar" onClick={() => void borrar()}>Borrar búsqueda</button>}
        </div>
      )}
      {!enGuardados && actual && (
        <div aria-live="polite">
          {enCurso && <div className="panel">
            <p><b>{actual.paso}</b></p>
            <progress max={1} value={actual.avance} aria-label="Avance de la búsqueda" />
            <div className="acciones"><button className="secundario" onClick={() => void postJson('/api/tendencias/cancelar', {}).catch(fallo)}>Cancelar</button></div>
          </div>}
          {actual.estado === 'error' && <p className="error">{actual.paso}</p>}
          {actual.estado === 'cancelada' && <p className="aviso">Búsqueda cancelada. Se conserva lo encontrado hasta ese momento.</p>}
          {actual.avisos.map((a) => <p key={a} className="aviso">{a}</p>)}
          {actual.estado === 'lista' && !actual.canales.length && <p className="suave">No se ha encontrado ningún canal. Prueba con un tema más general o con otros idiomas.</p>}
        </div>
      )}
      {enGuardados && datos && !datos.guardados.length && <p className="suave">Todavía no hay canales guardados. Búscalos y pulsa «Guardar» en los que te sirvan de referencia.</p>}

      {base.length > 0 && <>
        <div className="filtros-voces">
          <label>Idioma<select value={filtro.idioma} onChange={(e) => setFiltro({ ...filtro, idioma: e.target.value })}><option value="">Todos</option>{[...new Set(base.map((c) => c.idioma))].map((c) => <option key={c} value={c}>{nombre(c)}</option>)}</select></label>
          <label>Tamaño<select value={filtro.tope} onChange={(e) => setFiltro({ ...filtro, tope: Number(e.target.value) })}><option value={0}>Cualquiera</option><option value={10000}>Hasta 10 mil suscriptores</option><option value={100000}>Hasta 100 mil</option><option value={1000000}>Hasta 1 millón</option></select></label>
          <label>Ordenar por<select value={filtro.orden} onChange={(e) => setFiltro({ ...filtro, orden: e.target.value })}><option value="">Más interesantes</option><option value="outlier">Cuánto destacan</option><option value="vistas">Vistas del mejor vídeo</option><option value="pequenos">Canales más pequeños</option></select></label>
        </div>
        <label className="permiso"><input type="checkbox" checked={filtro.faceless} onChange={(e) => setFiltro({ ...filtro, faceless: e.target.checked })} /><span>Solo faceless probables</span></label>
        <p className="suave">{visibles.length} de {base.length} canales. «Destaca» compara cada vídeo con lo normal de su canal: YouTube no publica el CTR de los demás.</p>
        <div className="canales-yt">
          {visibles.map((c) => <FichaCanal key={c.id} c={c} idioma={nombre(c.idioma)} guardado={guardados.has(c.id)} onGuardar={() => void guardar(c, guardados.has(c.id))} />)}
        </div>
      </>}
    </>
  );
}
