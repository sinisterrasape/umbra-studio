// Los vídeos pedidos desde la web o el celular y los empezados en el PC, en una sola lista.
import { useEffect, useRef, useState } from 'react';
import { Bloques } from '../../../web/src/componentes/Bloques';
import { DialogoBorrar } from '../../../web/src/componentes/BorrarProyecto';
import { TEXTO_ESTADO } from '../../../web/src/tipos';
import { api, quedan, tamano, type Estado, type EstadoFase, type Video } from './api';

const FASE: Record<string, string> = { en_curso: 'trabajando', esperando: 'te toca revisar', error: 'falló', limite: 'IA sin cuota por ahora', sin_sesion: 'IA sin conectar', interrumpida: 'interrumpido', pendiente: 'en cola', hecha: 'siguiente fase' };
export function textoEstado(v: Video, pc: boolean) {
  if (v.estado === 'en_espera') return 'esperando a que se conecte un PC';
  if (v.estado === 'enviada') return pc ? 'enviado al PC' : 'en cola: el PC está apagado';
  if (v.estado === 'anulada') return 'anulado';
  if (v.estado === 'error') return 'no se pudo empezar';
  if (v.estado === 'terminada') return 'terminado';
  const f = v.detalle?.fases.find((x) => x.nombre === v.detalle!.fase);
  return `${f?.titulo ?? 'Empezando'} · ${FASE[v.detalle?.estado ?? 'pendiente']}`;
}


interface Fila { id: string; ruta: string; titulo: string; estilo: string; fases: EstadoFase[]; texto: string; nota?: string; mal?: boolean; toca: boolean; hecho: boolean; creado: string; video?: Video; /** Su proyecto en el ordenador. */ proyecto?: string }
const FILTROS = [['', 'Todos'], ['marcha', 'En marcha'], ['hecho', 'Terminados']] as const;
const PARADAS = ['esperando', 'error', 'limite', 'sin_sesion', 'interrumpida'];

/** Los del ordenador que todavía no se siguen desde aquí. */
export const soloEnPC = (e: Estado) => e.pc.proyectos.filter((p) => !e.solicitudes.some((v) => v.id === p.solicitud));

function filasDe(e: Estado): Fila[] {
  const deAqui = e.solicitudes.map((v): Fila => {
    const archivos = e.archivos.filter((a) => a.solicitud === v.id && a.estado === 'listo');
    const toca = v.mia && v.estado === 'en_marcha' && PARADAS.includes(v.detalle?.estado ?? '');
    return {
      id: v.id, ruta: `#/v/${v.id}`, titulo: v.titulo, estilo: v.mia ? v.estilo_nombre : `${v.persona ?? v.correo} · ${v.estilo_nombre}`, fases: v.detalle?.fases?.map((f) => f.estado) ?? [], toca, hecho: v.estado === 'terminada', creado: v.creado, video: v, proyecto: v.mia ? e.pc.proyectos.find((p) => p.solicitud === v.id)?.id : undefined,
      texto: e.ordenes.includes(v.id) && v.estado === 'en_marcha' ? (v.pc ? 'enviando al PC…' : 'orden en cola: PC apagado') : textoEstado(v, !!v.pc),
      nota: v.sin_espacio ? 'Sin espacio para subirlo' : archivos.length ? `${tamano(archivos.reduce((n, a) => n + a.tam, 0))}, ${quedan(archivos[0].caduca)}` : undefined, mal: v.sin_espacio,
    };
  });
  const delPC = soloEnPC(e).map((p): Fila => {
    const parado = p.estado !== 'terminado' && p.fases.find((f) => PARADAS.includes(f));
    return { id: p.id, ruta: `#/p/${encodeURIComponent(p.id)}`, titulo: p.titulo, estilo: p.estilo, fases: p.fases, toca: !!parado, hecho: p.estado === 'terminado', creado: p.creado, proyecto: p.id, texto: p.estado === 'terminado' ? 'terminado' : [p.fase, TEXTO_ESTADO[parado || p.estado] ?? p.estado].filter(Boolean).join(' · ') };
  });
  // Primero lo que espera a la persona; después, lo más nuevo.
  return [...deAqui, ...delPC].sort((a, b) => Number(b.toca) - Number(a.toca) || b.creado.localeCompare(a.creado));
}

