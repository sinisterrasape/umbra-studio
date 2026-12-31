// Sección «Oficina»: quién hace qué en Umbra, en 3D o en 2D. Solo enseña; se aprueba en la página de cada proyecto.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { postJson } from '../api';
import { useFoto, type Agente, type EstadoAgente, type Foto, type Paso } from './datos';
import { ASPECTO, SALAS, crearOficina, type Escena } from './escena.js';
import { Fallo } from '../componentes/Fallo';
import './oficina.css';

const ESTADOS: Record<EstadoAgente, string> = { trabaja: 'Trabajando', maquina: 'Espera a las máquinas', vigila: 'Vigilando', espera: 'Te espera', problema: 'Necesita ayuda', libre: 'Libre' };
const color = (id: string) => `#${ASPECTO[id].color.toString(16).padStart(6, '0')}`;
const hora = (t: string) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
const hace = (t: string) => { const s = Math.max(0, (Date.now() - Date.parse(t)) / 1000); return s < 60 ? 'menos de 1 min' : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} días`; };
const marcha = (f: Foto | null) => (!f ? '' : f.enMarcha ? `${f.enMarcha} ${f.enMarcha === 1 ? 'encargo' : 'encargos'} en marcha` : 'Sin trabajo en marcha');
const maquinas = (f: Foto) => { const c = f.maquina.corriendo, t = c.find((x) => x.avance !== null); return !c.length ? 'Paradas' : t ? `Trabajando: ${Math.round(t.avance! * 100)} %` : 'Trabajando'; };

const Cara = ({ a }: { a: Agente }) => <span className="of-cara" style={{ background: color(a.id) }} aria-hidden="true">{[...a.nombre][0].toUpperCase()}</span>;
const Estado = ({ de }: { de: EstadoAgente }) => <span className={`of-estado es-${de}`}>{ESTADOS[de]}</span>;

function Actividad({ f, lista }: { f: Foto; lista: Paso[] }) {
  return <ul className="of-actividad">{lista.map((a, i) => (
    <li key={a.id}><time dateTime={a.hora}>{hora(a.hora)}</time><div><b>{a.agente === 'tu' ? 'Tú' : a.agente ? f.agentes.find((x) => x.id === a.agente)?.nombre : 'Máquinas'}:</b> {a.texto}{a.proyectoId !== lista[i - 1]?.proyectoId && <small>{a.proyecto}</small>}</div></li>
  ))}</ul>;
}
function TeEsperan({ f, elegir }: { f: Foto; elegir: (id: string) => void }) {
  return f.esperan.map((e) => (
    <button type="button" key={e.clave} className={`of-aviso es-${e.tipo}`} onClick={() => elegir(e.agente)}>
      <b>{e.nombre} {e.texto[0].toLowerCase() + e.texto.slice(1)}</b><span>{e.proyecto} · desde hace {hace(e.desde)}</span>
    </button>
  ));
}
function General({ f, elegir }: { f: Foto; elegir: (id: string) => void }) {
  return <>
    <h2>Te esperan{f.esperan.length > 0 && ` (${f.esperan.length})`}</h2>
    {f.esperan.length ? <TeEsperan f={f} elegir={elegir} /> : <p className="suave">Nadie te necesita ahora.</p>}
    <h2>Actividad</h2>
    {f.actividad.length ? <Actividad f={f} lista={f.actividad.slice(0, 30)} /> : <p className="suave">Aquí verás cada paso cuando haya un vídeo en marcha.</p>}
  </>;
}
/** Lo único que se puede cambiar de un agente es su nombre. La foto nueva llega sola por el directo. */
function Nombre({ a }: { a: Agente }) {
  const [texto, setTexto] = useState<string | null>(null), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false), lapiz = useRef<HTMLButtonElement>(null), editaba = useRef(false);
  const cerrar = () => { setTexto(null); setError(''); };
  useEffect(() => { if (texto === null && editaba.current) lapiz.current?.focus(); editaba.current = texto !== null; }, [texto]);
  const guardar = async (nombre: string) => {
    setOcupado(true); setError('');
    try { await postJson('/api/oficina/nombre', { id: a.id, nombre }); cerrar(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  if (texto === null) return <h2>{a.nombre} <button type="button" ref={lapiz} className="secundario of-lapiz" title="Cambiar el nombre" aria-label={`Cambiar el nombre de ${a.nombre}`} onClick={() => setTexto(a.nombre)}>✎</button></h2>;
  return <form className="of-nombre" onSubmit={(e) => { e.preventDefault(); void guardar(texto); }} onKeyDown={(e) => { if (e.key === 'Escape') cerrar(); }}>
    <label>Nombre<input autoFocus value={texto} maxLength={20} disabled={ocupado} onFocus={(e) => e.target.select()} onChange={(e) => setTexto(e.target.value)} /></label>
    {error && <Fallo texto={error} />}
    <div><button disabled={ocupado || !texto.trim()}>Guardar</button><button type="button" className="secundario" disabled={ocupado} onClick={cerrar}>Cancelar</button>
      {a.nombre !== a.original && <button type="button" className="secundario" disabled={ocupado} onClick={() => void guardar('')}>Volver a {a.original}</button>}</div>
  </form>;
}
function Ficha({ f, id, cerrar }: { f: Foto; id: string; cerrar: () => void }) {
  const volver = useRef<HTMLButtonElement>(null);
  useEffect(() => volver.current?.focus({ preventScroll: true }), [id]);
  const boton = <button type="button" className="secundario of-volver" ref={volver} onClick={cerrar}>← Toda la oficina</button>;
  if (id === 'maquina') return <>{boton}<h2>Sala de máquinas</h2><p className="suave">Voz, música y renders de tu PC. No son IA y no gastan suscripción.</p>
    {f.maquina.corriendo.length ? f.maquina.corriendo.map((t, i) => <div className="of-encargo" key={i}><b>{t.proyecto}</b><p>{t.texto || 'En marcha'}</p>{t.avance !== null && <progress value={t.avance} max={1} aria-label="Avance" />}</div>) : <p>Ahora no hay ningún programa en marcha.</p>}</>;
  const a = f.agentes.find((x) => x.id === id)!, m = a.media, suyas = f.actividad.filter((x) => x.agente === id).slice(0, 12);
  return <>
    {boton}
    <div className="of-quien"><Cara a={a} /><div><Nombre key={a.id} a={a} /><p className="suave">{a.oficio}</p></div><Estado de={a.estado} /></div>
    <p className="suave">{a.hace}</p>
    {id === 'limpieza' && !a.encargos.length && <a className="boton secundario" href="#/dora">Ver la limpieza</a>}
    {a.encargos.length > 0 && <h3>En su mesa</h3>}
    {a.encargos.map((e) => (
      <div className="of-encargo" key={e.proyectoId}>
        <b>{e.proyecto}</b><p>{e.texto} · desde hace {hace(e.desde)}{e.estado === 'trabaja' && e.novedad && Date.now() - Date.parse(e.novedad) > 120_000 && `. Sin novedades desde hace ${hace(e.novedad)}`}</p>
        <a className={`boton ${e.estado === 'espera' ? '' : 'secundario'}`} href={e.enlace}>{e.estado === 'espera' ? 'Revisar y aprobar' : e.enlace.startsWith('#/p/') ? 'Abrir el proyecto' : 'Abrir'}</a>
      </div>
    ))}
    {m && <><h3>Hasta ahora</h3><dl className="of-medias">
      <dt>Encargos terminados</dt><dd>{m.encargos}</dd>
      {m.conTiempo > 0 && <><dt>Tiempo medio</dt><dd>{(m.ms / m.conTiempo / 60_000).toLocaleString('es', { maximumFractionDigits: 1 })} min</dd></>}
      {m.conCoste > 0 && <><dt title="Lo que valdría por API. Con tu suscripción no se paga aparte.">Coste equivalente medio</dt><dd>{(m.coste / m.conCoste).toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $</dd></>}
      {m.ia && <><dt>Última IA usada</dt><dd>{m.ia}</dd></>}
    </dl></>}
    {suyas.length > 0 && <><h3>Sus últimos pasos</h3><Actividad f={f} lista={suyas} /></>}
  </>;
}
function Plano({ f, elegido, elegir }: { f: Foto; elegido: string | null; elegir: (id: string) => void }) {
  const carta = (a: Agente) => <button type="button" key={a.id} className={`of-carta es-${a.estado}`} aria-pressed={elegido === a.id} onClick={() => elegir(a.id)}><Cara a={a} /><span><b>{a.nombre}</b>{a.estado === 'libre' && a.id !== 'limpieza' ? 'Libre' : a.texto}</span></button>;
  return <div className="of-plano">{[...SALAS.filter((s) => s.id !== 'reuniones'), { id: 'limpieza', nombre: 'Limpieza' }].map((s) => {
    const a = f.agentes.find((x) => x.id === s.id), libres = f.agentes.filter((x) => x.estado === 'libre');
    return <div key={s.id} className={`of-sala sala-${s.id}`}><h3>{s.nombre}</h3>
      {s.id === 'descanso' ? (libres.length ? <div className="of-gente">{libres.map(carta)}</div> : <p>Todos están ocupados.</p>)
        : s.id === 'maquina' ? <button type="button" className="of-carta" aria-pressed={elegido === 'maquina'} onClick={() => elegir('maquina')}>{maquinas(f)}</button> : !a || a.estado === 'libre' ? <p>{s.id === 'limpieza' ? 'Todo en orden' : 'Mesa libre'}</p> : carta(a)}</div>;
  })}</div>;
}
function Etiqueta({ id, clase, titulo, sub, voz, elegido, elegir }: { id: string; clase: string; titulo: string; sub: string; voz: string; elegido: string | null; elegir: (id: string) => void }) {
  return <button type="button" data-et={id} className={`of-et es-${clase}`} aria-pressed={elegido === id} aria-label={voz} onClick={() => elegir(id)}><b>{titulo}</b>{sub && <span>{sub}</span>}</button>;
}

export function Oficina() {
  const [f, cortado] = useFoto(), [elegido, setElegido] = useState<string | null>(null), [vista, setVista] = useState<'3d' | '2d'>('3d'), [sin3d, setSin3d] = useState(false);
  const caja = useRef<HTMLDivElement>(null), escena = useRef<Escena | null>(null);
  const elegir = (id: string) => setElegido((x) => (x === id ? null : id));
  const colocar = () => caja.current?.querySelectorAll<HTMLElement & { medida?: null }>('[data-et]').forEach((d) => { d.medida = null; escena.current?.etiquetas.set(d.dataset.et!, d); });
  const listo = !!f;
  useEffect(() => {
    if (vista !== '3d' || !listo || !caja.current) return;
    const parar = () => { setSin3d(true); setVista('2d'); };
    let e: Escena;
    try { e = crearOficina(caja.current, (id) => (id === 'sin-3d' ? parar() : elegir(id))); } catch { parar(); return; }
    escena.current = e; colocar();
    const tema = () => e.noche(document.documentElement.dataset.tema === 'oscuro');
    tema();
    const mira = new MutationObserver(tema);
    mira.observe(document.documentElement, { attributeFilter: ['data-tema'] });
    return () => { mira.disconnect(); e.cerrar(); escena.current = null; };
  }, [vista, listo]);
  useLayoutEffect(colocar);
  useEffect(() => { if (f) escena.current?.poner(f); }, [f, vista]);
  return (
    <section>
      <h1>Oficina <small>{cortado ? 'Sin conexión: enseña lo último que se supo' : marcha(f)}</small></h1>
      {!f ? <p className="suave">Preparando la oficina…</p> : (
        <div className="oficina">
          <div className="of-lienzo panel">
            {vista === '3d' ? (
              <div className="of-escena" ref={caja}>
                <div className="of-etiquetas">
                  {f.agentes.map((a) => <Etiqueta key={a.id} id={a.id} clase={a.estado} elegido={elegido} elegir={elegir} titulo={a.estado === 'libre' ? a.nombre : `${a.nombre} · ${a.oficio}`} sub={a.estado === 'libre' && a.id !== 'limpieza' ? '' : a.texto} voz={`${a.nombre}, ${a.oficio}: ${a.texto}`} />)}
                  <Etiqueta id="maquina" clase="maquina" elegido={elegido} elegir={elegir} titulo="Máquinas" sub={maquinas(f)} voz={`Sala de máquinas: ${maquinas(f)}`} />
                </div>
              </div>
            ) : <Plano f={f} elegido={elegido} elegir={elegir} />}
            <div className="of-mandos">
              <div className="segmentos" role="group" aria-label="Vista">{(['3d', '2d'] as const).map((v) => <button type="button" key={v} disabled={v === '3d' && sin3d} aria-pressed={vista === v} onClick={() => setVista(v)}>{v.toUpperCase()}</button>)}</div>
              {vista === '3d' && <div className="segmentos" role="group" aria-label="Cámara"><button type="button" aria-label="Acercar" onClick={() => escena.current?.zoom(1.3)}>+</button><button type="button" aria-label="Alejar" onClick={() => escena.current?.zoom(1 / 1.3)}>−</button><button type="button" onClick={() => escena.current?.centrar()}>Centrar</button></div>}
            </div>
            {f.maquina.gpu && vista === '3d' && <p className="of-ritmo">Tu PC está renderizando: la oficina baja el ritmo</p>}
          </div>
          <aside className="panel of-lado" aria-label="Detalles">{elegido ? <Ficha f={f} id={elegido} cerrar={() => setElegido(null)} /> : <General f={f} elegir={elegir} />}</aside>
        </div>
      )}
      {sin3d && <p className="suave">Este navegador no puede mostrar el 3D ahora. La vista 2D enseña lo mismo.</p>}
    </section>
  );
}
