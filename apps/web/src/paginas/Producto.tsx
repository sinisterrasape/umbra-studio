// Un producto: su ficha y su índice, que se guardan solos, su material y sus versiones.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import { Dialogo } from '../componentes/Dialogo';
import { Marcha, SelectorIA, useSeguir } from '../componentes/ComunTendencias';
import { CamposFicha, Punto, useIA } from '../componentes/FichaProducto';
import { Decision, EditarIndice } from '../componentes/IndiceProducto';
import { Material } from '../componentes/MaterialProducto';
import type { DetalleProducto, Ficha, Producto, VersionProducto } from '../tipos';

const fichaDe = ({ titulo, idea, publico, extension, canal, web, indice }: Ficha): Ficha => ({ titulo, idea, publico, extension, canal, web, indice });

export function PaginaProducto({ id }: { id: string }) {
  const ruta = `/api/productos/${encodeURIComponent(id)}`;
  const [d, setD] = useState<DetalleProducto | null>(null);
  const [f, setF] = useState<Ficha | null>(null);
  const [guardado, setGuardado] = useState(true);
  const [error, setError] = useState('');
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [volver, setVolver] = useState<VersionProducto | null>(null);
  const [borrar, setBorrar] = useState(false);
  const [vista, setVista] = useState<'indice' | 'ficha'>();
  const [ia, setIa] = useIA();
  // Lo escrito, lo último que tiene el servidor y los guardados en fila, para que no se crucen.
  const escrito = useRef<Ficha | null>(null), servidor = useRef(''), revision = useRef(0), fila = useRef<Promise<unknown>>(Promise.resolve());

  const recibir = useCallback((x: DetalleProducto) => {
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

  useEffect(() => { api<DetalleProducto>(ruta).then(recibir, (e: Error) => setError(e.message)); }, [ruta, recibir]);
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
  const cambiar = (x: Ficha) => { escrito.current = x; setF(x); setGuardado(JSON.stringify(x) === servidor.current); };
  // Mientras trabaja la IA no se puede escribir, así que lo que llega del servidor es lo último.
  const enCurso = d?.tarea?.estado === 'en_curso';
  useSeguir(enCurso, () => api<DetalleProducto>(ruta).then((x) => { recibir(x); if (x.tarea?.estado === 'lista') setVista('indice'); }), ruta);
  const proponer = async (cambio?: string) => { let bien = false; await hacer(async () => { recibir(await postJson(`${ruta}/indice`, { ia, cambio })); bien = true; }); return bien; };
  const decidir = (aprobado: boolean) => {
    const antes = escrito.current!;
    cambiar({ ...antes, indice: { ...antes.indice!, aprobado } });
    setOcupado(true); setError('');
    guardar().then(async () => { if (aprobado) setD(await postJson<DetalleProducto>(`${ruta}/versiones`, { nota: 'Índice aprobado' })); }, (e: Error) => { cambiar(antes); setError(e.message); })
      .catch((e: Error) => setError(e.message)).finally(() => setOcupado(false));
  };
  const guardarVersion = (e: FormEvent) => { e.preventDefault(); void hacer(async () => { setD(await postJson<DetalleProducto>(`${ruta}/versiones`, { nota })); setNota(''); }); };
  const eliminar = async () => {
    setOcupado(true);
    try { await fila.current.catch(() => {}); await api(ruta, { method: 'DELETE' }); escrito.current = null; location.hash = '#/productos'; } catch (e) { setError((e as Error).message); setBorrar(false); setOcupado(false); }
  };

  if (!d || !f) return error ? <p className="error" role="alert">{error} <a href="#/productos">Volver a Productos</a></p> : <p>Cargando…</p>;
  const { producto: p, versiones, material, tarea } = d, viendo = f.indice ? vista ?? 'indice' : 'ficha', parado = ocupado || enCurso;
  return (
    <section>
      <p><a href="#/productos">Volver a Productos</a></p>
      <h1>{f.titulo.trim() || 'Sin nombre'}</h1>
      <div className="mandos">
        <Punto p={f} />
        <span className="suave" role="status">{p.archivado && 'Archivado · '}{guardado ? 'Guardado' : error ? 'Sin guardar' : 'Guardando…'}</span>
        <div className="ops">
          <button className="secundario" disabled={parado} onClick={() => hacer(async () => { location.hash = `#/productos/p/${(await postJson<Producto>(`${ruta}/duplicar`, {})).id}`; })}>Duplicar</button>
          <button className="secundario" disabled={ocupado} onClick={() => hacer(async () => { const x = await api<Producto>(`${ruta}/archivado`, { method: 'PUT', body: JSON.stringify({ archivado: !p.archivado }) }); setD((y) => y && { ...y, producto: x }); })}>{p.archivado ? 'Sacar del archivo' : 'Archivar'}</button>
          <button className="borrar" disabled={parado} onClick={() => setBorrar(true)}>Borrar</button>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {tarea && <Marcha t={tarea} cancelada="Propuesta cancelada. Tu índice no ha cambiado." cancelar="/api/productos/cancelar" />}
      {f.indice && <div className="mandos"><div className="segmentos" role="group" aria-label="Ver">
        <button type="button" aria-pressed={viendo === 'indice'} onClick={() => setVista('indice')}>Índice</button>
        <button type="button" aria-pressed={viendo === 'ficha'} onClick={() => setVista('ficha')}>Ficha y material</button>
      </div></div>}
      <div className="con-versiones">
        <div>
          {viendo === 'indice' ? <EditarIndice indice={f.indice!} fijo={enCurso || f.indice!.aprobado} onCambio={(indice) => cambiar({ ...escrito.current!, indice })} /> : <>
            <fieldset className="opciones" disabled={enCurso}><div className="panel">
              <h2>Ficha</h2>
              <CamposFicha f={f} onCambio={cambiar} />
            </div></fieldset>
            <Material ruta={ruta} material={material} bloqueado={enCurso} onCambio={(x) => { setD(x); setError(''); }} />
          </>}
        </div>
        <div>
        {viendo === 'indice' ? <Decision aprobado={f.indice!.aprobado} ocupado={parado} onAprobar={() => decidir(true)} onAbrir={() => decidir(false)} onPedir={proponer} /> : <div className="panel">
          <h2>{f.indice ? 'Otro índice' : 'El índice'}</h2>
          <p>{f.indice?.aprobado ? 'El índice está aprobado. Para proponer otro, vuelve a abrirlo primero.' : f.indice ? 'La IA empieza de cero con esta ficha y este material. El índice de ahora se guarda como versión.' : 'Tu IA lee la ficha y el material y propone los capítulos. Puede tardar desde unos segundos hasta varios minutos. Tú lo apruebas antes de escribir nada.'}</p>
          <SelectorIA texto="IA que propone" valor={ia} onChange={setIa} />
          <button className="ancho-entero" disabled={parado || f.indice?.aprobado} onClick={() => void proponer()}>{enCurso ? 'Trabajando…' : f.indice ? 'Proponer otro índice' : 'Proponer índice'}</button>
        </div>}
        <div className="panel">
          <h2>Versiones</h2>
          <p className="suave">De la ficha y el índice. El material no cambia al volver a una versión.</p>
          <form onSubmit={guardarVersion}>
            <label>Nota (opcional)<input value={nota} maxLength={120} onChange={(e) => setNota(e.target.value)} placeholder="Antes de cambiar la idea" /></label>
            <div className="acciones"><button disabled={ocupado}>Guardar versión</button></div>
          </form>
          {!!versiones.length && <ul className="versiones">
            {versiones.map((v) => (
              <li key={v.numero}>
                <span><b>Versión {v.numero}</b>{v.nota && <span>{v.nota}</span>}<small className="suave">{new Date(v.creado).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}</small></span>
                <button className="secundario" disabled={parado} aria-label={`Volver a la versión ${v.numero}`} onClick={() => setVolver(v)}>Volver</button>
              </li>
            ))}
          </ul>}
        </div>
        </div>
      </div>
      {volver && (
        <Dialogo titulo={`¿Volver a la versión ${volver.numero}?`} ocupado={ocupado} onCerrar={() => setVolver(null)}>
          <p>La ficha y el índice quedarán como estaban el {new Date(volver.creado).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}. Lo que tienes ahora se guarda como otra versión.</p>
          <div className="acciones">
            <button className="secundario" disabled={ocupado} onClick={() => setVolver(null)} autoFocus>Cancelar</button>
            <button disabled={ocupado} onClick={() => hacer(async () => recibir(await postJson<DetalleProducto>(`${ruta}/versiones/${volver.numero}/recuperar`, {}))).then(() => setVolver(null))}>Volver a esta versión</button>
          </div>
        </Dialogo>
      )}
      {borrar && (
        <Dialogo titulo="¿Borrar este producto?" peligro ocupado={ocupado} onCerrar={() => setBorrar(false)}>
          <p><b>{f.titulo}</b></p>
          <p>Se borra <b>para siempre</b>, con {versiones.length === 1 ? 'su versión' : versiones.length ? `sus ${versiones.length} versiones` : 'toda su ficha'}{!!material.length && ' y su material'}. No se puede deshacer. Si solo quieres quitarlo de la lista, archívalo.</p>
          <div className="acciones">
            <button className="secundario" disabled={ocupado} onClick={() => setBorrar(false)} autoFocus>Cancelar</button>
            <button className="peligro" disabled={ocupado} onClick={eliminar}>{ocupado ? 'Borrando…' : 'Borrar definitivamente'}</button>
          </div>
        </Dialogo>
      )}
    </section>
  );
}
