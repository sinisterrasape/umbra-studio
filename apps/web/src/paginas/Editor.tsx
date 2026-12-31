import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../editor/editor.css';
import { cambiarSub, clipsDe, duracionDe, entre, misma, reloj as hora, subsDe, aspecto, enMontado, enOriginal, LIENZO, type Eleccion, type EstiloSub } from '../editor/modelo';
import { Marcador, retrato, zonaDe, type Marca, type Util } from '../editor/Marcador';
import { dividir, moverClip, PanelClip, quitarClip, recortarClip } from '../editor/PanelClip';
import { PanelIA } from '../editor/PanelIA';
import { cambiarEncima, PanelEncima, Poner, quitarEncima } from '../editor/PanelEncima';
import { PanelSub } from '../editor/PanelSub';
import { Pistas, type Acciones } from '../editor/Pistas';
import { Buscador, nuevaMusica, nuevoEfecto, PanelEfecto, PanelMusica, PanelVoz, ponerEfecto, ponerMusica, quitarMusica, usarSonidos, VolumenVoz } from '../editor/Sonidos';
import { useEdicion, type Uso } from '../editor/usarEdicion';
import { Visor, type Reloj } from '../editor/Visor';
import { useImagenes, useMedio } from '../lugar';
import { sonar } from '../sonido';
import { Fallo } from '../componentes/Fallo';

/** Editor del vídeo de prueba: visor, pistas y panel de lo elegido. */
export function PaginaEditor({ id }: { id: string }) {
  const u = useEdicion(id), volver = `#/p/${encodeURIComponent(id)}`;
  useEffect(() => { document.documentElement.classList.add('con-editor'); return () => document.documentElement.classList.remove('con-editor'); }, []);
  const d = u.d;
  if (!d) return <Puerta volver={volver}>{u.error ? <Fallo texto={u.error} /> : <p>Cargando…</p>}</Puerta>;
  if (d.situacion === 'listo' && u.montaje && d.formatos.some((f) => f.formato === u.formato)) return <Mesa key={u.formato} id={id} u={u} volver={volver} />;
  const problema = !!d.fase && ['error', 'interrumpida', 'limite', 'sin_sesion'].includes(d.fase.estado);
  return (
    <Puerta volver={volver}>
      <h1>{d.titulo}</h1>
      {d.situacion === 'no' ? <p>Los vídeos de este estilo todavía no se pueden editar aquí. Pide los cambios a la IA desde la página del vídeo.</p>
        : d.trabajando ? <><p className="ed-girando">Preparando el vídeo para editarlo…</p><p className="suave">{d.fase?.mensaje}</p></>
        : d.situacion === 'sin_prueba' ? <p>Todavía no hay vídeo de prueba. Cuando esté hecho, podrás editarlo aquí.</p>
        : d.tarea ? <p className="ed-girando">Preparando el vídeo para editarlo…</p>
        : <>
          {d.fallo && <Fallo texto={d.fallo} tarea />}
          <p>{d.situacion === 'cerrado' ? 'Este vídeo ya está aprobado. Puedes volver a abrirlo para editarlo; al aprobarlo otra vez se fabrica de nuevo la entrega.' : 'Este vídeo se hizo antes de que existiera el editor. Hay que prepararlo una vez, sin gastar IA: tarda unos minutos.'}</p>
          {problema && <><Fallo texto={d.fase!.mensaje ?? ''} /><p><a href={volver}>Ver las soluciones en la página del vídeo</a></p></>}
          <button onClick={async () => { if (d.situacion === 'cerrado') await u.pedir('reabrir'); await u.pedir('actualizar'); }}>{d.situacion === 'cerrado' ? 'Volver a editar' : 'Preparar para editar'}</button>
        </>}
      {u.error && <Fallo texto={u.error} />}
    </Puerta>
  );
}
const Puerta = ({ volver, children }: { volver: string; children: React.ReactNode }) => <div className="editor puerta"><div className="panel"><p><a href={volver}>← Volver al vídeo</a></p>{children}</div></div>;

