import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../editor/editor.css';
import { cambiarSub, clipsDe, duracionDe, entre, misma, reloj as hora, subsDe, aspecto, type Eleccion, type EstiloSub, type Sonido } from '../editor/modelo';
import { PanelSub } from '../editor/PanelSub';
import { Pistas, type Acciones } from '../editor/Pistas';
import { useEdicion, type Uso } from '../editor/usarEdicion';
import { Visor, type Reloj } from '../editor/Visor';
import { sonar } from '../sonido';

/** Editor del vídeo de prueba: visor, pistas y panel de lo elegido. */
export function PaginaEditor({ id }: { id: string }) {
  const u = useEdicion(id), volver = `#/p/${encodeURIComponent(id)}`;
  useEffect(() => { document.documentElement.classList.add('con-editor'); return () => document.documentElement.classList.remove('con-editor'); }, []);
  const d = u.d;
  if (!d) return <Puerta volver={volver}>{u.error ? <p className="error">{u.error}</p> : <p>Cargando…</p>}</Puerta>;
  if (d.situacion === 'listo' && u.montaje && d.formatos.some((f) => f.formato === u.formato)) return <Mesa key={u.formato} id={id} u={u} volver={volver} />;
  const problema = !!d.fase && ['error', 'interrumpida', 'limite', 'sin_sesion'].includes(d.fase.estado);
  return (
    <Puerta volver={volver}>
      <h1>{d.titulo}</h1>
      {d.situacion === 'no' ? <p>Los vídeos de este estilo todavía no se pueden editar aquí. Pide los cambios a la IA desde la página del vídeo.</p>
        : d.trabajando ? <><p className="ed-girando">Preparando el vídeo para editarlo…</p><p className="suave">{d.fase?.mensaje}</p></>
        : d.situacion === 'sin_prueba' ? <p>Todavía no hay vídeo de prueba. Cuando esté hecho, podrás editarlo aquí.</p>
        : <>
          <p>{d.situacion === 'cerrado' ? 'Este vídeo ya está aprobado. Puedes volver a abrirlo para editarlo; al aprobarlo otra vez se fabrica de nuevo la entrega.' : 'Este vídeo se hizo antes de que existiera el editor. Hay que prepararlo una vez: se vuelve a hacer la prueba en baja calidad, sin gastar IA.'}</p>
          {problema && <p className="error">{d.fase!.mensaje}</p>}
          <button onClick={async () => { if (d.situacion === 'cerrado') await u.pedir('reabrir'); await u.pedir('actualizar'); }}>{d.situacion === 'cerrado' ? 'Volver a editar' : 'Preparar para editar'}</button>
        </>}
      {u.error && <p className="error">{u.error}</p>}
    </Puerta>
  );
}
const Puerta = ({ volver, children }: { volver: string; children: React.ReactNode }) => <div className="editor puerta"><div className="panel"><p><a href={volver}>← Volver al vídeo</a></p>{children}</div></div>;

