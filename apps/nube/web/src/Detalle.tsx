import { useEffect, useMemo, useState } from 'react';
import { Bloques } from '../../../web/src/componentes/Bloques';
import { DialogoBorrar } from '../../../web/src/componentes/BorrarProyecto';
import { Fallo } from '../../../web/src/componentes/Fallo';
import { api, quedan, tamano, useSondeo, type Archivo, type Estado, type VideoCompleto } from './api';
import { Guardar } from './Guardar';
import { aHtml, api as delPC } from './lugar';
import { textoEstado } from './Proyectos';
import { Chat, LineaFases, PanelOpciones } from '../../../web/src/paginas/Proyecto';
import type { DetalleProyecto } from '../../../web/src/tipos';

const ORDEN: Record<string, string> = { crear: 'Empezar el vídeo', aprobar: 'Aprobar', cambios: 'Pedir cambios', reintentar: 'Reintentar', cancelar: 'Cancelar', resubir: 'Volver a subir los vídeos', traer: 'Traer el vídeo' };

const nombreDe = (ruta: string) => ruta.split(/[\\/]/).pop()!;

/** Lo que cuenta el PC en directo: opciones, documentos de cada fase y progreso. Con el PC apagado se ve lo último que mandó. */
function useVivo(proyecto: string | undefined, encendido: boolean, trabajando: boolean, marca: string) {
  const [d, setD] = useState<DetalleProyecto | null>(null);
  const pedir = () => (proyecto && encendido ? delPC<DetalleProyecto>(`/api/proyectos/${encodeURIComponent(proyecto)}`).then(setD, () => {}) : Promise.resolve());
  useEffect(() => {
    void pedir();
    if (!trabajando) return;
    let espera = false;
    const t = setInterval(() => { if (!document.hidden && !espera) { espera = true; void pedir().finally(() => { espera = false; }); } }, 5000);
    return () => clearInterval(t);
  }, [proyecto, encendido, trabajando, marca]);
  return { vivo: d, pedir };
}

/** El documento de una fase anterior, que se le pide al PC. */
function DocumentoDeFase({ proyecto, ruta, titulo }: { proyecto: string; ruta: string; titulo: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => { void fetch(`/api/proyectos/${encodeURIComponent(proyecto)}/archivo?ruta=${encodeURIComponent(ruta)}`).then(async (r) => setHtml(r.ok ? aHtml(await r.text()) : ''), () => setHtml('')); }, [proyecto, ruta]);
  return <section><h2>{titulo}</h2>{html === null ? <p className="suave">Preguntando a tu ordenador…</p> : html ? <div className="documento md" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="suave">Esta fase no tiene documento, o tu ordenador no lo encuentra.</p>}</section>;
}

