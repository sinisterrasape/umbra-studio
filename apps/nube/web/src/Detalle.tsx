import { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { Bloques } from '../../../web/src/componentes/Bloques';
import { api, quedan, tamano, useSondeo, type Archivo, type Estado, type VideoCompleto } from './api';
import { Guardar } from './Guardar';
import { textoEstado } from './Lista';

const ORDEN: Record<string, string> = { crear: 'Empezar el vídeo', aprobar: 'Aprobar', cambios: 'Pedir cambios', reintentar: 'Reintentar', cancelar: 'Cancelar', resubir: 'Volver a subir los vídeos', traer: 'Traer el vídeo' };

const nombreDe = (ruta: string) => ruta.split(/[\\/]/).pop()!;

export function Detalle({ id, estado, alCambiar }: { id: string; estado: Estado; alCambiar: () => Promise<void> }) {
  const { dato: v, error, pedir } = useSondeo<VideoCompleto>(`/solicitudes/${id}`, 6000);
  const [texto, setTexto] = useState('');
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // El documento lo escribe Claude a partir de textos de internet: se limpia antes de mostrarlo.
  const html = useMemo(() => (v?.documento ? DOMPurify.sanitize(marked.parse(v.documento.texto, { async: false }), { FORBID_TAGS: ['img', 'style', 'form', 'input', 'video', 'audio'] }) : ''), [v?.documento?.texto]);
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
  const borrar = (a: Archivo) => { if (confirm(`¿Borrar «${a.nombre}» de la web? El original sigue en el PC.`)) void hacer(() => api(`/archivos/${a.id}`, 'DELETE')); };

  return (
    <article>
      <p><a href="#/">← Vídeos</a></p>
      <h1>{v.titulo}</h1>
      <p className="suave">{v.mia ? 'Tú' : estado.solicitudes.find((x) => x.id === id)?.persona ?? v.correo} · {v.estilo_nombre}</p>
      <div className="etapa-cab">{d && <Bloques grande estados={d.fases.map((f) => f.estado)} />}<b>{textoEstado(v, pc)}</b></div>
      {v.orden && <p className="aviso">{ORDEN[v.orden]}: {pc ? 'el PC lo recibe en unos segundos.' : 'queda en cola hasta que se encienda el PC.'}</p>}
      {(fallo || error) && <p className="error" role="alert">{fallo || error}</p>}
      {v.aviso && <p className="error">{v.aviso}</p>}
      {roto && d.mensaje && <pre className="error n-mensaje">{d.mensaje}</pre>}

      {v.sin_espacio && <p className="aviso">Hay un vídeo que no cabe en la web. Se subirá solo cuando descargues y borres otros.</p>}
      {v.archivos.length > 0 && <section className="n-videos">
        {archivos.map((a) => a.estado === 'subiendo' ? <p key={a.id} className="suave">Subiendo {a.nombre} ({tamano(a.tam)})…</p> : (
          <figure key={a.id} className={a.tipo === 'application/zip' ? 'n-zip' : ''}>
            {a.tipo === 'application/zip' && <p>Todo en un ZIP: vídeo en alta definición, subtítulos, título, descripción y etiquetas de cada idioma.</p>}
            {zip && a.tipo.startsWith('video/') && !d?.enPc?.some((x) => x.ruta === a.ruta) && <p className="suave">Vista previa, no es la versión final.</p>}
            {a.tipo.startsWith('video/') ? <video controls playsInline preload="metadata" src={`/api/archivos/${a.id}`} />
              : a.tipo.startsWith('audio/') ? <audio controls preload="metadata" src={`/api/archivos/${a.id}`} />
              : a.tipo.startsWith('image/') ? <img src={`/api/archivos/${a.id}`} alt={a.nombre} /> : null}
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
        {['terminada', 'anulada', 'error'].includes(v.estado) && <button className="borrar" disabled={ocupado} onClick={() => { if (confirm('¿Quitar este vídeo de la web, con sus archivos? Lo que haya en el PC no se toca.')) void hacer(async () => { await api(`/solicitudes/${id}`, 'DELETE'); location.hash = '#/'; }); }}>Quitar de la web</button>}
      </div>

      {v.documento && <section><h2>{v.documento.titulo}</h2><div className="documento md" dangerouslySetInnerHTML={{ __html: html }} /></section>}
      <details className="documento"><summary>Lo que se pidió</summary><p className="n-origen">{v.origen}</p></details>
    </article>
  );
}