function Mesa({ id, u, volver }: { id: string; u: Uso; volver: string }) {
  const d = u.d!, f = d.formatos.find((x) => x.formato === u.formato)!, b = f.base, m = u.montaje!, clips = useMemo(() => clipsDe(m, b), [m.clips, b]), dur = duracionDe(clips);
  const reloj = useRef<Reloj>({ t: 0, oir: new Set() }).current, audio = useRef<HTMLAudioElement>(null), texto = useRef<HTMLSpanElement>(null);
  const [sonando, setSonando] = useState(false), [eleccion, elegir] = useState<Eleccion>(null), [zoom, setZoom] = useState(1), [todos, setTodos] = useState(true), [saliendo, setSaliendo] = useState(false);
  const [conIA, setConIA] = useState(() => d.notas.some((n) => n.estado !== 'pendiente')), [rango, setRango] = useState<[number, number]>([0, 0]), [util, setUtil] = useState<Util>('recuadro'), [marcas, setMarcas] = useState<Marca[]>([]), [verAntes, setVerAntes] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null), [W, H] = LIENZO[b.formato], hechas = d.notas.filter((n) => n.estado === 'hecha').length;
  const dir = `out/edicion/${b.formato}`, imagen = useMedio(id, `${dir}/imagen.mp4`, f.version.imagen), antes = useMedio(id, f.hayAntes && conIA && verAntes ? `${dir}/antes.mp4` : null, f.version.antes), visto = conIA && verAntes && f.hayAntes ? antes : imagen;
  const sonido = useMedio(id, `${dir}/sonido.m4a`, f.version.sonido), voz = useMedio(id, b.narrado ? `${dir}/voz.m4a` : null, f.version.voz, false), imagenDe = useImagenes(id, (m.encima ?? []).flatMap((x) => (x.archivo ? [x.archivo] : [])));
  const subs = useMemo(() => subsDe(m, b), [m, b]), { lista: sonidos, cargar: recargar } = usarSonidos(u.ruta);
  const [busca, setBusca] = useState<{ tipo: 'musica' | 'efecto'; n?: number } | null>(null);
  useEffect(() => setBusca(null), [eleccion, conIA]);

  const ir = useCallback((t: number) => {
    reloj.t = entre(t, 0, Math.max(0, dur - 0.02)); const a = audio.current; if (a && Math.abs(a.currentTime - reloj.t) > 0.01) a.currentTime = reloj.t;
    if (texto.current) texto.current.textContent = hora(reloj.t);
    reloj.oir.forEach((x) => x());
  }, [dur, reloj]);
  useEffect(() => { if (reloj.t > dur - 0.02) ir(dur - 0.02); }, [dur, ir, reloj]);
  // El sonido lleva el tiempo: la imagen lo sigue.
  useEffect(() => {
    const a = audio.current!; if (!sonando) { a.pause(); reloj.oir.forEach((x) => x()); return; }
    if (reloj.t > dur - 0.1) ir(0);
    let marca = 0, antes = performance.now(); a.currentTime = reloj.t; void a.play().catch(() => {});
    const paso = (ahora: number) => {
      // Si la mezcla se está cambiando (o es más corta que el montaje), el reloj sigue solo.
      const anda = !a.paused && !a.ended && a.readyState > 2; reloj.t = anda ? a.currentTime : reloj.t + (ahora - antes) / 1000; antes = ahora;
      if (reloj.t >= dur - 0.02) { reloj.t = dur - 0.02; setSonando(false); }
      if (texto.current) texto.current.textContent = hora(reloj.t);
      reloj.oir.forEach((x) => x()); marca = requestAnimationFrame(paso);
    };
    marca = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(marca);
  }, [sonando, dur, ir, reloj]);
  // Mezcla nueva: sigue por donde iba.
  useEffect(() => { const a = audio.current!, f = () => { a.currentTime = reloj.t; if (sonando) void a.play().catch(() => {}); }; a.addEventListener('loadedmetadata', f, { once: true }); return () => a.removeEventListener('loadedmetadata', f); }, [sonido]);

  // Al empezar a pedir, el trozo es la frase que suena (o dos segundos alrededor).
  const abrirIA = (si: boolean) => {
    setConIA(si); elegir(null); setVerAntes(false); setMarcas([]); if (si) { setSonando(false); trozo(); }
  };
  const marcar = (v: Marca[]) => { const { s } = enOriginal(clips, reloj.t); if (!marcas.length && (s < rango[0] || s > rango[1])) trozo(); setMarcas(v); };
  const trozo = () => {
    const { s } = enOriginal(clips, reloj.t), l = b.lineas.find((x) => x.inicio <= s && s < x.fin + 0.3);
    setRango(l ? [l.inicio, Math.min(b.duracion, l.fin)] : [Math.max(0, Math.min(s, b.duracion - 2) - 0.5), Math.min(b.duracion, Math.max(0, s - 0.5) + 2)]);
  };
  useEffect(() => { if (conIA && !rango[1]) abrirIA(true); }, []);
  useEffect(() => { if (hechas) { setConIA(true); setMarcas([]); } }, [hechas]);

  const quitar = useCallback(() => {
    if (!eleccion) return;
    if (eleccion.que === 'voz' || eleccion.que === 'clip' && b.cortes === false) return;
    if (eleccion.que === 'sub') u.cambiar((q) => ({ ...q, subtitulos: subsDe(q, b).filter((_, i) => i !== eleccion.n) }));
    else if (eleccion.que === 'musica') u.cambiar((q) => quitarMusica(q, b, eleccion.n));
    else if (eleccion.que === 'efecto') u.cambiar((q) => ponerEfecto(q, eleccion.id, { quitar: true }));
    else if (eleccion.que === 'clip') { if (clips.length < 2) return; u.cambiar((q) => quitarClip(q, b, eleccion.n)); }
    else if (eleccion.que === 'encima') u.cambiar((q) => quitarEncima(q, eleccion.id));
    else return;
    elegir(null);
  }, [eleccion, u.cambiar, b, clips]);
  const cortar = useCallback(() => { if (b.cortes === false) return; const r = dividir(m, b, reloj.t); if (!r) return u.setError('Pon la aguja dentro de un trozo, no en su borde, para dividirlo'); u.setError(''); u.cambiar(() => r.m); elegir({ que: 'clip', n: r.n }); }, [m, b, u.cambiar, u.setError, reloj]);
  const salir = async () => { setSonando(false); setSaliendo(true); const bien = await u.terminar(); setSaliendo(false); if (bien) { sonar('ok'); location.hash = volver.slice(1); } else sonar('error'); };

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if ((e.target as Element).matches?.('input:not([type=range]):not([type=checkbox]), textarea, select') || saliendo) return;
      const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (c && k === 'z' && !e.shiftKey) u.deshacer(); else if (c && (k === 'y' || (k === 'z' && e.shiftKey))) u.rehacer();
      else if (c || e.altKey) return;
      else if (k === ' ') { (document.activeElement as HTMLElement | null)?.blur(); setSonando((x) => !x); } else if (k === 'delete' || k === 'backspace') quitar(); else if (k === 's' && !conIA) cortar();
      else if (k === 'arrowleft' || k === 'arrowright') ir(reloj.t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / b.fps)); else if (k === 'home') ir(0); else if (k === 'end') ir(dur);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t);
  }, [u.deshacer, u.rehacer, quitar, cortar, conIA, ir, b.fps, dur, reloj, saliendo]);

  const hacer = useMemo<Acciones>(() => ({
    sub: (n, inicio, fin) => u.cambiar((q) => cambiarSub(q, b, n, { inicio, fin }), `sub-${n}`),
    musica: (n, ini, fin) => u.cambiar((q) => ponerMusica(q, b, n, { ini, fin }), `mus-${n}`), efecto: (i, t) => u.cambiar((q) => ponerEfecto(q, i, { t }), `ef-${i}`),
    encima: (i, inicio, fin) => u.cambiar((q) => cambiarEncima(q, i, { inicio, fin }), `enc-${i}`),
    ...(b.cortes !== false && { recortar: (n: number, de: number, a: number) => u.cambiar((q) => recortarClip(q, b, n, de, a), `clip-${n}`), reordenar: (n: number, a: number) => { u.cambiar((q) => moverClip(q, b, n, a)); elegir({ que: 'clip', n: a }); } }),
    ...(conIA && { rango: (a, z) => setRango([a, z]) }),
  }), [u.cambiar, b, conIA]);
  const moverSub = (n: number, e: EstiloSub) => u.cambiar((q) => aspecto(q, b, n, e, todos), `mover-${n}`);
  const abrir = (x: typeof busca) => { setSonando(false); setBusca(x); };
  /** Lo elegido en el buscador: cambia la música que se está mirando o entra donde está la aguja. */
  const suena = (sonido: string) => {
    if (busca!.n !== undefined) u.cambiar((q) => ponerMusica(q, b, busca!.n!, { id: sonido }));
    else if (busca!.tipo === 'musica') { const r = nuevaMusica(m, b, reloj.t, sonido); u.cambiar(() => r.m); elegir({ que: 'musica', n: r.n }); }
    else { const r = nuevoEfecto(m, Math.min(b.duracion - 0.1, enOriginal(clips, reloj.t).s), sonido); u.cambiar(() => r.m); elegir({ que: 'efecto', id: r.id }); }
    setBusca(null);
  };
  const vacio = <>
    <h3>Edita lo que quieras</h3><p className="suave ed-nota">Pulsa algo en el vídeo o en las pistas para cambiarlo. Todo se guarda solo y siempre puedes deshacer.</p>
    <h3>Añadir donde está la aguja</h3>
    <div className="ed-poner"><button className="secundario" onClick={() => abrir({ tipo: 'musica' })}>♪ Música</button><button className="secundario" onClick={() => abrir({ tipo: 'efecto' })}>Efecto</button>
      <Poner u={u} b={b} s={() => enOriginal(clips, reloj.t).s} alPoner={(e) => { setSonando(false); u.cambiar((q) => ({ ...q, encima: [...(q.encima ?? []), e] })); elegir({ que: 'encima', id: e.id }); }} /></div>
    {b.narrado && <VolumenVoz u={u} b={b} m={m} />}
    {b.cortes === false && <p className="suave ed-nota">Este vídeo se repite durante horas. Lo que dure toda la prueba se queda todo el vídeo; lo demás sale solo en el primer minuto. La música que llegue al final sigue hasta el final.</p>}
  </>;

  return (
    <div className="editor">
      <header className="ed-barra">
        <button className="secundario" onClick={salir} disabled={saliendo}>← Listo</button>
        <b className="ed-titulo">{d.titulo}</b>
        {d.formatos.length > 1 && <div className="segmentos">{d.formatos.map((x) => <button key={x.formato} aria-pressed={x.formato === u.formato} onClick={() => u.setFormato(x.formato)}>{x.formato === 'horizontal' ? 'Vídeo' : 'Short'}</button>)}</div>}
        <span className={`suave ed-estado ${saliendo || u.ocupado || u.sonidoViejo ? 'activo' : ''}`} role="status">{saliendo ? 'Pasando tus cambios al vídeo de prueba…' : d.tarea?.que === 'sonido' || u.sonidoViejo ? 'Mezclando el sonido…' : d.tarea ? d.tarea.texto || 'Trabajando…' : d.trabajando ? `${d.ia} está cambiando el vídeo…` : u.guardando ? 'Guardando…' : 'Guardado'}</span>
        <button className="secundario" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!u.hayPasado} onClick={u.deshacer}>↶<span> Deshacer</span></button>
        <button className="secundario" aria-label="Rehacer" title="Rehacer (Ctrl+Y)" disabled={!u.hayFuturo} onClick={u.rehacer}>↷<span> Rehacer</span></button>
      </header>
      {(u.error || d.fallo || d.avisos.length > 0) && <div className="ed-avisos">{[u.error, d.fallo].filter(Boolean).map((x) => <Fallo key={x} texto={x!} />)}{d.avisos.map((x) => <p key={x} className="aviso">{x}</p>)}</div>}
      <div className="ed-medio">
        <Visor id={id} formato={b.formato} video={visto} clips={clips} montaje={m} subs={b.con_subtitulos && b.separables ? subs : null} reloj={reloj} sonando={sonando} eleccion={eleccion} elegir={elegir} imagenDe={imagenDe} moverSub={moverSub} cambiarEncima={(i, x) => u.cambiar((q) => cambiarEncima(q, i, x), `enc-${i}`)} alVideo={(v) => { video.current = v; }}
          hijos={conIA && !sonando && !u.ocupado ? (e) => <Marcador W={W} H={H} escala={e} util={util} marcas={marcas} poner={marcar} /> : undefined} />
        <aside className={`ed-panel panel ${eleccion || conIA || busca ? 'lleno' : ''}`}>
          {b.ia !== false && <div className="segmentos ed-pestanas"><button aria-pressed={!conIA} onClick={() => abrirIA(false)}>Editar</button><button aria-pressed={conIA} onClick={() => abrirIA(true)}>Pedir a la IA{d.notas.length ? ` (${d.notas.length})` : ''}</button></div>}
          {conIA ? <PanelIA u={u} f={f} rango={rango} setRango={setRango} util={util} setUtil={setUtil} marcas={marcas} setMarcas={setMarcas} verAntes={verAntes} setVerAntes={setVerAntes}
            retratar={() => (video.current ? { imagen: retrato(video.current, marcas, W, H), zona: zonaDe(marcas, W, H) } : null)}
            ver={(n) => { if (n.formato !== b.formato) return u.setFormato(n.formato); const t = enMontado(clips, n.desde + 0.01); if (t !== null) { ir(t); setSonando(true); } }} />
          : busca ? <Buscador u={u} tipo={busca.tipo} lista={sonidos} recargar={recargar} elegir={suena} cerrar={() => setBusca(null)} />
          : eleccion?.que === 'musica' ? <PanelMusica u={u} b={b} m={m} n={eleccion.n} lista={sonidos} cambiarla={() => abrir({ tipo: 'musica', n: eleccion.n })} alQuitar={quitar} />
          : eleccion?.que === 'efecto' ? <PanelEfecto u={u} b={b} m={m} id={eleccion.id} lista={sonidos} alQuitar={quitar} />
          : eleccion?.que === 'clip' && b.cortes !== false ? <PanelClip u={u} b={b} m={m} n={eleccion.n} elegir={(n) => elegir({ que: 'clip', n })} dividirAqui={cortar} alQuitar={quitar} />
          : eleccion?.que === 'encima' ? <PanelEncima u={u} b={b} m={m} id={eleccion.id} elegir={(i) => elegir({ que: 'encima', id: i })} alQuitar={quitar} />
          : eleccion?.que === 'voz' ? <PanelVoz u={u} b={b} m={m} n={eleccion.n} />
          : eleccion?.que === 'sub' && subs[eleccion.n] ? <PanelSub u={u} b={b} m={m} n={eleccion.n} todos={todos} setTodos={setTodos} alQuitar={quitar} /> : vacio}
          {Object.keys(m).some((k) => k !== 'huella') && !eleccion && !conIA && !busca && <button className="borrar" onClick={() => { u.cambiar((q) => ({ huella: q.huella })); elegir(null); }}>Volver al original</button>}
        </aside>
      </div>
      <div className="ed-mandos">
        <button className="ed-play" aria-label={sonando ? 'Pausa' : 'Reproducir'} title="Espacio" onClick={() => setSonando(!sonando)}>{sonando ? '❚❚' : '▶'}</button>
        <span className="ed-reloj"><span ref={texto}>{hora(reloj.t)}</span> / {hora(dur)}</span>
        {!conIA && b.cortes !== false && <button className="secundario ed-dividir" title="Tecla S" onClick={cortar}>✂ Dividir</button>}
        <span className="ed-hueco-mandos" />
        <label className="ed-zoom">Zoom<input type="range" min={1} max={12} step={0.5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
      </div>
      <Pistas base={b} montaje={m} reloj={reloj} ir={ir} eleccion={eleccion} elegir={(e) => { if (e && conIA) abrirIA(false); if (!misma(e, eleccion)) elegir(e); }} hacer={hacer} imagen={imagen} voz={voz || null} sonidos={sonidos} notas={d.notas} rango={conIA && !u.ocupado ? rango : null} zoom={zoom} />
      <audio ref={audio} src={sonido || undefined} preload="auto" />
    </div>
  );
}
