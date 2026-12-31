import { useCallback, useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { Bloques } from '../componentes/Bloques';
import { FormularioClave, PasoSesion, useSesionIA } from '../componentes/MotorIA';
import { OpcionesEntregaEditor, camposOk, resumen, useCatalogo } from '../componentes/OpcionesEntrega';
import { VistaArchivo, VistaMedio, esMedio } from '../componentes/Medio';
import { PanelImagenes } from '../componentes/PanelImagenes';
import { aHtml, EN_PC } from '../lugar';
import { sonar } from '../sonido';
import { ICONO, TEXTO_ESTADO, type DetalleProyecto, type EstadoFase, type Evento, type Fase, type OpcionesEntrega } from '../tipos';

const archivo = (id: string, ruta: string, descargar = false) =>
  `/api/proyectos/${encodeURIComponent(id)}/archivo?ruta=${encodeURIComponent(ruta)}${descargar ? '&descargar=1' : ''}`;

export function PaginaProyecto({ id }: { id: string }) {
  const [d, setD] = useState<DetalleProyecto | null>(null);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [error, setError] = useState('');
  const [vista, setVista] = useState<string | null>(null);
  const temporizador = useRef<number>(0);

  const cargar = useCallback(() => api<DetalleProyecto>(`/api/proyectos/${id}`).then((x) => { setD(x); setError(''); }, (e) => setError(String(e))), [id]);
  const recargarPronto = useCallback(() => {
    clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(cargar, 250);
  }, [cargar]);

  useEffect(() => {
    let ultimo = 0;
    const sincronizar = () => api<DetalleProyecto>(`/api/proyectos/${id}`).then((x) => {
      setD(x);
      setEventos(x.eventos);
      setError('');
      ultimo = x.eventos.at(-1)?.id ?? 0;
    }, (e) => setError(e instanceof Error ? e.message : String(e)));
    sincronizar();
    // Si la plataforma se cerró y vuelve, se recupera el estado completo (EventSource se reconecta solo).
    window.addEventListener('plataforma-reconectada', sincronizar);
    const es = new EventSource(`/api/proyectos/${id}/eventos`);
    es.addEventListener('evento', (m) => {
      const ev: Evento = JSON.parse((m as MessageEvent).data);
      if (ev.id <= ultimo) return;
      ultimo = ev.id;
      setEventos((xs) => [...xs, ev].slice(-800));
      if (['fase', 'trabajo', 'terminado', 'resultado', 'documento', 'opciones'].includes(ev.tipo)) recargarPronto();
      // Sonidos: fase superada, espera de aprobación, error y final.
      if (ev.tipo === 'terminado') sonar('fanfarria');
      else if (ev.tipo === 'fase' && ev.datos.estado === 'hecha') sonar('fase');
      else if (ev.tipo === 'fase' && ev.datos.estado === 'esperando') sonar('espera');
      else if (ev.tipo === 'fase' && ['error', 'limite', 'sin_sesion'].includes(ev.datos.estado)) sonar('error');
    });
    return () => {
      es.close();
      window.removeEventListener('plataforma-reconectada', sincronizar);
    };
  }, [id, recargarPronto]);

  if (error && !d) return <p className="error">{error}</p>;
  if (!d) return <p>Cargando…</p>;
  const actual = d.fases.find((f) => f.nombre === d.proyecto.fase_actual) ?? d.fases[0];
  const seleccionada = d.fases.find((f) => f.nombre === vista) ?? actual;
  const ultima = d.fases.at(-1)!;

  return (
    <section>
      <p><a href="#/proyectos">← Proyectos</a></p>
      <h1>{d.proyecto.titulo}</h1>
      <p className="suave">
        {d.estiloNombre} · {d.proyecto.tipo_origen === 'link' ? <a href={d.proyecto.origen} target="_blank" rel="noreferrer">{d.proyecto.origen}</a> : d.proyecto.tipo_origen === 'idea' ? <span title={d.proyecto.origen}>idea: «{d.proyecto.origen.length > 120 ? `${d.proyecto.origen.slice(0, 120)}…` : d.proyecto.origen}»</span> : <code>{d.proyecto.origen || 'esperando archivo…'}</code>}
        {' · '}<code title="Carpeta del proyecto">{d.proyecto.carpeta}</code>
      </p>

      <div className="etapa-cab">
        <span>Fase <b>{d.fases.findIndex((f) => f.nombre === actual.nombre) + 1}/{d.fases.length}</b></span>
        <Bloques grande estados={d.fases.map((f) => f.estado)} />
        <span>{d.proyecto.estado === 'terminado' ? 'Terminado' : TEXTO_ESTADO[actual.estado]}</span>
      </div>
      <LineaFases fases={d.fases} vista={seleccionada.nombre} onVer={setVista} />

      {d.entrada === 'medio' && <PanelMedio d={d} recargar={cargar} />}
      <PanelOpciones d={d} recargar={cargar} />

      {d.proyecto.estado === 'terminado' && (
        <div className="panel ok">
          <h2>★ Terminado · entrega lista</h2>
          {ultima.entregables.filter((e) => e.existe).map((e) => (
            <p key={e.ruta}><a className="boton" href={archivo(id, e.ruta, true)}>⬇ Descargar {e.ruta.split('/').pop()}</a></p>
          ))}
          <p className="acciones">
            {([['largo', d.opciones.horizontal, 'vídeo'], ['short', d.opciones.vertical, 'Short']] as const).map(([f, hay, nombre]) => hay && <a key={f} className="boton" href={`#/publisher/publicar/${encodeURIComponent(id)}/${f}`}>▲ Publicar {nombre} en YouTube</a>)}
          </p>
        </div>
      )}

      <div className="columnas">
        <div>
          <PanelFase d={d} f={seleccionada} esActual={seleccionada.nombre === actual.nombre} recargar={cargar} />
        </div>
        <Chat ia={d.motor.nombre} eventos={eventos} trabajando={d.trabajando} />
      </div>
    </section>
  );
}

/** Las fases del vídeo; al pulsar una se ve lo suyo. */
export function LineaFases({ fases, vista, onVer }: { fases: { nombre: string; titulo: string; estado: EstadoFase; rondas?: number }[]; vista: string; onVer: (fase: string) => void }) {
  const lista = useRef<HTMLOListElement>(null);
  // En el celular no caben todas: se deja a la vista la elegida, sin mover el resto de la página.
  useEffect(() => { const l = lista.current, x = l?.querySelector<HTMLElement>('.sel'); if (l && x) l.scrollLeft = x.offsetLeft - (l.clientWidth - x.offsetWidth) / 2; }, [vista]);
  return (
    <ol className="linea" ref={lista}>
      {fases.map((f) => (
        <li key={f.nombre} className={`paso e-${f.estado} ${f.nombre === vista ? 'sel' : ''}`} role="button" tabIndex={0} aria-current={f.nombre === vista ? 'step' : undefined} onClick={() => onVer(f.nombre)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onVer(f.nombre); } }}>
          <span className="icono">{ICONO[f.estado]}</span>
          <span>{f.titulo}</span>
          <small>{TEXTO_ESTADO[f.estado]}{(f.rondas ?? 0) > 1 ? ` · ${f.rondas} rondas` : ''}</small>
        </li>
      ))}
    </ol>
  );
}

