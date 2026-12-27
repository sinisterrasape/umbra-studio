import { useEffect, useState } from 'react';
import { api } from '../api';
import { DialogoBorrar } from '../componentes/BorrarProyecto';
import { Bloques } from '../componentes/Bloques';
import { PasoSesion, useSesionIA } from '../componentes/MotorIA';
import { AvisoReferencia } from '../componentes/Referencia';
import { TEXTO_ESTADO, type EstiloResumen, type EstadoFase, type Grupo, type Proyecto } from '../tipos';

type ProyectoLista = Proyecto & { fases: { nombre: string; estado: EstadoFase }[] };

function TarjetaEstilo({ e }: { e: EstiloResumen }) {
  return (
    <a className={`tarjeta ${e.errores.length ? 'mala' : ''}`} href={e.errores.length ? undefined : `#/nuevo/${encodeURIComponent(e.id)}`}>
      <img src={`/api/estilos/${encodeURIComponent(e.id)}/miniatura`} alt="" onError={(ev) => ((ev.target as HTMLImageElement).style.visibility = 'hidden')} />
      <div className="cuerpo">
        <h3>{e.nombre}</h3>
        <p className="suave">{e.descripcion}</p>
        <p className="fases-mini">{['Entrada', ...e.fases.map((f) => f.titulo)].join(' → ')}</p>
        {e.errores.length > 0 && <p className="error">{e.errores.join('\n')}</p>}
      </div>
    </a>
  );
}

function TarjetaGrupo({ g, n }: { g: Grupo; n: number }) {
  return (
    <a className="tarjeta" href={`#/grupo/${encodeURIComponent(g.id)}`}>
      <img src={`/api/grupos/${encodeURIComponent(g.id)}/miniatura`} alt="" onError={(ev) => ((ev.target as HTMLImageElement).style.visibility = 'hidden')} />
      <div className="cuerpo">
        <h3>{g.nombre}</h3>
        <p className="suave">{g.descripcion}</p>
        <p className="fases-mini">{n} {n === 1 ? 'estilo' : 'estilos'} →</p>
      </div>
    </a>
  );
}

/** Galería de estilos: arriba los originales de Umbra y debajo las categorías de la biblioteca (solo las que ya tienen estilos).
 * Los de un grupo se abren desde su tarjeta (#/grupo/<id>), que es esta misma página con «grupoId». */
export function Inicio({ grupoId }: { grupoId?: string }) {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [estilos, setEstilos] = useState<EstiloResumen[] | null>(null);
  const [proyectos, setProyectos] = useState<ProyectoLista[]>([]);
  const [error, setError] = useState('');
  const [aBorrar, setABorrar] = useState<ProyectoLista | null>(null);
  const sesion = useSesionIA();
  useEffect(() => {
    api<EstiloResumen[]>('/api/estilos').then(setEstilos, (e) => setError(String(e)));
    api<Grupo[]>('/api/grupos').then(setGrupos, () => {});
    api<ProyectoLista[]>('/api/proyectos').then(setProyectos, () => {});
  }, []);
  const grupo = grupos.find((g) => g.id === grupoId);
  const conocido = (e: EstiloResumen) => grupos.some((g) => g.id === e.grupo);
  const visibles = (estilos ?? []).filter((e) => (grupoId ? e.grupo === grupoId : !conocido(e)));
  const tarjetasGrupo = grupoId ? [] : grupos.map((g) => ({ g, n: (estilos ?? []).filter((e) => e.grupo === g.id).length })).filter((x) => x.n > 0);
  const originales = tarjetasGrupo.filter((x) => !x.g.categoria), categorias = tarjetasGrupo.filter((x) => x.g.categoria);
  const deEsteGrupo = new Set(visibles.map((e) => e.id));
  const misProyectos = grupoId ? proyectos.filter((p) => deEsteGrupo.has(p.estilo)) : proyectos;
  return (
    <>
      <section>
        <PasoSesion sesion={sesion} />
        <AvisoReferencia />
        {grupoId && <p><a href="#/estilos">← Estilos</a></p>}
        <h1>{grupoId ? grupo?.nombre ?? grupoId : 'Elige tu estilo'}</h1>
        {grupo && <p className="suave">{grupo.descripcion}</p>}
        {error && <p className="error">{error}</p>}
        {!estilos ? <p>Cargando…</p> : (
          <>
          {categorias.length > 0 && <h2>Originales de Umbra</h2>}
          <div className="galeria">
            {visibles.map((e) => <TarjetaEstilo key={e.id} e={e} />)}
            {originales.map(({ g, n }) => <TarjetaGrupo key={g.id} g={g} n={n} />)}
            {grupoId && visibles.length === 0 && <p className="suave">Este grupo no tiene estilos.</p>}
            {estilos.length === 0 && <p className="suave">No hay estilos en la carpeta <code>estilos/</code>.</p>}
          </div>
          {categorias.length > 0 && <>
            <h2>Categorías</h2>
            <p className="suave">Elige una categoría y, dentro, el estilo.</p>
            <div className="galeria">{categorias.map(({ g, n }) => <TarjetaGrupo key={g.id} g={g} n={n} />)}</div>
          </>}
          </>
        )}
      </section>
      <section>
        <h2>Proyectos</h2>
        {misProyectos.length === 0 ? <p className="suave">Todavía no hay proyectos. Elige un estilo para empezar.</p> : (
          <table className="tabla proyectos">
            <thead><tr><th>Título</th><th>Estilo</th><th>Fases</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
            <tbody>
              {misProyectos.map((p) => (
                <tr key={p.id} className="fila" onClick={() => (location.hash = `#/p/${p.id}`)}>
                  <td><a href={`#/p/${p.id}`}>{p.titulo}</a></td>
                  <td>{p.estilo}</td>
                  <td title={p.fases.map((f) => `${f.nombre}: ${TEXTO_ESTADO[f.estado]}`).join('\n')}><Bloques estados={p.fases.map((f) => f.estado)} /></td>
                  <td>{TEXTO_ESTADO[p.estado] ?? p.estado}{p.fase_actual && p.estado !== 'terminado' ? ` · ${p.fase_actual}` : ''}</td>
                  <td className="suave">{new Date(p.creado).toLocaleString('es')}</td>
                  <td><button className="borrar" title="Borrar proyecto" aria-label={`Borrar ${p.titulo}`} onClick={(e) => { e.stopPropagation(); setABorrar(p); }}>✖ Borrar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {aBorrar && (
          <DialogoBorrar proyecto={aBorrar} onCerrar={() => setABorrar(null)} onBorrado={(id) => { setProyectos((xs) => xs.filter((x) => x.id !== id)); setABorrar(null); }} />
        )}
      </section>
    </>
  );
}
