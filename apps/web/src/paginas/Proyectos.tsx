// Todos los vídeos de este equipo, con su avance.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { DialogoBorrar } from '../componentes/BorrarProyecto';
import { Bloques } from '../componentes/Bloques';
import { TEXTO_ESTADO, type EstadoFase, type EstiloResumen, type Proyecto } from '../tipos';
import { Fallo } from '../componentes/Fallo';

type ProyectoLista = Proyecto & { fases: { nombre: string; estado: EstadoFase }[] };
const FILTROS = [['', 'Todos'], ['marcha', 'En marcha'], ['terminado', 'Terminados']] as const;

export function Proyectos() {
  const [proyectos, setProyectos] = useState<ProyectoLista[] | null>(null);
  const [estilos, setEstilos] = useState<EstiloResumen[]>([]);
  const [filtro, setFiltro] = useState<string>('');
  const [error, setError] = useState('');
  const [aBorrar, setABorrar] = useState<ProyectoLista | null>(null);
  useEffect(() => {
    const pedir = () => api<ProyectoLista[]>('/api/proyectos').then((x) => { setProyectos(x); setError(''); }, (e: Error) => setError(e.message));
    void pedir();
    api<EstiloResumen[]>('/api/estilos').then(setEstilos, () => {});
    const t = setInterval(() => { if (!document.hidden) void pedir(); }, 5000);
    return () => clearInterval(t);
  }, []);
  const visibles = (proyectos ?? []).filter((p) => !filtro || (p.estado === 'terminado') === (filtro === 'terminado'));
  return (
    <section>
      <h1>Proyectos</h1>
      <div className="mandos">
        <a className="boton" href="#/estilos">+ Nuevo vídeo</a>
        {!!proyectos?.length && <div className="segmentos" role="group" aria-label="Mostrar">
          {FILTROS.map(([id, texto]) => <button type="button" key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{texto}</button>)}
        </div>}
      </div>
      {error && <Fallo texto={error} />}
      {!proyectos ? !error && <p>Cargando…</p>
        : !proyectos.length ? <p className="suave">Todavía no hay proyectos. Elige un estilo para empezar.</p>
        : !visibles.length ? <p className="suave">No hay ninguno así.</p> : (
          <table className="tabla proyectos">
            <thead><tr><th>Título</th><th>Estilo</th><th>Fases</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p.id} className="fila" onClick={() => (location.hash = `#/p/${p.id}`)}>
                  <td><a href={`#/p/${p.id}`}>{p.titulo}</a></td>
                  <td>{estilos.find((e) => e.id === p.estilo)?.nombre ?? p.estilo}</td>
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
        <DialogoBorrar proyecto={aBorrar} onCerrar={() => setABorrar(null)} onBorrado={(id) => { setProyectos((xs) => xs && xs.filter((x) => x.id !== id)); setABorrar(null); }} />
      )}
    </section>
  );
}