function PanelFase({ d, f, esActual, recargar }: { d: DetalleProyecto; f: Fase; esActual: boolean; recargar: () => Promise<unknown> | void }) {
  const id = d.proyecto.id;
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const accion = async (ruta: string, cuerpo?: unknown) => {
    setOcupado(true);
    setError('');
    try {
      await postJson(`/api/proyectos/${id}/${ruta}`, cuerpo ?? {});
      if (ruta === 'aprobar') sonar('ok');
      if (ruta === 'cambios') setTexto('');
      recargar();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); sonar('error'); }
    setOcupado(false);
  };
  const faltan = f.imagenes?.filter((x) => x.estado !== 'lista').length ?? 0;
  const problema = ['error', 'limite', 'interrumpida', 'sin_sesion'].includes(f.estado);
  const puedeCambios = esActual && f.nombre !== 'entrada' && (f.estado === 'esperando' || problema);
  // Mientras la fase trabaja, los vídeos pueden estar a medio escribir: se muestran al terminar.
  const videos = f.estado === 'en_curso' ? [] : f.entregables.filter((e) => e.existe && /\.(mp4|webm|mov)$/i.test(e.ruta));
  const otros = f.estado === 'en_curso' || f.imagenes ? [] : f.entregables.filter((e) => e.existe && !/\.(mp4|webm|mov|md)$/i.test(e.ruta));

  return (
    <div className="panel">
      <h2>{ICONO[f.estado]} {f.titulo} <small className="suave">{TEXTO_ESTADO[f.estado]}{f.modelo ? ` · ${d.motor.id === 'claude' ? f.modelo : d.motor.nombre}` : ''}</small></h2>
      {f.mensaje && <p className={problema ? 'error' : 'suave'}>{f.mensaje}</p>}
      {f.estado === 'sin_sesion' && esActual && <ReconectarYSeguir motor={d.motor.id} onConectado={() => accion('reintentar')} />}
      {EN_PC && f.nombre === 'entrada' && esActual && d.puedeSubir && <PrepararGemini falta={d.faltaGemini ?? null} recargar={recargar} />}
      {f.estado === 'limite' && <p className="aviso">Nada se pierde: cuando se libere el límite de tu cuenta, pulsa «Reintentar» y {d.motor.nombre} continuará en la misma conversación.</p>}

      {f.nombre === 'entrada' && f.estado === 'hecha' && (
        <>
          {d.entrada === 'medio'
            ? <img className="hoja" src={`${archivo(id, 'entrada/vista.jpg')}&v=${encodeURIComponent(d.proyecto.origen + (d.fases[1]?.actualizado ?? ''))}`} alt="Imagen o primer fotograma del clip" />
            : d.proyecto.tipo_origen === 'idea' ? <Documento id={id} ruta="entrada/idea.md" />
            : d.sinFotogramas ? <Documento id={id} ruta="entrada/escenas.md" />
            : <img className="hoja" src={archivo(id, 'entrada/hoja_fotogramas.jpg')} alt="Fotogramas del vídeo de referencia" />}
          <Documento id={id} ruta="entrada/RESUMEN.md" />
        </>
      )}
      {f.documento && f.estado !== 'pendiente' && <Documento id={id} ruta={f.documento} clave={`${f.rondas}-${f.estado}`} />}
      {f.imagenes && f.estado !== 'en_curso' && <PanelImagenes key={f.nombre} d={d} f={f} archivo={(ruta, descargar) => archivo(id, ruta, descargar)} recargar={recargar} />}
      {videos.length > 0 && (
        <div className="videos">
          {videos.map((v) => (
            <figure key={v.ruta}>
              <video controls preload="metadata" src={`${archivo(id, v.ruta)}&v=${encodeURIComponent(f.actualizado ?? '')}`} />
              <figcaption>{v.ruta}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {f.nombre === 'prueba' && ['listo', 'viejo', 'cerrado'].includes(d.editor) && f.estado !== 'en_curso' && <p><a className={`boton ${d.editor === 'cerrado' ? 'secundario' : ''}`} href={`#/p/${encodeURIComponent(id)}/editor`}>✂ Editar el vídeo</a></p>}
      {f.nombre === 'prueba' && d.editorPorAplicar && !d.trabajando && <p className="aviso">Has cambiado cosas en el editor que esta prueba todavía no enseña. Si apruebas, la entrega las llevará. Para verlas antes, abre el editor y pulsa «Listo».</p>}
      {otros.map((e) => <p key={e.ruta}><a href={archivo(id, e.ruta, true)}>⬇ {e.ruta}</a></p>)}

      {esActual && (
        <div className="acciones">
          {f.estado === 'esperando' && <button disabled={ocupado || faltan > 0} title={faltan ? 'Sube todas las imágenes para continuar' : ''} onClick={() => accion('aprobar')}>{!f.imagenes ? '✔ Aprobar y seguir' : faltan ? `Continuar (faltan ${faltan})` : '✔ Continuar'}</button>}
          {problema && <button disabled={ocupado} onClick={() => accion('reintentar')}>↻ Reintentar</button>}
          {EN_PC && f.nombre === 'entrada' && d.puedeSubir && <SubirVideo id={id} desactivado={ocupado} recargar={recargar} />}
          {EN_PC && f.nombre === 'entrada' && d.puedeSubir && d.entrada !== 'medio' && <PegarTranscripcion d={d} desactivado={ocupado} recargar={recargar} />}
          {f.estado === 'en_curso' && <button className="peligro" disabled={ocupado} onClick={() => confirm('¿Cancelar lo que está haciendo esta fase?') && accion('cancelar')}>■ Cancelar</button>}
          {puedeCambios && (
            <div className="cambios">
              <textarea rows={4} value={texto} placeholder={f.imagenes && f.estado === 'esperando' ? 'Pide otra imagen o que cambie un prompt (las ya subidas se conservan)…' : f.estado === 'esperando' ? 'Responde a las preguntas o describe los cambios que quieres…' : 'Indica a la IA cómo corregirlo (recibe también el error)…'} onChange={(e) => setTexto(e.target.value)} />
              <button className="secundario" disabled={ocupado || !texto.trim()} onClick={() => accion('cambios', { texto })}>✎ Pedir cambios</button>
            </div>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      )}
    </div>
  );
}

/** Lo que falta para que Gemini vea por su enlace un vídeo que YouTube no deja bajar. */
function PrepararGemini({ falta, recargar }: { falta: 'programa' | 'clave' | null; recargar: () => Promise<unknown> | void }) {
  const [instalando, setInstalando] = useState(false);
  const [preparado, setPreparado] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (falta) setPreparado(true); }, [falta]);
  // Mientras se instala en su ventana, se mira si ya está.
  useEffect(() => {
    if (!instalando || falta !== 'programa') return;
    const t = setInterval(() => void recargar(), 3000);
    return () => clearInterval(t);
  }, [instalando, falta]);
  const instalar = async () => { setError(''); try { await postJson('/api/tendencias/gemini/instalar', {}); setInstalando(true); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } };
  if (!falta) return preparado ? <p className="aviso">Gemini ya está listo. Pulsa «Reintentar» para que vea el vídeo.</p> : null;
  return (
    <div className="preparar">
      {falta === 'programa' ? <>
        <p>Para que Gemini vea el vídeo falta <b>gemini-api</b>, el programa oficial de Google. Se abrirá una ventana que lo descarga (7 MB) y lo instala.</p>
        <button type="button" className="secundario" onClick={() => void instalar()}>{instalando ? 'Abrir otra vez la ventana' : 'Instalar gemini-api'}</button>
        {instalando && <p className="aviso">Esperando a que termine la instalación… Se detecta sola.</p>}
      </> : <FormularioClave url="https://aistudio.google.com/app/apikey" onGuardada={() => void recargar()} />}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

/** Otra salida si no se puede leer el vídeo del enlace: pegar lo que dice, copiado de su página. */
function PegarTranscripcion({ d, desactivado, recargar }: { d: DetalleProyecto; desactivado: boolean; recargar: () => Promise<unknown> | void }) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  async function seguir() {
    setEnviando(true);
    setError('');
    try {
      await postJson(`/api/proyectos/${d.proyecto.id}/transcripcion`, { texto });
      sonar('ok');
      await recargar();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); sonar('error'); }
    setEnviando(false);
  }
  return (
    <div className="cambios">
      <label htmlFor="transcripcion"><b>O pega la transcripción</b></label>
      <p className="suave">{/youtu\.?be/i.test(d.proyecto.origen) && <><a href={d.proyecto.origen} target="_blank" rel="noreferrer">Abre el vídeo</a>, despliega la descripción, pulsa «Mostrar transcripción», copia el texto y pégalo aquí. </>}La IA sabrá lo que dice el vídeo, pero no cómo se ve.</p>
      <textarea id="transcripcion" rows={6} value={texto} placeholder={'0:00\nTexto del vídeo…'} onChange={(e) => setTexto(e.target.value)} />
      <button className="secundario" disabled={desactivado || enviando || !texto.trim()} onClick={() => void seguir()}>{enviando ? 'Guardando…' : '✔ Seguir con este texto'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

/** Cuando no se puede leer el vídeo del enlace: se sube el archivo y el proyecto sigue, sin crear otro. */
function SubirVideo({ id, desactivado, recargar }: { id: string; desactivado: boolean; recargar: () => Promise<unknown> | void }) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  async function subir(f: File) {
    setSubiendo(true);
    setError('');
    try {
      await api(`/api/proyectos/${id}/archivo`, { method: 'PUT', body: f, headers: { 'x-nombre': encodeURIComponent(f.name) } });
      sonar('ok');
      await recargar();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); sonar('error'); }
    setSubiendo(false);
  }
  return (
    <>
      <input ref={input} type="file" accept="video/*,.mkv" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void subir(f); }} />
      <button className="secundario" disabled={desactivado || subiendo} onClick={() => input.current?.click()}>{subiendo ? 'Subiendo…' : '⬆ Subir el vídeo'}</button>
      {error && <p className="error">{error}</p>}
    </>
  );
}

/** Imagen o clip que usa el vídeo, a la vista, con la opción de cambiarlo hasta aprobar la prueba (sin gastar tokens). */
function PanelMedio({ d, recargar }: { d: DetalleProyecto; recargar: () => void }) {
  const [nuevo, setNuevo] = useState<File | null>(null);
  const [valido, setValido] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(() => Date.now());
  const input = useRef<HTMLInputElement>(null);
  const cerrar = () => { setNuevo(null); if (input.current) input.current.value = ''; };
  async function guardar() {
    if (!nuevo) return;
    setOcupado(true);
    setError('');
    try {
      await api(`/api/proyectos/${d.proyecto.id}/medio`, { method: 'PUT', body: nuevo, headers: { 'x-nombre': encodeURIComponent(nuevo.name) } });
      sonar('ok');
      cerrar();
      setVersion(Date.now());
      recargar();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); sonar('error'); }
    setOcupado(false);
  }
  return (
    <div className="panel">
      <h3>Imagen o clip del vídeo</h3>
      {nuevo ? <VistaArchivo archivo={nuevo} onValido={setValido} />
        : d.medio ? <VistaMedio src={`${archivo(d.proyecto.id, d.medio)}&v=${version}`} nombre={d.medio} />
          : <p className="suave">Todavía no hay archivo.</p>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,video/*" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        if (!esMedio(f)) { setError('Usa una imagen JPG, PNG o WebP, o un clip MP4, MOV o WebM'); return; }
        setError(''); setValido(true); setNuevo(f);
      }} />
      {nuevo ? (
        <>
          <p className="aviso">Se rehace el bucle de vídeo con este archivo, sin gastar tokens. La mezcla y el título no cambian: si ya no encajan, usa «Pedir cambios».</p>
          <p className="acciones">
            <button disabled={ocupado || d.trabajando || !valido} onClick={guardar}>{ocupado ? 'Subiendo…' : '✔ Usar este'}</button>{' '}
            <button className="secundario" disabled={ocupado} onClick={() => { cerrar(); setError(''); }}>Cancelar</button>
          </p>
        </>
      ) : d.opcionesEditables
        ? <p><button className="secundario" disabled={d.trabajando} title={d.trabajando ? 'Espera a que termine la fase' : ''} onClick={() => input.current?.click()}>✎ Cambiar imagen o clip</button></p>
        : <p className="suave">{d.opcionesMotivo}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

/** Idioma, voz, formatos e idiomas adicionales del proyecto: se pueden cambiar hasta aprobar la prueba. */
export function PanelOpciones({ d, recargar }: { d: DetalleProyecto; recargar: () => void }) {
  const cat = useCatalogo();
  const [editando, setEditando] = useState<OpcionesEntrega | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const actual = d.fases.find((f) => f.nombre === d.proyecto.fase_actual);
  // si la fase actual ya pasó por la IA (o es solo local) y espera, se rehace con las nuevas opciones
  const rehace = actual && actual.nombre !== 'entrada' && ['esperando', 'error', 'interrumpida'].includes(actual.estado) && (!actual.modelo || actual.rondas > 0) ? actual : null;
  async function guardar() {
    if (!editando) return;
    if (rehace && !confirm(rehace.modelo ? `Al guardar, la IA rehará la fase «${rehace.titulo}» con las nuevas opciones (gasta uso de tu cuenta). ¿Seguir?` : `Al guardar se repetirá «${rehace.titulo}» con las nuevas opciones. ¿Seguir?`)) return;
    setOcupado(true);
    setError('');
    try {
      await api(`/api/proyectos/${d.proyecto.id}/opciones`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(editando) });
      sonar('ok');
      setEditando(null);
      recargar();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); sonar('error'); }
    setOcupado(false);
  }
  return (
    <div className="panel opciones-panel">
      <h3>{d.narrador ? 'Idioma y formatos' : 'Opciones del vídeo'} <small className="suave">{resumen(d.opciones, cat, d.narrador, d.campos)}</small></h3>
      {!editando && (d.opcionesEditables
        ? <button className="secundario" disabled={d.trabajando} title={d.trabajando ? 'Espera a que termine la fase' : ''} onClick={() => setEditando(d.opciones)}>✎ Cambiar</button>
        : <p className="suave">{d.opcionesMotivo}</p>)}
      {editando && (
        <>
          <OpcionesEntregaEditor valor={editando} onChange={setEditando} formatos={d.formatos} desactivado={ocupado} narrador={d.narrador} campos={d.campos} />
          {rehace && <p className="aviso">Al guardar se rehará «{rehace.titulo}» con lo nuevo.</p>}
          <p className="acciones">
            <button disabled={ocupado || d.trabajando || (!editando.horizontal && !editando.vertical) || !camposOk(editando, d.campos)} onClick={guardar}>✔ Guardar</button>{' '}
            <button className="secundario" disabled={ocupado} onClick={() => { setEditando(null); setError(''); }}>Cancelar</button>
          </p>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function Documento({ id, ruta, clave }: { id: string; ruta: string; clave?: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    fetch(archivo(id, ruta)).then(async (r) => setHtml(r.ok ? aHtml(await r.text()) : null));
  }, [id, ruta, clave]);
  if (html === null) return null;
  return (
    <details className="documento" open>
      <summary>▤ {ruta} <a href={archivo(id, ruta, true)} onClick={(e) => e.stopPropagation()}>descargar</a></summary>
      <div className="md" dangerouslySetInnerHTML={{ __html: html }} />
    </details>
  );
}

export function Chat({ ia, eventos, trabajando }: { ia: string; eventos: Evento[]; trabajando: boolean }) {
  const caja = useRef<HTMLDivElement>(null);
  const [verHerramientas, setVerHerramientas] = useState(true);
  useEffect(() => {
    const c = caja.current;
    if (c && c.scrollHeight - c.scrollTop - c.clientHeight < 200) c.scrollTop = c.scrollHeight;
  }, [eventos]);
  // El progreso de un mismo comando se queda solo con la última línea.
  const visibles = eventos.filter((e, i) => !(e.tipo === 'progreso' && eventos[i + 1]?.tipo === 'progreso' && eventos[i + 1].datos.comando === e.datos.comando && e.datos.comando));
  return (
    <aside className="chat">
      <div className="chat-cab">
        <b>Progreso</b> {trabajando && <span className="pulso">● trabajando</span>}
        <label className="suave"><input type="checkbox" checked={verHerramientas} onChange={(e) => setVerHerramientas(e.target.checked)} /> herramientas</label>
      </div>
      <div className="chat-cuerpo" ref={caja}>
        {visibles.map((e) => <Linea key={e.id} ia={ia} e={e} verHerramientas={verHerramientas} />)}
      </div>
    </aside>
  );
}

function Linea({ ia, e, verHerramientas }: { ia: string; e: Evento; verHerramientas: boolean }) {
  const hora = new Date(e.ts).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  const x = e.datos;
  switch (e.tipo) {
    case 'claude':
      if (x.tipo === 'texto') return <div className="msg claude"><div className="md" dangerouslySetInnerHTML={{ __html: aHtml(x.texto as string) }} /></div>;
      if (x.tipo === 'herramienta') return verHerramientas ? <div className="msg herr">» {x.nombre} <code>{x.detalle}</code></div> : null;
      if (x.tipo === 'inicio') return <div className="msg sis">{hora} · {x.ia ?? ia}{x.modelo ? ` (${x.modelo})` : ''} empieza</div>;
      return <div className="msg sis">{x.texto}</div>;
    case 'usuario': return <div className="msg usuario">{x.texto}</div>;
    case 'fase': return <div className="msg sis">{hora} · {e.fase}: {TEXTO_ESTADO[x.estado] ?? x.estado}</div>;
    case 'progreso': return <div className="msg prog">{x.comando ? <code>{x.comando}</code> : null} {x.texto}</div>;
    case 'trabajo': return <div className={`msg trab t-${x.estado}`}>{x.estado === 'cola' ? '…' : x.estado === 'ok' ? '✔' : '✖'} <code>{x.nombre}</code>{x.estado === 'error' && x.resumen ? <pre>{x.resumen}</pre> : null}</div>;
    case 'resultado': return <div className={`msg sis ${x.ok ? '' : 'error'}`}>{hora} · {x.ia ?? ia} terminó{x.duracionMs ? ` en ${Math.round(x.duracionMs / 1000)} s` : ''}{x.turnos ? `, ${x.turnos} turnos` : ''}{x.ok ? '' : `: ${x.texto}`}</div>;
    case 'terminado': return <div className="msg ok">★ {x.texto}</div>;
    case 'aviso': return <div className="msg sis">{x.texto}</div>;
    case 'opciones': return <div className="msg usuario"><pre>{x.texto}</pre></div>;
    default: return null;
  }
}

/** Fase parada por falta de sesión: botón para iniciar sesión y, en cuanto hay sesión, reintenta sola. */
function ReconectarYSeguir({ motor, onConectado }: { motor: string; onConectado: () => void }) {
  const sesion = useSesionIA(motor);
  const hecho = useRef(false);
  useEffect(() => {
    if (sesion.estado?.sesion && !hecho.current) {
      hecho.current = true;
      onConectado();
    }
  }, [sesion.estado?.sesion]);
  return <PasoSesion sesion={sesion} />;
}
