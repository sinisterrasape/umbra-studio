// Un producto: su ficha y su índice, que se guardan solos, su material y sus versiones.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { Dialogo } from '../componentes/Dialogo';
import { Marcha, SelectorIA, useSeguir } from '../componentes/ComunTendencias';
import { CamposFicha, Punto, useIA } from '../componentes/FichaProducto';
import { CapitulosEscritos, DecidirEscritura, type PedirEscritura } from '../componentes/Escritura';
import { ListaRevision, PanelRevision, useRevision } from '../componentes/Revision';
import { ListaImagenes, PanelImagenes } from '../componentes/Imagenes';
import { Decision, EditarIndice } from '../componentes/IndiceProducto';
import { Material } from '../componentes/MaterialProducto';
import { Versiones } from '../componentes/Versiones';
import type { DetalleProducto, Ficha, Producto } from '../tipos';
import { Fallo } from '../componentes/Fallo';

const fichaDe = ({ titulo, idea, publico, extension, canal, web, indice }: Ficha): Ficha => ({ titulo, idea, publico, extension, canal, web, indice });

export function PaginaProducto({ id, abrir }: { id: string; abrir?: string }) {
  const ruta = `/api/productos/${encodeURIComponent(id)}`;
  const [d, setD] = useState<DetalleProducto | null>(null);
  const [f, setF] = useState<Ficha | null>(null);
  const [guardado, setGuardado] = useState(true);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [vista, setVista] = useState<'indice' | 'ficha' | 'escritura' | 'imagenes' | 'revision'>();
  // Desde «Descargar» se llega aquí con la revisión abierta.
  useEffect(() => { if (abrir === 'revision') setVista('revision'); }, [abrir]);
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
  const escribiendo = d?.escritura.tarea?.estado === 'en_curso', enCurso = d?.tarea?.estado === 'en_curso' || escribiendo || d?.imagenes.tarea?.estado === 'en_curso' || d?.imagenes.boceto?.estado === 'en_curso' || d?.revision.tarea?.estado === 'en_curso';
  const u = useRevision(ruta, vista === 'revision' && !!f?.indice?.aprobado && !escribiendo, d?.revision, d?.producto.revision ?? 0, guardar, recibir);
  useSeguir(enCurso, () => api<DetalleProducto>(ruta).then((x) => { recibir(x); if (d?.tarea?.estado === 'en_curso' && x.tarea?.estado === 'lista') setVista('indice'); }), ruta);
  const proponer = async (cambio?: string) => { let bien = false; await hacer(async () => { recibir(await postJson(`${ruta}/indice`, { ia, cambio })); bien = true; }); return bien; };
  const escribir: PedirEscritura = async (que, cuerpo) => { let bien = false; await hacer(async () => { recibir(await postJson(`${ruta}/escritura/${que}`, cuerpo)); bien = true; }); return bien; };
  const decidir = (aprobado: boolean) => {
    const antes = escrito.current!;
    cambiar({ ...antes, indice: { ...antes.indice!, aprobado } });
    setOcupado(true); setError('');
    guardar().then(async () => { if (aprobado) setD(await postJson<DetalleProducto>(`${ruta}/versiones`, { nota: 'Índice aprobado' })); setVista(undefined); }, (e: Error) => { cambiar(antes); setError(e.message); })
      .catch((e: Error) => setError(e.message)).finally(() => setOcupado(false));
  };
  const eliminar = async () => {
    setOcupado(true);
    try { await fila.current.catch(() => {}); await api(ruta, { method: 'DELETE' }); escrito.current = null; location.hash = '#/productos'; } catch (e) { setError((e as Error).message); setBorrar(false); setOcupado(false); }
  };

  if (!d || !f) return error ? <><Fallo texto={error} /><p><a href="#/productos">Volver a Productos</a></p></> : <p>Cargando…</p>;
  const editor = `#/productos/p/${encodeURIComponent(id)}/editor`;
  const { producto: p, versiones, material, tarea, escritura, imagenes, revision: r } = d, aprobado = !!f.indice?.aprobado, pedida = (vista === 'escritura' || vista === 'imagenes' || vista === 'revision') && !aprobado ? undefined : vista, viendo = f.indice ? pedida ?? (aprobado ? 'escritura' : 'indice') : 'ficha', parado = ocupado || enCurso;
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
      {error && <Fallo texto={error} />}
      {viendo === 'revision' ? r.tarea && <Marcha t={r.tarea} cancelada="Lectura cancelada. Tu libro no ha cambiado." cancelar="/api/productos/cancelar" /> : viendo === 'imagenes' ? imagenes.tarea && <Marcha t={imagenes.tarea} cancelada="Cancelado. Tu lista no ha cambiado." cancelar="/api/productos/cancelar" /> : viendo === 'escritura' ? escritura.tarea && <Marcha t={escritura.tarea} cancelada="Escritura parada. Lo que ya estaba escrito se queda." cancelar="/api/productos/cancelar" /> : tarea && <Marcha t={tarea} cancelada="Propuesta cancelada. Tu índice no ha cambiado." cancelar="/api/productos/cancelar" />}
      {f.indice && <div className="mandos"><div className="segmentos producto-vistas" role="group" aria-label="Ver">
        <button type="button" aria-pressed={viendo === 'indice'} onClick={() => setVista('indice')}>Índice</button>
        <button type="button" aria-pressed={viendo === 'ficha'} onClick={() => setVista('ficha')}>Ficha y material</button>
        {aprobado && <button type="button" aria-pressed={viendo === 'escritura'} onClick={() => setVista('escritura')}>Escritura</button>}
        {aprobado && <button type="button" aria-pressed={viendo === 'imagenes'} onClick={() => setVista('imagenes')}>Imágenes</button>}
        {aprobado && <button type="button" aria-pressed={viendo === 'revision'} onClick={() => setVista('revision')}>Revisión</button>}
      </div></div>}
      <div className="con-versiones">
        <div>
          {viendo === 'revision' ? <ListaRevision ruta={ruta} editor={editor} diseno={`#/productos/p/${encodeURIComponent(id)}/diseno`} indice={f.indice!} r={r} ocupado={parado} u={u} onCambio={recibir} hacer={hacer} /> : viendo === 'imagenes' ? <ListaImagenes ruta={ruta} editor={editor} indice={f.indice!} x={imagenes} ocupado={parado} onCambio={recibir} hacer={hacer} /> : viendo === 'escritura' ? <CapitulosEscritos ruta={ruta} editor={editor} indice={f.indice!} e={escritura} /> : viendo === 'indice' ? <EditarIndice indice={f.indice!} fijo={enCurso || f.indice!.aprobado} onCambio={(indice) => cambiar({ ...escrito.current!, indice })} /> : <>
            <fieldset className="opciones" disabled={enCurso}><div className="panel">
              <h2>Ficha</h2>
              <CamposFicha f={f} onCambio={cambiar} />
            </div></fieldset>
            <Material ruta={ruta} v={imagenes.v} material={material} bloqueado={enCurso} onCambio={(x) => { setD(x); setError(''); }} />
          </>}
        </div>
        <div>
        {viendo === 'revision' ? <PanelRevision ruta={ruta} diseno={`#/productos/p/${encodeURIComponent(id)}/diseno`} r={r} hayTexto={escritura.capitulos.some((c) => c.palabras > 0)} ocupado={parado} u={u} onCambio={recibir} hacer={hacer} /> : viendo === 'imagenes' ? <PanelImagenes ruta={ruta} x={imagenes} hayTexto={escritura.capitulos.some((c) => c.palabras > 0)} ocupado={parado} onCambio={recibir} hacer={hacer} /> : viendo === 'escritura' ? <DecidirEscritura key={escritura.muestra} editor={editor} diseno={`#/productos/p/${encodeURIComponent(id)}/diseno`} indice={f.indice!} e={escritura} ocupado={parado} onPedir={escribir} /> : viendo === 'indice' ? <Decision aprobado={f.indice!.aprobado} ocupado={parado} onAprobar={() => decidir(true)} onAbrir={() => decidir(false)} onPedir={proponer} /> : <div className="panel">
          <h2>{f.indice ? 'Otro índice' : 'El índice'}</h2>
          <p>{f.indice?.aprobado ? 'El índice está aprobado. Para proponer otro, vuelve a abrirlo primero.' : f.indice ? 'La IA empieza de cero con esta ficha y este material. El índice de ahora se guarda como versión.' : 'Tu IA lee la ficha y el material y propone los capítulos. Puede tardar desde unos segundos hasta varios minutos. Tú lo apruebas antes de escribir nada.'}</p>
          <SelectorIA texto="IA que propone" valor={ia} onChange={setIa} />
          <button className="ancho-entero" disabled={parado || f.indice?.aprobado} onClick={() => void proponer()}>{enCurso ? 'Trabajando…' : f.indice ? 'Proponer otro índice' : 'Proponer índice'}</button>
        </div>}
        <div className="panel">
          <h2>Versiones</h2>
          <Versiones versiones={versiones} ocupado={parado} error={error} onGuardar={(nota) => hacer(async () => setD(await postJson<DetalleProducto>(`${ruta}/versiones`, { nota })))}
            onVolver={(v) => hacer(async () => recibir(await postJson<DetalleProducto>(`${ruta}/versiones/${v.numero}/recuperar`, {})))} />
        </div>
        </div>
      </div>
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