export function Detalle({ id, estado, alCambiar }: { id: string; estado: Estado; alCambiar: () => Promise<void> }) {
  const { dato: v, error, pedir } = useSondeo<VideoCompleto>(`/solicitudes/${id}`, 5000);
  const [texto, setTexto] = useState('');
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [vista, setVista] = useState('');
  const [borrando, setBorrando] = useState(false);
  const html = useMemo(() => (v?.documento ? aHtml(v.documento.texto) : ''), [v?.documento?.texto]);
  const proyecto = v?.mia ? estado.pc.proyectos.find((x) => x.solicitud === id)?.id : undefined;
  const { vivo, pedir: pedirVivo } = useVivo(proyecto, estado.pc.encendido, !!v?.detalle?.trabajando, `${v?.detalle?.fase}-${v?.detalle?.estado}`);
  if (!v) return error ? <p className="error">{error}</p> : <p className="suave">Cargando…</p>;

  const hacer = async (f: () => Promise<unknown>) => {
    setOcupado(true); setFallo('');
    try { await f(); await Promise.all([pedir(), alCambiar()]); } catch (x) { setFallo((x as Error).message); }
    setOcupado(false);
  };
  const d = v.detalle;
  const orden = (tipo: string, t?: string) => hacer(async () => { await api(`/solicitudes/${id}/orden`, 'POST', { tipo, fase: d?.fase, texto: t }); if (t) setTexto(''); });
  const pc = v.mia ? estado.pc.encendido : !!estado.equipos.find((x) => x.correo === v.correo)?.encendido;
  const mando = v.mia && v.propia && v.estado === 'en_marcha' && !!d;
  const espera = mando && d.estado === 'esperando', roto = mando && ['error', 'limite', 'interrumpida', 'sin_sesion'].includes(d.estado);
  const bloqueado = ocupado || !!v.orden;
  // Lo que ya está aquí no se ofrece otra vez.
  const enPc = v.mia && v.propia ? (d?.enPc ?? []).filter((x) => !v.archivos.some((a) => a.ruta === x.ruta)) : [];
  const finales = !!d?.enPc?.some((x) => /\.zip$/i.test(x.ruta));
  const zip = finales || v.archivos.some((a) => a.tipo === 'application/zip');
  // El ZIP, que es la entrega, va primero.
  const archivos = [...v.archivos].sort((a, b) => Number(b.tipo === 'application/zip') - Number(a.tipo === 'application/zip'));
  const borrar = (a: Archivo) => { if (confirm(`¿Borrar «${a.nombre}» de la web? El original sigue en el PC.`)) void hacer(() => api(`/archivos/${encodeURIComponent(a.id)}`, 'DELETE')); };

  const deOtra = vista && vista !== v.documento?.fase && vista !== d?.fase ? vivo?.fases.find((f) => f.nombre === vista && f.estado !== 'pendiente') : undefined;

  return (
    <article>
      <p><a href="#/proyectos">← Proyectos</a></p>
      <h1>{v.titulo}</h1>
      <p className="suave">{v.mia ? 'Tú' : estado.solicitudes.find((x) => x.id === id)?.persona ?? v.correo} · {v.estilo_nombre}</p>
      <div className="etapa-cab">{d && <Bloques grande estados={d.fases.map((f) => f.estado)} />}<b>{textoEstado(v, pc)}</b></div>
      {d && <LineaFases fases={d.fases.map((f) => ({ ...f, rondas: vivo?.fases.find((x) => x.nombre === f.nombre)?.rondas }))} vista={vista || d.fase} onVer={setVista} />}
      {v.orden && <p className="aviso">{ORDEN[v.orden]}: {pc ? 'el PC lo recibe en unos segundos.' : 'queda en cola hasta que se encienda el PC.'}</p>}
      {(fallo || error) && <p className="error" role="alert">{fallo || error}</p>}
      {v.aviso && <p className="error">{v.aviso}</p>}
      {roto && d.mensaje && <Fallo texto={d.mensaje} tarea />}

      {v.sin_espacio && <p className="aviso">Hay un vídeo que no cabe en la web. Se subirá solo cuando descargues y borres otros.</p>}
      {vivo && !vivo.trabajando && !bloqueado && ['listo', 'viejo', 'cerrado'].includes(vivo.editor) && <p><a className={`boton ${vivo.editor === 'cerrado' ? 'secundario' : ''}`} href={`#/p/${encodeURIComponent(vivo.proyecto.id)}/editor`}>✂ Editar el vídeo</a></p>}
      {vivo?.editorPorAplicar && !vivo.trabajando && <p className="aviso">Has cambiado cosas en el editor que esta prueba todavía no enseña. Ábrelo y pulsa «Listo» para verlas.</p>}
      {v.archivos.length > 0 && <section className="n-videos">
        {archivos.map((a) => a.estado === 'subiendo' ? <p key={a.id} className="suave">Subiendo {a.nombre} ({tamano(a.tam)})…</p> : (
          <figure key={a.id} className={a.tipo === 'application/zip' ? 'n-zip' : ''}>
            {a.tipo === 'application/zip' && <p>Todo en un ZIP: vídeo en alta definición, subtítulos, título, descripción y etiquetas de cada idioma.</p>}
            {zip && a.tipo.startsWith('video/') && !d?.enPc?.some((x) => x.ruta === a.ruta) && <p className="suave">Vista previa, no es la versión final.</p>}
            {a.tipo.startsWith('video/') ? <video controls playsInline preload="metadata" src={`/api/archivos/${encodeURIComponent(a.id)}`} />
              : a.tipo.startsWith('audio/') ? <audio controls preload="metadata" src={`/api/archivos/${encodeURIComponent(a.id)}`} />
              : a.tipo.startsWith('image/') ? <img src={`/api/archivos/${encodeURIComponent(a.id)}`} alt={a.nombre} /> : null}
            <figcaption><b>{a.nombre}</b> <span className="suave">{tamano(a.tam)}, {quedan(a.caduca)}</span></figcaption>
            <div className="acciones">
              <Guardar archivo={a} />
              <button className="borrar" disabled={ocupado} onClick={() => borrar(a)}>Borrar de la web</button>
            </div>
          </figure>
        ))}
      </section>}

      {enPc.length > 0 && <section className="n-enpc">
        <h2>{finales ? 'Vídeos finales' : 'Guardado en tu ordenador'}</h2>
        <p className="suave">Están guardados en tu ordenador. Trae los que quieras ver o descargar aquí: la copia se borra sola {finales ? 'al día siguiente' : 'a los 3 días'} y el original no se toca.</p>
        <ul className="n-lista">{enPc.map((x) => <li key={x.ruta}>
          <div className="n-info"><span>{enPc.some((y) => y !== x && nombreDe(y.ruta) === nombreDe(x.ruta)) ? x.ruta : nombreDe(x.ruta)}</span><span className="suave">{/\.zip$/i.test(x.ruta) ? 'Todo junto, con subtítulos y textos · ' : ''}{tamano(x.tam)}</span></div>
          <div className="n-acciones">{x.pedido ? <span className="aviso">{pc ? 'Subiendo desde tu ordenador…' : 'Llegará al encender tu ordenador'}</span>
            : <button className="secundario" disabled={bloqueado} onClick={() => hacer(() => api(`/solicitudes/${id}/orden`, 'POST', { tipo: 'traer', ruta: x.ruta }))}>Traer</button>}</div>
        </li>)}</ul>
      </section>}

      {espera && <section className="panel n-decidir">
        <h2>¿Seguimos?</h2>
        <button disabled={bloqueado} onClick={() => orden('aprobar')}>Aprobar y continuar</button>
        <label htmlFor="cambios">O escribe qué cambiar</label>
        <textarea id="cambios" rows={4} maxLength={5000} value={texto} onChange={(x) => setTexto(x.target.value)} placeholder="Ej.: el principio más corto y una voz más tranquila." />
        <button className="secundario" disabled={bloqueado || !texto.trim()} onClick={() => orden('cambios', texto)}>Pedir cambios</button>
      </section>}
      <div className="acciones">
        {roto && <button disabled={bloqueado} onClick={() => orden('reintentar')}>Reintentar</button>}
        {mando && d.trabajando && <button className="peligro" disabled={ocupado || v.orden === 'cancelar'} onClick={() => orden('cancelar')}>Cancelar esta fase</button>}
        {v.mia && v.propia && (v.estado === 'terminada' || espera) && d?.videos && !d.enPc && !v.archivos.length && !v.sin_espacio && <button className="secundario" disabled={bloqueado} onClick={() => orden('resubir')}>Volver a subir los vídeos</button>}
        {['terminada', 'anulada', 'error'].includes(v.estado) && <button className="borrar" disabled={ocupado} onClick={() => { if (confirm('¿Quitar este vídeo de la web, con sus archivos? Lo que haya en el PC no se toca.')) void hacer(async () => { await api(`/solicitudes/${id}`, 'DELETE'); location.hash = '#/proyectos'; }); }}>Quitar de la web</button>}
      </div>

      {deOtra && proyecto && estado.pc.encendido ? <DocumentoDeFase key={vista} proyecto={proyecto} ruta={deOtra.documento ?? 'entrada/RESUMEN.md'} titulo={deOtra.titulo} />
        : v.documento && <section><h2>{v.documento.titulo}</h2><div className="documento md" dangerouslySetInnerHTML={{ __html: html }} /></section>}
      {vivo && <PanelOpciones d={{ ...vivo, trabajando: vivo.trabajando || bloqueado }} recargar={() => void Promise.all([pedirVivo(), pedir()])} />}
      {vivo && vivo.eventos.length > 0 && <Chat ia={vivo.motor.nombre} eventos={vivo.eventos} trabajando={vivo.trabajando} />}
      {vivo?.proyecto.estado === 'terminado' && <p className="acciones">
        {([['largo', vivo.opciones.horizontal, 'vídeo'], ['short', vivo.opciones.vertical, 'Short']] as const).map(([f, hay, nombre]) => hay && <a key={f} className="boton" href={`#/publisher/publicar/${encodeURIComponent(vivo.proyecto.id)}/${f}`}>▲ Publicar {nombre} en YouTube</a>)}
      </p>}
      {proyecto && <p className="acciones">{estado.pc.encendido ? <button className="borrar" onClick={() => setBorrando(true)}>Borrar el proyecto</button> : <span className="suave">Para borrar este proyecto, tu ordenador tiene que estar encendido con Umbra abierta.</span>}</p>}
      {borrando && proyecto && <DialogoBorrar proyecto={{ id: proyecto, titulo: v.titulo }} onCerrar={() => setBorrando(false)} onBorrado={() => { void alCambiar(); location.hash = '#/proyectos'; }} />}
      <details className="documento"><summary>Lo que se pidió</summary><p className="n-origen">{v.origen}</p></details>
    </article>
  );
}