export function Proyectos({ estado: e, alCambiar }: { estado: Estado; alCambiar: () => Promise<void> }) {
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [filtro, setFiltro] = useState('');
  const [borrar, setBorrar] = useState<{ id: string; titulo: string } | null>(null);
  const hacer = async (f: () => Promise<unknown>) => {
    setOcupado(true); setError('');
    try { await f(); await alCambiar(); } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  };
  const filas = filasDe(e), visibles = filas.filter((x) => !filtro || x.hecho === (filtro === 'hecho'));
  return (
    <section>
      <h1>Proyectos</h1>
      <div className="mandos">
        <a className="boton" href="#/estilos">+ Nuevo vídeo</a>
        {filas.length > 0 && <div className="segmentos" role="group" aria-label="Mostrar">
          {FILTROS.map(([id, texto]) => <button type="button" key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{texto}</button>)}
        </div>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!e.pc.conectado && !e.usuario.admin && <p className="aviso">Para hacer vídeos necesitas conectar tu PC, con tu cuenta de IA. <a href="#/pc">Ver cómo</a></p>}
      {!filas.length ? <p className="suave">Todavía no hay proyectos. Elige un estilo para empezar.</p> : !visibles.length ? <p className="suave">No hay ninguno así.</p> : (
        <table className="tabla proyectos">
          <thead><tr><th>Título</th><th>Estilo</th><th>Fases</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
          <tbody>
            {visibles.map((x) => (
              <tr key={x.id} className="fila" onClick={() => (location.hash = x.ruta)}>
                <td><a href={x.ruta}>{x.titulo}</a></td>
                <td>{x.estilo}</td>
                <td><Bloques estados={x.fases} /></td>
                <td className={x.toca ? 'aviso' : ''}>{x.texto}{x.nota && <small className={x.mal ? 'error' : 'suave'}><br />{x.nota}</small>}</td>
                <td className="suave">{new Date(x.creado).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                <td onClick={(ev) => ev.stopPropagation()}>
                  {x.video && ['en_espera', 'enviada'].includes(x.video.estado) ? <button className="secundario" disabled={ocupado} onClick={() => hacer(() => api(`/solicitudes/${x.id}/anular`, 'POST'))}>Anular</button>
                    : x.video && ['anulada', 'error'].includes(x.video.estado) ? <button className="borrar" disabled={ocupado} onClick={() => hacer(() => api(`/solicitudes/${x.id}`, 'DELETE'))}>Quitar</button>
                    : <a className={`boton ${x.toca ? '' : 'secundario'}`} href={x.ruta}>{x.toca ? 'Revisar' : 'Ver'}</a>}
                  {x.proyecto && e.pc.encendido && <button className="borrar" aria-label={`Borrar ${x.titulo}`} onClick={() => setBorrar({ id: x.proyecto!, titulo: x.titulo })}>Borrar</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {borrar && <DialogoBorrar proyecto={borrar} onCerrar={() => setBorrar(null)} onBorrado={() => { setBorrar(null); void alCambiar(); }} />}
    </section>
  );
}

/** Un proyecto empezado en el PC: la primera vez se le pide que lo cuente también aquí. */
export function AbrirProyecto({ id, estado: e, alCambiar }: { id: string; estado: Estado; alCambiar: () => Promise<void> }) {
  const [error, setError] = useState('');
  const pedido = useRef(false);
  const p = e.pc.proyectos.find((x) => x.id === id);
  const abrir = () => {
    setError('');
    void api<{ id: string }>(`/seguir/${encodeURIComponent(id)}`, 'POST').then(async (r) => { await alCambiar(); location.replace(`#/v/${r.id}`); }, (x: Error) => setError(x.message));
  };
  useEffect(() => { if (!pedido.current) { pedido.current = true; abrir(); } }, []);
  return (
    <section>
      <p><a href="#/proyectos">← Proyectos</a></p>
      <h1>{p?.titulo ?? 'Proyecto'}</h1>
      {p && <div className="etapa-cab"><Bloques grande estados={p.fases} /></div>}
      {error ? <><p className="error" role="alert">{error}</p><button onClick={abrir}>Volver a intentarlo</button></> : <p className="suave">Preguntando a tu ordenador…</p>}
    </section>
  );
}
