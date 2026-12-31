import { useEffect, useState } from 'react';
import { api } from '../api';
import { PasoSesion, useSesionIA } from '../componentes/MotorIA';
import { AvisoReferencia } from '../componentes/Referencia';
import { copia, urlMini } from '../lugar';
import type { EstiloResumen, Grupo } from '../tipos';
import { Fallo } from '../componentes/Fallo';

function TarjetaEstilo({ e }: { e: EstiloResumen }) {
  const cerrada = e.errores.length > 0 || e.soloPC;
  return (
    <a className={`tarjeta ${cerrada ? 'mala' : ''}`} href={cerrada ? undefined : `#/nuevo/${encodeURIComponent(e.id)}`}>
      <img src={urlMini('estilos', e.id)} alt="" loading="lazy" onError={(ev) => ((ev.target as HTMLImageElement).style.visibility = 'hidden')} />
      <div className="cuerpo">
        <h3>{e.nombre}</h3>
        <p className="suave">{e.descripcion}</p>
        {e.fases.length > 0 && <p className="fases-mini">{['Entrada', ...e.fases.map((f) => f.titulo)].join(' → ')}</p>}
        {e.soloPC && <p className="aviso">Necesita tus imágenes o clips: empiézalo en tu ordenador.</p>}
        {e.errores.length > 0 && <p className="error">{e.errores.join('\n')}</p>}
      </div>
    </a>
  );
}

function TarjetaGrupo({ g, n }: { g: Grupo; n: number }) {
  return (
    <a className="tarjeta" href={`#/grupo/${encodeURIComponent(g.id)}`}>
      <img src={urlMini('grupos', g.id)} alt="" loading="lazy" onError={(ev) => ((ev.target as HTMLImageElement).style.visibility = 'hidden')} />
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
  const [grupos, setGrupos] = useState<Grupo[]>(() => copia('/api/grupos') ?? []);
  const [estilos, setEstilos] = useState<EstiloResumen[] | null>(() => copia('/api/estilos'));
  const [error, setError] = useState('');
  const sesion = useSesionIA();
  useEffect(() => {
    api<EstiloResumen[]>('/api/estilos').then(setEstilos, (e) => setError(String(e)));
    api<Grupo[]>('/api/grupos').then(setGrupos, () => {});
  }, []);
  const grupo = grupos.find((g) => g.id === grupoId);
  const conocido = (e: EstiloResumen) => grupos.some((g) => g.id === e.grupo);
  const visibles = (estilos ?? []).filter((e) => (grupoId ? e.grupo === grupoId : !conocido(e)));
  const tarjetasGrupo = grupoId ? [] : grupos.map((g) => ({ g, n: (estilos ?? []).filter((e) => e.grupo === g.id).length })).filter((x) => x.n > 0);
  const originales = tarjetasGrupo.filter((x) => !x.g.categoria), categorias = tarjetasGrupo.filter((x) => x.g.categoria);
  return (
    <>
      <section>
        <PasoSesion sesion={sesion} />
        <AvisoReferencia />
        {grupoId && <p><a href="#/estilos">← Estilos</a></p>}
        <h1>{grupoId ? grupo?.nombre ?? grupoId : 'Elige tu estilo'}</h1>
        {grupo && <p className="suave">{grupo.descripcion}</p>}
        {error && <Fallo texto={error} />}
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
    </>
  );
}
