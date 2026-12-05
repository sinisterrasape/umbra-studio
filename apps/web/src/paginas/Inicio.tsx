import { useEffect, useState } from 'react';
import { api } from '../api';
import { DialogoBorrar } from '../componentes/BorrarProyecto';
import { PasoSesion, useSesionClaude } from '../componentes/SesionClaude';
import { ICONO, TEXTO_ESTADO, type EstiloResumen, type EstadoFase, type Proyecto } from '../tipos';

type ProyectoLista = Proyecto & { fases: { nombre: string; estado: EstadoFase }[] };

export function Inicio() {
  const [estilos, setEstilos] = useState<EstiloResumen[] | null>(null);
  const [proyectos, setProyectos] = useState<ProyectoLista[]>([]);
  const [error, setError] = useState('');
  const [aBorrar, setABorrar] = useState<ProyectoLista | null>(null);
  const sesion = useSesionClaude();
  useEffect(() => {
    api<EstiloResumen[]>('/api/estilos').then(setEstilos, (e) => setError(String(e)));
    api<ProyectoLista[]>('/api/proyectos').then(setProyectos, () => {});
  }, []);
  return (
    <>
      <section className="portada" aria-label="Umbra Studio by ShadowYield Networks">
        <img src="/marca/logo.webp" alt="ShadowYield Networks" />
        <p>Umbra Studio · vídeos por estilos a partir de una referencia</p>
      </section>
      <section>
        <PasoSesion sesion={sesion} />
        <h1>Elige un estilo</h1>
        {error && <p className="error">{error}</p>}
        {!estilos ? <p>Cargando…</p> : (
          <div className="galeria">
            {estilos.map((e) => (
              <a key={e.id} className={`tarjeta ${e.errores.length ? 'mala' : ''}`} href={e.errores.length ? undefined : `#/nuevo/${encodeURIComponent(e.id)}`}>
                <img src={`/api/estilos/${encodeURIComponent(e.id)}/miniatura`} alt="" onError={(ev) => ((ev.target as HTMLImageElement).style.visibility = 'hidden')} />
                <div className="cuerpo">
                  <h3>{e.nombre}</h3>
                  <p className="suave">{e.descripcion}</p>
                  <p className="fases-mini">{['Entrada', ...e.fases.map((f) => f.titulo)].join(' → ')}</p>
                  {e.errores.length > 0 && <p className="error">{e.errores.join('\n')}</p>}
                </div>
              </a>
            ))}
            {estilos.length === 0 && <p className="suave">No hay estilos en la carpeta <code>estilos/</code>.</p>}
          </div>
        )}
      </section>
      <section>
        <h2>Proyectos</h2>
        {proyectos.length === 0 ? <p className="suave">Todavía no hay proyectos.</p> : (
          <table className="tabla">
            <thead><tr><th>Título</th><th>Estilo</th><th>Fases</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
            <tbody>
              {proyectos.map((p) => (
                <tr key={p.id} className="fila" onClick={() => (location.hash = `#/p/${p.id}`)}>
                  <td><a href={`#/p/${p.id}`}>{p.titulo}</a></td>
                  <td>{p.estilo}</td>
                  <td className="mono">{p.fases.map((f) => <span key={f.nombre} title={`${f.nombre}: ${TEXTO_ESTADO[f.estado]}`} className={`e-${f.estado}`}>{ICONO[f.estado]} </span>)}</td>
                  <td>{TEXTO_ESTADO[p.estado] ?? p.estado}{p.fase_actual && p.estado !== 'terminado' ? ` · ${p.fase_actual}` : ''}</td>
                  <td className="suave">{new Date(p.creado).toLocaleString('es')}</td>
                  <td><button className="borrar" title="Borrar proyecto" aria-label={`Borrar ${p.titulo}`} onClick={(e) => { e.stopPropagation(); setABorrar(p); }}>🗑 Borrar</button></td>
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
