// MAQUETA. La oficina con el diseño de Umbra y los tres sitios donde podría ir. Nada de esto está en apps/web.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ASPECTO, SALAS, crearOficina } from '../web/escena.js';

// --- datos en directo: una sola conexión para toda la página ---
const almacen = (valor) => { const o = new Set(); return { leer: () => valor, poner: (v) => { valor = v; o.forEach((f) => f()); }, oir: (f) => { o.add(f); return () => o.delete(f); } }; };
const usar = (a) => useSyncExternalStore(a.oir, a.leer);
const foto = almacen(null), sitio = almacen(sessionStorage.getItem('maqueta-sitio') ?? 'seccion'), modoLista = almacen('oficina');
new EventSource('/api/oficina').onmessage = (m) => foto.poner(JSON.parse(m.data));
export const useSitio = () => usar(sitio);
export const useTeEsperan = () => usar(foto)?.esperan.length ?? 0;
export const useEnOficina = () => { const s = usar(sitio), m = usar(modoLista); return s === 'proyectos' && m === 'oficina'; };

const SITIOS = [['seccion', 'A · Sección propia', '#/oficina'], ['inicio', 'B · En el Inicio', '#/'], ['proyectos', 'C · En Proyectos', '#/proyectos']];
/** Tira de la maqueta para cambiar de opción. No formaría parte de Umbra. */
export function Tira() {
  const s = usar(sitio);
  return (
    <div className="maqueta">
      <span><b>Maqueta</b> · proyectos simulados, tu Umbra no cambia</span>
      <div className="segmentos" role="group" aria-label="Dónde va la oficina">
        {SITIOS.map(([id, texto, ruta]) => <button type="button" key={id} aria-pressed={s === id} onClick={() => { sessionStorage.setItem('maqueta-sitio', id); sitio.poner(id); location.hash = ruta; }}>{texto}</button>)}
      </div>
    </div>
  );
}
/** Opción C: cambiar entre la lista y la oficina dentro de Proyectos. */
export function ListaUOficina() {
  const s = usar(sitio), m = usar(modoLista);
  if (s !== 'proyectos') return null;
  return <div className="segmentos" role="group" aria-label="Ver como">{[['oficina', 'Oficina'], ['lista', 'Lista']].map(([id, t]) => <button type="button" key={id} aria-pressed={m === id} onClick={() => modoLista.poner(id)}>{t}</button>)}</div>;
}
export const IconoOficina = () => <svg className="icono-barra" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12.500h18M5 12.500V20M19 12.500V20M7.500 4h9a1 1 0 0 1 1 1v4.500a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM12 10.500v2" /></svg>;

