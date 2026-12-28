// Un producto: su ficha, que se guarda sola, y sus versiones.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import { Dialogo } from '../componentes/Dialogo';
import { CamposFicha } from '../componentes/FichaProducto';
import type { Ficha, Producto, VersionProducto } from '../tipos';

interface Detalle { producto: Producto; versiones: VersionProducto[] }
const fichaDe = ({ titulo, idea, publico, extension }: Ficha): Ficha => ({ titulo, idea, publico, extension });

export function PaginaProducto({ id }: { id: string }) {
  const ruta = `/api/productos/${encodeURIComponent(id)}`;
  const [d, setD] = useState<Detalle | null>(null);
  const [f, setF] = useState<Ficha | null>(null);
  const [guardado, setGuardado] = useState(true);
  const [error, setError] = useState('');
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [volver, setVolver] = useState<VersionProducto | null>(null);
  const [borrar, setBorrar] = useState(false);
  // Lo escrito, lo último que tiene el servidor y los guardados en fila, para que no se crucen.
  const escrito = useRef<Ficha | null>(null), servidor = useRef(''), revision = useRef(0), fila = useRef<Promise<unknown>>(Promise.resolve());

  const recibir = useCallback((x: Detalle) => {
    const ficha = fichaDe(x.producto);
    escrito.current = ficha; servidor.current = JSON.stringify(ficha); revision.current = x.producto.revision;
    setD(x); setF(ficha); setGuardado(true);
  }, []);
  /** Guarda lo escrito, si ha cambiado. Falla si no se pudo. */
  const guardar = useCallback(() => {
    const turno = fila.current.catch(() => {}).then(async () => {
      const ficha = escrito.current, texto = JSON.stringify(ficha);
      if (!ficha || texto === servidor.current) return;
      const p = await api<Producto>(ruta, { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...ficha, revision: revision.current }) });
      servidor.current = texto; revision.current = p.revision;
      setD((x) => x && { ...x, producto: p }); setError('');
      if (JSON.stringify(escrito.current) === texto) setGuardado(true);
    });
    fila.current = turno;
    return turno;
  }, [ruta]);
  const guardarSolo = useCallback(() => { guardar().catch((e: Error) => setError(e.message)); }, [guardar]);

  useEffect(() => { api<Detalle>(ruta).then(recibir, (e: Error) => setError(e.message)); }, [ruta, recibir]);
  useEffect(() => {
    if (guardado) return;
    const t = setTimeout(guardarSolo, 700);
    return () => clearTimeout(t);
  }, [f, guardado, guardarSolo]);
  // Al salir de la página o cerrar la ventana no se pierde lo último; al volver Umbra, se guarda lo pendiente.
  useEffect(() => {
    window.addEventListener('pagehide', guardarSolo); window.addEventListener('plataforma-reconectada', guardarSolo);
    return () => { window.removeEventListener('pagehide', guardarSolo); window.removeEventListener('plataforma-reconectada', guardarSolo); guardarSolo(); };
  }, [guardarSolo]);

  /** Guarda lo pendiente y después hace lo pedido. */
  const hacer = async (accion: () => Promise<unknown>) => {
    setOcupado(true); setError('');
    try { await guardar(); await accion(); } catch (e) { setError((e as Error).message); }
    setOcupado(false);
  };
  const guardarVersion = (e: FormEvent) => { e.preventDefault(); void hacer(async () => { setD(await postJson<Detalle>(`${ruta}/versiones`, { nota })); setNota(''); }); };
  const eliminar = async () => {
    setOcupado(true);
    try { await fila.current.catch(() => {}); await api(ruta, { method: 'DELETE' }); escrito.current = null; location.hash = '#/productos'; } catch (e) { setError((e as Error).message); setBorrar(false); setOcupado(false); }
  };

  if (!d || !f) return error ? <p className="error" role="alert">{error} <a href="#/productos">Volver a Productos</a></p> : <p>Cargando…</p>;
  const { producto: p, versiones } = d;
  return (
    <section>
      <p><a href="#/productos">Volver a Productos</a></p>
      <h1>{f.titulo.trim() || 'Sin nombre'}</h1>
      <div className="mandos">
        <span className="suave" role="status">{p.archivado && 'Archivado · '}{guardado ? 'Guardado' : error ? 'Sin guardar' : 'Guardando…'}</span>
        <div className="ops">
          <button className="secundario" disabled={ocupado} onClick={() => hacer(async () => { location.hash = `#/productos/p/${(await postJson<Producto>(`${ruta}/duplicar`, {})).id}`; })}>Duplicar</button>
          <button className="secundario" disabled={ocupado} onClick={() => hacer(async () => { const x = await api<Producto>(`${ruta}/archivado`, { method: 'PUT', body: JSON.stringify({ archivado: !p.archivado }) }); setD((y) => y && { ...y, producto: x }); })}>{p.archivado ? 'Sacar del archivo' : 'Archivar'}</button>
          <button className="borrar" disabled={ocupado} onClick={() => setBorrar(true)}>Borrar</button>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="con-versiones">
        <div className="panel">
          <h2>Ficha</h2>
          <CamposFicha f={f} onCambio={(x) => { escrito.current = x; setF(x); setGuardado(JSON.stringify(x) === servidor.current); }} />
          <p className="suave">El índice y la escritura con IA llegan en los próximos pasos.</p>
        </div>
        <div className="panel">
          <h2>Versiones</h2>
          <form onSubmit={guardarVersion}>
            <label>Nota (opcional)<input value={nota} maxLength={120} onChange={(e) => setNota(e.target.value)} placeholder="Antes de cambiar la idea" /></label>
            <div className="acciones"><button disabled={ocupado}>Guardar versión</button></div>
          </form>
          {!!versiones.length && <ul className="versiones">
            {versiones.map((v) => (
              <li key={v.numero}>
                <span><b>Versión {v.numero}</b>{v.nota && <span>{v.nota}</span>}<small className="suave">{new Date(v.creado).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}</small></span>
                <button className="secundario" disabled={ocupado} aria-label={`Volver a la versión ${v.numero}`} onClick={() => setVolver(v)}>Volver</button>
              </li>
            ))}
          </ul>}
        </div>
      </div>
      {volver && (
        <Dialogo titulo={`¿Volver a la versión ${volver.numero}?`} ocupado={ocupado} onCerrar={() => setVolver(null)}>
          <p>La ficha quedará como estaba el {new Date(volver.creado).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}. Lo que tienes ahora se guarda como otra versión.</p>
          <div className="acciones">
            <button className="secundario" disabled={ocupado} onClick={() => setVolver(null)} autoFocus>Cancelar</button>
            <button disabled={ocupado} onClick={() => hacer(async () => recibir(await postJson<Detalle>(`${ruta}/versiones/${volver.numero}/recuperar`, {}))).then(() => setVolver(null))}>Volver a esta versión</button>
          </div>
        </Dialogo>
      )}
      {borrar && (
        <Dialogo titulo="¿Borrar este producto?" peligro ocupado={ocupado} onCerrar={() => setBorrar(false)}>
          <p><b>{f.titulo}</b></p>
          <p>Se borra <b>para siempre</b>, con {versiones.length === 1 ? 'su versión' : versiones.length ? `sus ${versiones.length} versiones` : 'toda su ficha'}. No se puede deshacer. Si solo quieres quitarlo de la lista, archívalo.</p>
          <div className="acciones">
            <button className="secundario" disabled={ocupado} onClick={() => setBorrar(false)} autoFocus>Cancelar</button>
            <button className="peligro" disabled={ocupado} onClick={eliminar}>{ocupado ? 'Borrando…' : 'Borrar definitivamente'}</button>
          </div>
        </Dialogo>
      )}
    </section>
  );
}
