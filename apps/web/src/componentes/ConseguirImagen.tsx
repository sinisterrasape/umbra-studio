// Una imagen para el libro: la dibuja Umbra, se busca entre fotos gratis, se hace a mano en Google Flow o se sube.
// La usan la lista de imágenes y el editor. Nada entra en el libro hasta que se elige.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import { EN_PC } from '../lugar';
import type { BusquedaFotos, FotoLibre, ImagenesLibro, TipoImagen } from '../tipos';
import { Marcha, SelectorIA, useSeguir } from './ComunTendencias';
import { Dialogo } from './Dialogo';
import { useIA } from './FichaProducto';
import { Fallo } from './Fallo';

export const NOMBRES: Record<TipoImagen, string> = { dibujo: 'Dibujo', foto: 'Foto', flow: 'Flow', propia: 'La mía' };
export const ASPECTOS = { esquema: 'Esquema limpio', plano: 'Ilustración plana', mano: 'Trazo a mano' } as const;
const FLOW = 'https://labs.google/fx/tools/flow', ADMITE = '.jpg,.jpeg,.png,.webp';
export interface Inicial { tipo: TipoImagen; que: string; capitulo: string; busca?: string; prompt?: string; /** Un dibujo que ya está en el libro, para cambiarlo. */ material?: string }

export function ConseguirImagen({ ruta, inicial, onElegida, onCerrar }: { ruta: string; inicial: Inicial; onElegida: (material: string) => Promise<unknown>; onCerrar: () => void }) {
  const [tipo, setTipo] = useState(inicial.tipo), [x, setX] = useState<ImagenesLibro | null>(null), [error, setError] = useState(''), [ocupado, setOcupado] = useState('');
  const mirar = useCallback(() => api<ImagenesLibro>(`${ruta}/imagenes`).then(setX), [ruta]);
  useEffect(() => { mirar().catch((e: Error) => setError(e.message)); }, [mirar]);
  const dibujando = x?.boceto?.estado === 'en_curso';
  useSeguir(dibujando, mirar, `${ruta}/boceto`);
  const hacer = async (que: string, accion: () => Promise<unknown>) => { setOcupado(que); setError(''); try { await accion(); } catch (e) { setError((e as Error).message); } setOcupado(''); };
  /** Hace algo que devuelve una imagen del libro y la elige. */
  const elegir = (que: string, accion: () => Promise<{ material: string }>) => hacer(que, async () => { await onElegida((await accion()).material); });
  const subir = (f: File | undefined, origen = '') => f && elegir('Subiendo la imagen', () => api(`${ruta}/imagenes/subida`, { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name), 'x-origen': origen }, body: f }));
  return (
    <Dialogo titulo="Conseguir una imagen" ancho ocupado={!!ocupado} onCerrar={onCerrar}>
      <div className="segmentos" role="group" aria-label="De dónde sale">{(Object.keys(NOMBRES) as TipoImagen[]).map((t) => <button key={t} type="button" aria-pressed={tipo === t} disabled={!!ocupado} onClick={() => { setTipo(t); setError(''); }}>{NOMBRES[t]}</button>)}</div>
      {!x ? !error && <p>Cargando…</p> : tipo === 'dibujo' ? <Dibujo ruta={ruta} x={x} inicial={inicial} ocupado={!!ocupado} hacer={hacer} mirar={mirar} onUsar={() => void elegir('Guardando el dibujo', () => postJson(`${ruta}/imagenes/dibujo/usar`, {}))} />
        : tipo === 'foto' ? <Fotos x={x} busca={inicial.busca ?? ''} ocupado={!!ocupado} mirar={mirar} onUsar={(f) => void elegir('Bajando la foto', () => postJson(`${ruta}/imagenes/foto`, { servicio: f.servicio, foto: f.id }))} />
        : tipo === 'flow' ? <Flow prompt={inicial.prompt || inicial.que} ocupado={!!ocupado} onSubir={(f) => void subir(f, 'flow')} />
        : <Mias ruta={ruta} x={x} que={inicial.tipo === 'propia' ? inicial.que : ''} ocupado={!!ocupado} onSubir={(f) => void subir(f)} onUsar={(material) => void elegir('Poniendo la imagen', async () => ({ material }))} />}
      <div aria-live="polite">{ocupado && <p><b>{ocupado}…</b></p>}{error && <Fallo texto={error} />}</div>
      <div className="acciones"><button type="button" className="secundario" disabled={!!ocupado} onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}