// --- textos ---
const ESTADOS = { trabaja: 'Trabajando', maquina: 'Espera a las máquinas', vigila: 'Vigilando', espera: 'Te espera', problema: 'Necesita ayuda', libre: 'Libre', falta: 'Todavía no existe' };
const color = (id) => `#${ASPECTO[id].color.toString(16).padStart(6, '0')}`;
const hora = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
const hace = (t) => { const s = Math.max(0, (Date.now() - Date.parse(t)) / 1000); return s < 60 ? 'menos de 1 min' : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} días`; };
const marcha = (f) => (!f || f.umbra === 'buscando' ? 'Preparando la oficina…' : f.umbra === 'cerrada' ? 'La simulación está parada' : f.enMarcha ? `${f.enMarcha} ${f.enMarcha === 1 ? 'encargo' : 'encargos'} en marcha` : 'Sin trabajo en marcha');
const maquinas = (f) => { const c = f.maquina.corriendo, t = c.find((x) => x.avance !== null); return !c.length ? 'Paradas' : t ? `Trabajando: ${Math.round(t.avance * 100)} %` : 'Trabajando'; };

const Cara = ({ a }) => <span className="of-cara" style={{ background: color(a.id) }} aria-hidden="true">{a.nombre[0]}</span>;
const Estado = ({ de }) => <span className={`of-estado es-${de}`}>{ESTADOS[de]}</span>;

function Actividad({ f, lista }) {
  return <ul className="of-actividad">{lista.map((a, i) => (
    <li key={`${a.hora}${i}`}><time dateTime={a.hora}>{hora(a.hora)}</time><div><b>{a.agente === 'tu' ? 'Tú' : a.agente ? f.agentes.find((x) => x.id === a.agente)?.nombre : 'Máquinas'}:</b> {a.texto}{a.proyectoId !== lista[i - 1]?.proyectoId && <small>{a.proyecto}</small>}</div></li>
  ))}</ul>;
}
function TeEsperan({ f, elegir }) {
  return f.esperan.map((e) => (
    <button type="button" key={e.clave} className={`of-aviso es-${e.tipo}`} onClick={() => elegir(e.agente)}>
      <b>{f.agentes.find((a) => a.id === e.agente).nombre} {e.texto[0].toLowerCase() + e.texto.slice(1)}</b><span>{e.proyecto} · desde hace {hace(e.desde)}</span>
    </button>
  ));
}
function General({ f, elegir }) {
  return <>
    <h2>Te esperan{f.esperan.length > 0 && ` (${f.esperan.length})`}</h2>
    {f.esperan.length ? <TeEsperan f={f} elegir={elegir} /> : <p className="suave">Nadie te necesita ahora.</p>}
    <h2>Actividad</h2>
    {f.actividad.length ? <Actividad f={f} lista={f.actividad.slice(0, 30)} /> : <p className="suave">Aquí verás cada paso cuando haya un vídeo en marcha.</p>}
  </>;
}
function Ficha({ f, id, cerrar }) {
  const volver = useRef(null);
  useEffect(() => volver.current?.focus({ preventScroll: true }), [id]);
  const boton = <button type="button" className="secundario of-volver" ref={volver} onClick={cerrar}>← Toda la oficina</button>;
  if (id === 'maquina') return <>{boton}<h2>Sala de máquinas</h2><p className="suave">Voz, música y renders de tu PC. No son IA y no gastan suscripción.</p>
    {f.maquina.corriendo.length ? f.maquina.corriendo.map((t, i) => <div className="of-encargo" key={i}><b>{t.proyecto}</b><p>{t.texto || 'En marcha'}</p>{t.avance !== null && <progress value={t.avance} max={1} aria-label="Avance" />}</div>) : <p>Ahora no hay ningún programa en marcha.</p>}</>;
  const a = f.agentes.find((x) => x.id === id), suyas = f.actividad.filter((x) => x.agente === id).slice(0, 12);
  return <>
    {boton}
    <div className="of-quien"><Cara a={a} /><div><h2>{a.nombre}</h2><p className="suave">{a.oficio}</p></div><Estado de={a.estado} /></div>
    <p className="suave">{a.hace}</p>
    {a.encargos.length > 0 && <h3>En su mesa</h3>}
    {a.encargos.map((e) => (
      <div className="of-encargo" key={e.proyectoId}>
        <b>{e.proyecto}</b><p>{e.texto} · desde hace {hace(e.desde)}</p>
        <a className={`boton ${e.estado === 'espera' ? '' : 'secundario'}`} href={e.enlace.startsWith('#') ? e.enlace : `#${e.enlace}`}>{e.estado === 'espera' ? 'Revisar y aprobar' : 'Abrir el proyecto'}</a>
      </div>
    ))}
    {suyas.length > 0 && <><h3>Sus últimos pasos</h3><Actividad f={f} lista={suyas} /></>}
  </>;
}
function Plano({ f, elegido, elegir }) {
  const carta = (a) => <button type="button" key={a.id} className={`of-carta es-${a.estado}`} aria-pressed={elegido === a.id} onClick={() => elegir(a.id)}><Cara a={a} /><span><b>{a.nombre}</b>{a.estado === 'libre' ? 'Libre' : a.texto}</span></button>;
  return <div className="of-plano">{SALAS.map((s) => {
    const a = f.agentes.find((x) => x.id === s.id), libres = f.agentes.filter((x) => x.estado === 'libre');
    return <div key={s.id} className={`of-sala sala-${s.id}`}><h3>{s.nombre}</h3>
      {s.id === 'descanso' ? (libres.length ? <div className="of-gente">{libres.map(carta)}</div> : <p>Todos están ocupados.</p>)
        : s.id === 'maquina' ? <p>{maquinas(f)}</p> : a.estado === 'libre' ? <p>Mesa libre</p> : carta(a)}</div>;
  })}</div>;
}
function Etiqueta({ id, clase, titulo, sub, voz, elegido, elegir }) {
  return <button type="button" data-et={id} className={`of-et es-${clase}`} aria-pressed={elegido === id} aria-label={voz} onClick={() => elegir(id)}><b>{titulo}</b>{sub && <span>{sub}</span>}</button>;
}