function Mesa({ id, u, volver }: { id: string; u: Uso; volver: string }) {
  const d = u.d!, f = d.formatos.find((x) => x.formato === u.formato)!, b = f.base, m = u.montaje!, clips = useMemo(() => clipsDe(m, b), [m.clips, b]), dur = duracionDe(clips);
  const reloj = useRef<Reloj>({ t: 0, oir: new Set() }).current, audio = useRef<HTMLAudioElement>(null), texto = useRef<HTMLSpanElement>(null);
  const [sonando, setSonando] = useState(false), [eleccion, elegir] = useState<Eleccion>(null), [zoom, setZoom] = useState(1), [todos, setTodos] = useState(true), [saliendo, setSaliendo] = useState(false);
  const archivo = (r: string, v: number) => `/api/proyectos/${encodeURIComponent(id)}/archivo?ruta=${encodeURIComponent(r)}&v=${v}`, dir = `out/edicion/${b.formato}`;
  const imagen = archivo(`${dir}/imagen.mp4`, f.version.imagen), sonido = archivo(`${dir}/sonido.m4a`, f.version.sonido), subs = useMemo(() => subsDe(m, b), [m, b]), sonidos: Sonido[] = [];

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

  const quitar = useCallback(() => {
    if (!eleccion) return;
    if (eleccion.que === 'sub') u.cambiar((q) => ({ ...q, subtitulos: subsDe(q, b).filter((_, i) => i !== eleccion.n) }));
    else return;
    elegir(null);
  }, [eleccion, u.cambiar, b]);
  const salir = async () => { setSonando(false); setSaliendo(true); const bien = await u.terminar(); setSaliendo(false); if (bien) { sonar('ok'); location.hash = volver.slice(1); } else sonar('error'); };

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if ((e.target as Element).matches?.('input:not([type=range]):not([type=checkbox]), textarea, select') || saliendo) return;
      const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (c && k === 'z' && !e.shiftKey) u.deshacer(); else if (c && (k === 'y' || (k === 'z' && e.shiftKey))) u.rehacer();
      else if (c || e.altKey) return;
      else if (k === ' ') { (document.activeElement as HTMLElement | null)?.blur(); setSonando((x) => !x); } else if (k === 'delete' || k === 'backspace') quitar();
      else if (k === 'arrowleft' || k === 'arrowright') ir(reloj.t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / b.fps)); else if (k === 'home') ir(0); else if (k === 'end') ir(dur);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t);
  }, [u.deshacer, u.rehacer, quitar, ir, b.fps, dur, reloj, saliendo]);

  const hacer = useMemo<Acciones>(() => ({
    sub: (n, inicio, fin) => u.cambiar((q) => cambiarSub(q, b, n, { inicio, fin }), `sub-${n}`),
  }), [u.cambiar, b]);
  const moverSub = (n: number, e: EstiloSub) => u.cambiar((q) => aspecto(q, b, n, e, todos), `mover-${n}`);
  const vacio = <><h3>Edita lo que quieras</h3><p className="suave">Pulsa algo en el vídeo o en las pistas para cambiarlo. Todo se guarda solo y siempre puedes deshacer.</p></>;

  return (
    <div className="editor">
      <header className="ed-barra">
        <button className="secundario" onClick={salir} disabled={saliendo}>← Listo</button>
        <b className="ed-titulo">{d.titulo}</b>
        {d.formatos.length > 1 && <div className="segmentos">{d.formatos.map((x) => <button key={x.formato} aria-pressed={x.formato === u.formato} onClick={() => u.setFormato(x.formato)}>{x.formato === 'horizontal' ? 'Vídeo' : 'Short'}</button>)}</div>}
        <span className="suave ed-estado" role="status">{saliendo ? 'Pasando tus cambios al vídeo de prueba…' : d.tarea?.que === 'sonido' || u.sonidoViejo ? 'Mezclando el sonido…' : d.tarea ? d.tarea.texto || 'Trabajando…' : u.guardando ? 'Guardando…' : 'Guardado'}</span>
        <button className="secundario" title="Deshacer (Ctrl+Z)" disabled={!u.hayPasado} onClick={u.deshacer}>↶ Deshacer</button>
        <button className="secundario" title="Rehacer (Ctrl+Y)" disabled={!u.hayFuturo} onClick={u.rehacer}>↷ Rehacer</button>
      </header>
      {(u.error || d.fallo || d.avisos.length > 0) && <div className="ed-avisos">{[u.error, d.fallo].filter(Boolean).map((x) => <p key={x} className="error">{x}</p>)}{d.avisos.map((x) => <p key={x} className="aviso">{x}</p>)}</div>}
      <div className="ed-medio">
        <Visor id={id} formato={b.formato} video={imagen} clips={clips} montaje={m} subs={b.con_subtitulos && b.separables ? subs : null} reloj={reloj} sonando={sonando} eleccion={eleccion} elegir={elegir} moverSub={moverSub} />
        <aside className="ed-panel panel">
          {eleccion?.que === 'sub' && subs[eleccion.n] ? <PanelSub u={u} b={b} m={m} n={eleccion.n} todos={todos} setTodos={setTodos} alQuitar={quitar} /> : vacio}
          {Object.keys(m).some((k) => k !== 'huella') && !eleccion && <button className="borrar" onClick={() => { u.cambiar((q) => ({ huella: q.huella })); elegir(null); }}>Volver al original</button>}
        </aside>
      </div>
      <div className="ed-mandos">
        <button className="ed-play" aria-label={sonando ? 'Pausa' : 'Reproducir'} title="Espacio" onClick={() => setSonando(!sonando)}>{sonando ? '❚❚' : '▶'}</button>
        <span className="ed-reloj"><span ref={texto}>{hora(reloj.t)}</span> / {hora(dur)}</span>
        <span className="ed-hueco-mandos" />
        <label className="ed-zoom">Zoom<input type="range" min={1} max={12} step={0.5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
      </div>
      <Pistas base={b} montaje={m} reloj={reloj} ir={ir} eleccion={eleccion} elegir={(e) => { if (!misma(e, eleccion)) elegir(e); }} hacer={hacer} imagen={imagen} voz={b.narrado ? archivo(`${dir}/voz.m4a`, f.version.sonido) : null} sonidos={sonidos} notas={d.notas} rango={null} zoom={zoom} />
      <audio ref={audio} src={sonido} preload="auto" />
    </div>
  );
}