function Dibujo({ ruta, x, inicial, ocupado, hacer, mirar, onUsar }: { ruta: string; x: ImagenesLibro; inicial: Inicial; ocupado: boolean; hacer: (que: string, a: () => Promise<unknown>) => Promise<void>; mirar: () => Promise<unknown>; onUsar: () => void }) {
  const [que, setQue] = useState(inicial.que), [cambio, setCambio] = useState(''), [ia, setIa] = useIA(), [mio, setMio] = useState(false);
  // Un boceto que quedó sin usar de otra imagen no se enseña aquí: el siguiente lo sustituye.
  const b = x.boceto && (mio || x.boceto.que === inicial.que || x.boceto.estado === 'en_curso') ? x.boceto : null, hay = !!b?.hay && b.estado !== 'en_curso', base = !hay && inicial.material;
  const pedir = (mas: object) => hacer('Preparando', async () => { await postJson(`${ruta}/imagenes/dibujo`, { capitulo: inicial.capitulo, ia, ...mas }); setMio(true); setCambio(''); await mirar(); });
  if (b?.estado === 'en_curso') return <><Marcha t={b} cancelada="" cancelar="/api/productos/cancelar" /><p className="suave">Tu IA lo dibuja, lo mira y lo retoca. Suele tardar uno o dos minutos. Puedes cerrar esta ventana y volver después.</p></>;
  const enviarCambio = (e: FormEvent) => { e.preventDefault(); void pedir({ cambio, ...(base && { material: base }) }); };
  return <>
    {b && b.estado !== 'lista' && <Marcha t={b} cancelada="Dibujo cancelado." />}
    {(hay || base) ? <>
      <img className="boceto" src={hay ? `${ruta}/imagenes/dibujo.png?v=${x.v}-${b!.vez}` : `${ruta}/material/${base}?v=${x.v}`} alt={hay ? b!.que : 'El dibujo que hay ahora'} />
      {hay && b!.estado === 'lista' && b!.avisos.map((a) => <p key={a} className="aviso">{a}</p>)}
      {hay && <button type="button" className="ancho-entero" disabled={ocupado} onClick={onUsar}>Usar este dibujo</button>}
      <form onSubmit={enviarCambio}>
        <label>Qué quieres cambiar<textarea rows={2} value={cambio} maxLength={1500} disabled={ocupado} placeholder="Pon los pasos en vertical" onChange={(e) => setCambio(e.target.value)} /></label>
        <SelectorIA texto="IA que dibuja" valor={ia} onChange={setIa} />
        <div className="acciones">{hay && <button type="button" className="secundario" disabled={ocupado} onClick={() => void hacer('Descartando', async () => { await api(`${ruta}/imagenes/dibujo`, { method: 'DELETE' }); await mirar(); })}>Descartar</button>}<button className="secundario" disabled={ocupado || !cambio.trim()}>Pedir el cambio</button></div>
      </form>
    </> : <form onSubmit={(e) => { e.preventDefault(); void pedir({ que }); }}>
      <label>Qué tiene que enseñar<textarea rows={4} value={que} maxLength={1500} disabled={ocupado} placeholder="Los tres pasos, de la idea al vídeo, y quién hace cada uno" onChange={(e) => setQue(e.target.value)} /></label>
      <p className="suave">Aspecto: {ASPECTOS[x.aspecto]}, con el color del libro. Se cambia en la pestaña «Imágenes».</p>
      <SelectorIA texto="IA que dibuja" valor={ia} onChange={setIa} />
      <button className="ancho-entero" disabled={ocupado || !que.trim()}>Dibujar</button>
    </form>}
  </>;
}