/** La escena con sus controles. `ancha`: ocupa todo y los detalles se abren encima. */
export function Oficina({ ancha = false }) {
  const f = usar(foto), [elegido, setElegido] = useState(null), [vista, setVista] = useState('3d'), [sin3d, setSin3d] = useState(false);
  const caja = useRef(null), oficina = useRef(null);
  const elegir = (id) => setElegido((x) => (x === id ? null : id));
  const listo = !!f;
  const colocar = () => caja.current?.querySelectorAll('[data-et]').forEach((d) => { d.medida = null; oficina.current?.etiquetas.set(d.dataset.et, d); });
  useEffect(() => {
    if (vista !== '3d' || !listo) return;
    let o;
    const parar = () => { setSin3d(true); setVista('2d'); };
    try { o = crearOficina(caja.current, (id) => (id === 'sin-3d' ? parar() : elegir(id)), { transparente: true }); } catch { parar(); return; }
    oficina.current = o; colocar();
    const tema = () => o.noche(document.documentElement.dataset.tema === 'oscuro');
    tema();
    const mira = new MutationObserver(tema); mira.observe(document.documentElement, { attributeFilter: ['data-tema'] });
    return () => { mira.disconnect(); o.cerrar(); oficina.current = null; };
  }, [vista, listo]);
  useLayoutEffect(colocar);
  useEffect(() => { if (f) oficina.current?.poner(f); }, [f, vista]);
  if (!f) return <p className="suave">Preparando la oficina…</p>;
  const detalle = elegido ? <Ficha f={f} id={elegido} cerrar={() => setElegido(null)} /> : null;
  return (
    <div className={`oficina ${ancha ? 'ancha' : ''} ${detalle ? 'abierta' : ''}`}>
      <div className="of-lienzo panel">
        {vista === '3d' ? (
          <div className="of-escena" ref={caja}>
            <div className="of-etiquetas">
              {f.agentes.map((a) => <Etiqueta key={a.id} id={a.id} clase={a.estado} elegido={elegido} elegir={elegir} titulo={a.estado === 'libre' ? a.nombre : `${a.nombre} · ${a.oficio}`} sub={a.estado === 'libre' ? '' : a.texto} voz={`${a.nombre}, ${a.oficio}: ${a.texto}`} />)}
              <Etiqueta id="maquina" clase="maquina" elegido={elegido} elegir={elegir} titulo="Máquinas" sub={maquinas(f)} voz={`Sala de máquinas: ${maquinas(f)}`} />
            </div>
          </div>
        ) : <Plano f={f} elegido={elegido} elegir={elegir} />}
        <div className="of-mandos">
          <div className="segmentos" role="group" aria-label="Vista">{['3d', '2d'].map((v) => <button type="button" key={v} disabled={v === '3d' && sin3d} aria-pressed={vista === v} onClick={() => setVista(v)}>{v.toUpperCase()}</button>)}</div>
          {vista === '3d' && <div className="segmentos" role="group" aria-label="Cámara"><button type="button" aria-label="Acercar" onClick={() => oficina.current?.zoom(1.3)}>+</button><button type="button" aria-label="Alejar" onClick={() => oficina.current?.zoom(1 / 1.3)}>−</button><button type="button" onClick={() => oficina.current?.centrar()}>Centrar</button></div>}
        </div>
        {f.maquina.gpu && vista === '3d' && <p className="of-ritmo">Tu PC está renderizando: la oficina baja el ritmo</p>}
        {ancha && (detalle ? <aside className="of-encima cristal" aria-label="Detalles">{detalle}</aside> : f.esperan.length > 0 && <aside className="of-pendientes" aria-label="Te esperan"><TeEsperan f={f} elegir={elegir} /></aside>)}
      </div>
      {!ancha && <aside className="panel of-lado" aria-label="Detalles">{detalle ?? <General f={f} elegir={elegir} />}</aside>}
    </div>
  );
}

/** Opción A: sección propia. */
export function PaginaOficina() {
  return <section><h1>Oficina <small>{marcha(usar(foto))}</small></h1><Oficina /></section>;
}
/** Opción B: la portada pasa a ser la oficina. */
export function InicioOficina() {
  const f = usar(foto);
  return (
    <section>
      <div className="of-portada"><div><h1>Umbra Studio</h1><p className="suave">{marcha(f)}</p></div><a className="boton start" href="#/estilos">Empezar un vídeo</a></div>
      <Oficina ancha />
    </section>
  );
}