function Fotos({ x, busca, ocupado, mirar, onUsar }: { x: ImagenesLibro; busca: string; ocupado: boolean; mirar: () => Promise<unknown>; onUsar: (f: FotoLibre) => void }) {
  const [servicio, setServicio] = useState<'openverse' | 'pexels'>(x.hayPexels ? 'pexels' : 'openverse'), [texto, setTexto] = useState(busca), [r, setR] = useState<(BusquedaFotos & { texto: string }) | null>(null);
  const [libres, setLibres] = useState(false), [elegida, setElegida] = useState<FotoLibre | null>(null), [buscando, setBuscando] = useState(false), [error, setError] = useState('');
  const buscar = async (pagina: number) => {
    const t = pagina > 1 ? r!.texto : texto; setBuscando(true); setError(''); if (pagina === 1) setElegida(null);
    try { const n = await postJson<BusquedaFotos>('/api/productos/fotos/buscar', { servicio, texto: t, pagina }); setR((a) => ({ ...n, texto: t, fotos: pagina > 1 && a ? [...a.fotos, ...n.fotos.filter((f) => !a.fotos.some((y) => y.id === f.id))] : n.fotos })); } catch (e) { setError((e as Error).message); }
    setBuscando(false);
  };
  const cambiar = (s: typeof servicio) => { setServicio(s); setR(null); setElegida(null); setError(''); };
  const fotos = r?.fotos.filter((f) => !libres || servicio === 'pexels' || f.libre) ?? [];
  return <>
    <div className="mandos"><div className="segmentos" role="group" aria-label="Banco de fotos">{([['openverse', 'Openverse'], ['pexels', 'Pexels']] as const).map(([s, n]) => <button key={s} type="button" aria-pressed={servicio === s} disabled={buscando || ocupado} onClick={() => cambiar(s)}>{n}</button>)}</div>
      {servicio === 'pexels' && <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Fotos de Pexels</a>}</div>
    {servicio === 'pexels' && !x.hayPexels ? !EN_PC ? <p className="aviso">Pexels pide una clave gratis, que se pone una sola vez en tu ordenador, desde esta misma pantalla. Mientras tanto, usa Openverse.</p> : <ClavePexels onLista={mirar} /> : <>
      <form className="en-fila" onSubmit={(e) => { e.preventDefault(); void buscar(1); }}>
        <label>Qué foto buscas<input type="search" value={texto} maxLength={120} placeholder="bread oven" onChange={(e) => setTexto(e.target.value)} /></label>
        <button disabled={buscando || ocupado || !texto.trim()}>{buscando ? 'Buscando…' : 'Buscar'}</button>
      </form>
      <p className="suave">En inglés salen más. {servicio === 'openverse' ? <>Sin cuenta, 10 búsquedas al día{r && r.quedan !== null && <>: {r.quedan === 1 ? 'queda 1' : `quedan ${r.quedan}`}</>}; repetir una no gasta.</> : 'Se pueden usar en libros que vendas.'} Umbra pone el crédito al final del libro.</p>
      {servicio === 'openverse' && <label className="casilla"><input type="checkbox" checked={libres} onChange={(e) => { setLibres(e.target.checked); setElegida(null); }} /> Solo sin condiciones (dominio público y CC0)</label>}
    </>}
    {error && <Fallo texto={error} />}
    {r && <p role="status" className={fotos.length ? 'solo-lector' : ''}>{fotos.length ? `${fotos.length} fotos` : libres && r.fotos.length ? 'Ninguna de estas es de uso sin condiciones.' : 'No hay fotos con ese nombre. Prueba otras palabras.'}</p>}
    {!!fotos.length && <ul className="fotos">{fotos.map((f) => <li key={f.id}>
      <button type="button" aria-pressed={elegida?.id === f.id} disabled={ocupado} onClick={() => setElegida(f)}><img src={f.mini} alt={f.credito.titulo || 'Foto sin título'} loading="lazy" referrerPolicy="no-referrer" /></button>
      <small className="suave">{f.credito.autor || 'Sin nombre'} · {f.credito.licencia}</small>
    </li>)}</ul>}
    {r?.hayMas && <button type="button" className="secundario ancho-entero" disabled={buscando || ocupado} onClick={() => void buscar(r.pagina + 1)}>{servicio === 'openverse' ? 'Más fotos (gasta una búsqueda)' : 'Más fotos'}</button>}
    {elegida && <div className="elegida"><span><b>{elegida.credito.titulo || 'Foto sin título'}</b><small className="suave">{elegida.ancho}×{elegida.alto}{elegida.ancho < 1000 && ', algo pequeña para una página entera'} · <a href={elegida.credito.pagina} target="_blank" rel="noreferrer">Ver en su página</a></small></span><button type="button" disabled={ocupado} onClick={() => onUsar(elegida)}>Usar esta foto</button></div>}
  </>;
}
function ClavePexels({ onLista }: { onLista: () => Promise<unknown> }) {
  const [clave, setClave] = useState(''), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const guardar = async (e: FormEvent) => { e.preventDefault(); setOcupado(true); setError(''); try { await api('/api/productos/fotos/pexels', { method: 'PUT', body: JSON.stringify({ clave }) }); await onLista(); } catch (x) { setError((x as Error).message); setOcupado(false); } };
  return <form onSubmit={guardar}>
    <p>Pexels pide una clave gratis. Créala en <a href="https://www.pexels.com/api/" target="_blank" rel="noreferrer">pexels.com/api</a> con tu cuenta y pégala aquí. Se guarda solo en este ordenador y solo se envía a Pexels.</p>
    <label>Tu clave de Pexels<input type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} /></label>
    {error && <Fallo texto={error} />}
    <button className="ancho-entero" disabled={ocupado || !clave.trim()}>{ocupado ? 'Comprobando…' : 'Guardar clave'}</button>
  </form>;
}

function Flow({ prompt, ocupado, onSubir }: { prompt: string; ocupado: boolean; onSubir: (f?: File) => void }) {
  const [texto, setTexto] = useState(prompt), [copiado, setCopiado] = useState(false);
  return <>
    <label>Petición para Google Flow<textarea rows={6} value={texto} maxLength={1500} onChange={(e) => { setTexto(e.target.value); setCopiado(false); }} /></label>
    <div className="acciones"><a className="boton secundario" href={FLOW} target="_blank" rel="noreferrer">Abrir Flow</a><button type="button" disabled={!texto.trim()} onClick={() => void navigator.clipboard.writeText(texto).then(() => setCopiado(true), () => {})}>{copiado ? 'Copiada' : 'Copiar petición'}</button></div>
    <p className="suave">Pégala en Flow con tu cuenta de Google, descarga la imagen y súbela aquí.</p>
    <Soltar ocupado={ocupado} onSubir={onSubir} />
  </>;
}
function Mias({ ruta, x, que, ocupado, onSubir, onUsar }: { ruta: string; x: ImagenesLibro; que: string; ocupado: boolean; onSubir: (f?: File) => void; onUsar: (material: string) => void }) {
  return <>
    {que && <p><b>Hace falta:</b> {que}</p>}
    <Soltar ocupado={ocupado} onSubir={onSubir} />
    {!!x.imagenes.length && <><h3>Las que ya tienes</h3><ul className="fotos">{x.imagenes.map((m) => <li key={m.id}><button type="button" disabled={ocupado} aria-label={`Usar «${m.nombre}»`} onClick={() => onUsar(m.id)}><img className={m.dibujo ? 'entera' : ''} src={`${ruta}/material/${m.id}?v=${x.v}`} alt="" loading="lazy" /></button><small className="suave">{m.nombre}{m.usada && ' · Ya está en el libro'}</small></li>)}</ul></>}
  </>;
}
function Soltar({ ocupado, onSubir }: { ocupado: boolean; onSubir: (f?: File) => void }) {
  const input = useRef<HTMLInputElement>(null), [encima, setEncima] = useState(false);
  return <>
    <button type="button" className={`zona soltar ${encima ? 'activa' : ''}`} disabled={ocupado} onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)} onDrop={(e) => { e.preventDefault(); setEncima(false); onSubir(e.dataTransfer.files[0]); }}>
      <span><b>Suelta aquí la imagen o elígela</b><small>JPG, PNG o WebP</small></span></button>
    <input ref={input} type="file" hidden accept={ADMITE} aria-label="Imagen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; onSubir(f); }} />
  </>;
}
