// Crear o cambiar un personaje: todas las opciones a la vista y el dibujo al lado. Uno guardado se guarda solo al cambiarlo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CARACTERES, COLORES, COMPLEMENTOS, GESTOS, PEINADOS, type Color, type Ficha, type Gesto } from '../../../server/src/casting/rasgos';
import { api, postJson } from '../api';
import { alAzar, FICHA_NUEVA, PROPUESTAS, type Vista } from '../casting/boceto';
import { avisarRecorte, olvidarPlantillas, Plantillas, type Recorte } from '../casting/Plantillas';
import { Retrato, type Personaje } from '../casting/Retrato';
import { Marcha, SelectorIA, useSeguir } from '../componentes/ComunTendencias';
import { Dialogo } from '../componentes/Dialogo';
import { Fallo } from '../componentes/Fallo';
import { useIA } from '../componentes/FichaProducto';
import '../casting/casting.css';

const VISTAS: [Vista, string][] = [['frente', 'De frente'], ['perfil', 'De lado'], ['espalda', 'De espaldas']];
const DE_CARACTER: Record<Ficha['caracter'], Gesto> = { curioso: 'normal', alegre: 'alegre', serio: 'serio', miedoso: 'sorpresa' };
const fichaDe = ({ nombre, oficio, peinado, complemento, caracter, colores, rasgos, siempre }: Ficha): Ficha => ({ nombre, oficio, peinado, complemento, caracter, colores, rasgos, siempre });
const subirA = (id: string, a: File) => api<Personaje>(`/api/casting/${id}/imagenes`, { method: 'POST', headers: { 'x-nombre': encodeURIComponent(a.name) }, body: a });

export function PaginaPersonaje({ id, azar }: { id?: string; azar?: boolean }) {
  const ruta = `/api/casting/${encodeURIComponent(id ?? '')}`;
  const [p, setP] = useState<Personaje | null>(null);
  const [f, setF] = useState<Ficha | null>(() => (id ? null : azar ? alAzar() : FICHA_NUEVA));
  const [guardado, setGuardado] = useState(true);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [vista, setVista] = useState<Vista>('frente');
  const [gesto, setGesto] = useState<Gesto>('normal');
  const [cambio, setCambio] = useState('');
  const [borrar, setBorrar] = useState(false);
  const [encima, setEncima] = useState(false);
  const [ia, setIa] = useIA();
  const input = useRef<HTMLInputElement>(null);
  // Lo escrito, lo último que tiene el servidor y los guardados en fila, para que no se crucen.
  const escrito = useRef<Ficha | null>(f), servidor = useRef(''), revision = useRef(0), fila = useRef<Promise<unknown>>(Promise.resolve());

  const recibir = useCallback((x: Personaje) => {
    const ficha = fichaDe(x);
    escrito.current = ficha; servidor.current = JSON.stringify(ficha); revision.current = x.revision;
    setP(x); setF(ficha); setGuardado(true);
  }, []);
  const guardar = useCallback(() => {
    const turno = fila.current.catch(() => {}).then(async () => {
      const ficha = escrito.current, texto = JSON.stringify(ficha);
      if (!id || !ficha || !servidor.current || texto === servidor.current) return;
      const x = await api<Personaje>(ruta, { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...ficha, revision: revision.current }) });
      servidor.current = texto; revision.current = x.revision;
      setP(x); setError('');
      if (JSON.stringify(escrito.current) === texto) setGuardado(true);
    });
    fila.current = turno;
    return turno;
  }, [id, ruta]);
  const guardarSolo = useCallback(() => { guardar().catch((e: Error) => setError(e.message)); }, [guardar]);
  useEffect(() => { if (id) api<Personaje>(ruta).then(recibir, (e: Error) => setError(e.message)); }, [id, ruta, recibir]);
  useEffect(() => {
    if (guardado || !id) return;
    const t = setTimeout(guardarSolo, 700);
    return () => clearTimeout(t);
  }, [f, guardado, id, guardarSolo]);
  useEffect(() => {
    window.addEventListener('pagehide', guardarSolo); window.addEventListener('plataforma-reconectada', guardarSolo);
    return () => { window.removeEventListener('pagehide', guardarSolo); window.removeEventListener('plataforma-reconectada', guardarSolo); guardarSolo(); };
  }, [guardarSolo]);

  const enCurso = p?.tarea?.estado === 'en_curso', parado = !!ocupado || enCurso;
  useSeguir(enCurso, () => api<Personaje>(ruta).then(recibir), ruta);
  const cambiar = (x: Partial<Ficha>) => { const n = { ...escrito.current!, ...x }; escrito.current = n; setF(n); setGuardado(JSON.stringify(n) === servidor.current); };
  /** Hace algo con el personaje ya guardado. Si es nuevo, antes se crea y después se abre su página. */
  const hacer = async (que: string, accion: (id: string) => Promise<Personaje | void>, sinNombre = false) => {
    setOcupado(que); setError('');
    try {
      if (id) { await guardar(); const x = await accion(id); if (x) recibir(x); setOcupado(''); return true; }
      const ficha = escrito.current!, nuevo = await postJson<Personaje>('/api/casting', { ...ficha, nombre: ficha.nombre.trim() || (sinNombre ? 'Sin nombre' : '') });
      // Aunque lo siguiente falle, el personaje ya existe: se abre su página en vez de crear otro al repetir.
      await accion(nuevo.id).catch((e: Error) => sessionStorage.setItem('casting-fallo', e.message));
      location.hash = `#/casting/p/${nuevo.id}`;
      return true;
    } catch (e) { setError((e as Error).message); setOcupado(''); window.scrollTo({ top: 0 }); return false; }
  };
  useEffect(() => { const e = id && sessionStorage.getItem('casting-fallo'); if (e) { setError(e); sessionStorage.removeItem('casting-fallo'); } }, [id]);
  const subir = (xs: File[]) => { if (xs.length && !parado) void hacer('Guardando tus imágenes', async (suyo) => { let x: Personaje | undefined; const mal: string[] = []; for (const a of xs) try { x = await subirA(suyo, a); } catch (e) { mal.push((e as Error).message); } if (x && id) recibir(x); if (mal.length) throw new Error(mal.join('\n')); }, true); };
  const subirLamina = (lamina: string, casilla: string | undefined, a: File) => void hacer('Recortando las poses', async (suyo) => {
    const x = await api<Personaje & { recorte: Recorte }>(`/api/casting/${suyo}/laminas/${lamina}${casilla ? `?casilla=${casilla}` : ''}`, { method: 'POST', headers: { 'x-nombre': encodeURIComponent(a.name) }, body: a });
    avisarRecorte(suyo, x.recorte); return x;
  }, true);
  const dibujar = (pide?: string) => hacer('Preparando el dibujo', (suyo) => postJson<Personaje>(`/api/casting/${suyo}/dibujar`, { ia, cambio: pide }));
  const eliminar = async () => {
    setOcupado('Borrando');
    try { await fila.current.catch(() => {}); await api(ruta, { method: 'DELETE' }); escrito.current = null; location.hash = '#/casting'; } catch (e) { setError((e as Error).message); setBorrar(false); setOcupado(''); }
  };

  // Las plantillas empiezan de cero en cada personaje, menos en el que se acaba de crear desde ellas.
  useEffect(() => { if (!id) olvidarPlantillas(); }, [id]);

  if (!f) return error ? <><Fallo texto={error} /><p><a href="#/casting">Volver a Casting</a></p></> : <p>Cargando…</p>;
  const opciones = <K extends 'peinado' | 'complemento' | 'caracter'>(k: K, titulo: string, xs: readonly (readonly [Ficha[K], string])[]) => (
    <fieldset className="c-campo"><legend>{titulo}</legend><div className="c-opciones">{xs.map(([v, n]) => <button type="button" key={v} aria-pressed={f[k] === v} onClick={() => { cambiar({ [k]: v } as Partial<Ficha>); if (k === 'caracter') { setVista('frente'); setGesto(DE_CARACTER[v as Ficha['caracter']]); } }}>{n}</button>)}</div></fieldset>
  );
  const color = (k: Color) => {
    const n = `Color: ${COLORES.find(([x]) => x === k)![1].toLowerCase()}`, pon = (c: string) => cambiar({ colores: { ...escrito.current!.colores, [k]: c } });
    return (
      <fieldset className="c-campo" key={k}><legend>{n}</legend><div className="c-muestras">
        {PROPUESTAS[k].map((c, i) => <button type="button" key={c} className="c-color" style={{ '--c': c } as React.CSSProperties} aria-label={`${n}, ${i + 1}`} aria-pressed={f.colores[k] === c} onClick={() => pon(c)} />)}
        <input type="color" value={f.colores[k]} aria-label={`${n}, otro`} title="Otro color" onChange={(e) => pon(e.target.value)} />
      </div></fieldset>
    );
  };
  const imagenes = p?.imagenes ?? [];
  return (
    <section>
      <p><a href="#/casting">Volver a Casting</a></p>
      <div className="c-cab">
        <div><h1>{id ? f.nombre.trim() || 'Sin nombre' : 'Crear personaje'}</h1>{id && <span className="suave" role="status">{guardado ? 'Guardado' : error ? 'Sin guardar' : 'Guardando…'}</span>}</div>
        {id ? <button className="borrar" disabled={parado} onClick={() => setBorrar(true)}>Borrar</button> : <button type="button" className="secundario" disabled={parado} onClick={() => cambiar(alAzar())}>Inventar uno al azar</button>}
      </div>
      {error && <Fallo texto={error} />}
      <div className="c-taller">
        <fieldset className="opciones" disabled={parado}>
          <div className="panel">
            <h2>Tus imágenes <small className="suave">(opcional)</small></h2>
            <p className="suave">Si ya tienes el personaje, añade sus poses y ángulos. Tu IA las mira para rellenar la ficha y para dibujarlo parecido.</p>
            <button type="button" className={`zona soltar ${encima ? 'activa' : ''}`} onClick={() => input.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)} onDrop={(e) => { e.preventDefault(); setEncima(false); subir([...e.dataTransfer.files]); }}>
              <span><b>Suelta aquí las imágenes o elígelas</b><small>JPG, PNG o WebP, hasta 12</small></span>
            </button>
            <input ref={input} type="file" multiple hidden accept=".jpg,.jpeg,.png,.webp" aria-label="Imágenes" onChange={(e) => { const xs = [...e.target.files ?? []]; e.target.value = ''; subir(xs); }} />
            {!!imagenes.length && <>
              <ul className="c-imagenes">{imagenes.map((i) => <li key={i.id}><img src={`${ruta}/imagenes/${i.id}`} alt={i.nombre} loading="lazy" /><button type="button" className="borrar" aria-label={`Quitar ${i.nombre}`} onClick={() => void hacer('Quitando la imagen', () => api<Personaje>(`${ruta}/imagenes/${i.id}`, { method: 'DELETE' }))}>Quitar</button></li>)}</ul>
            </>}
            {(!!imagenes.length || p?.poses.some((x) => /^(angulos|gestos)-/.test(x.id))) && <>
              <div className="acciones"><button type="button" onClick={() => void hacer('Preparando tus imágenes', () => postJson<Personaje>(`${ruta}/entender`, { ia }))}>Rellenar la ficha con mis imágenes</button></div>
              <p className="suave">Gasta un poco de tu IA y cambia lo que haya en la ficha, menos el nombre.</p>
            </>}
            <Plantillas f={f} p={p} parado={parado} subir={subirLamina} quitar={(x) => void hacer('Quitando la pose', () => api<Personaje>(`${ruta}/poses/${x}`, { method: 'DELETE' }))} />
          </div>
          <div className="panel">
            <div className="c-bloque"><h2>Quién es</h2>
              <label>Nombre<input value={f.nombre} maxLength={60} placeholder="Ej.: Nora" onChange={(e) => cambiar({ nombre: e.target.value })} /></label>
              <label>Qué es o a qué se dedica<input value={f.oficio} maxLength={120} placeholder="Ej.: Exploradora de ríos" onChange={(e) => cambiar({ oficio: e.target.value })} /></label>
              {opciones('caracter', 'Carácter', CARACTERES)}
            </div>
            <div className="c-bloque"><h2>Cómo es</h2>{opciones('peinado', 'Pelo', PEINADOS)}{f.peinado !== 'orejas' && f.peinado !== 'calvo' && color('pelo')}{color('piel')}</div>
            <div className="c-bloque"><h2>Qué lleva puesto</h2>{color('ropa')}{color('pantalon')}{opciones('complemento', 'Complemento', COMPLEMENTOS)}{color('acento')}</div>
            <div className="c-bloque"><h2>Los detalles</h2>
              <label>Cómo es, con detalle (opcional)<textarea rows={5} value={f.rasgos} maxLength={1500} placeholder="Ej.: cabeza grande, ojos muy redondos, botas amarillas y una brújula rota colgada del cuello" onChange={(e) => cambiar({ rasgos: e.target.value })} /></label>
              <label>Lo que nunca cambia (opcional)<input value={f.siempre} maxLength={300} placeholder="Ej.: la bufanda roja" onChange={(e) => cambiar({ siempre: e.target.value })} /></label>
              <p className="suave">Estos detalles los dibuja tu IA. El boceto solo enseña lo de arriba.</p>
            </div>
          </div>
        </fieldset>
        <div className="c-fija">
          <div className="panel">
            <div className="c-lienzo"><Retrato f={f} p={p} vista={vista} gesto={vista === 'frente' ? gesto : 'normal'} /></div>
            <div className="segmentos" role="group" aria-label="Ver">{VISTAS.map(([v, n]) => <button type="button" key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{n}</button>)}</div>
            <div className="c-gestos" role="group" aria-label="Gestos">{GESTOS.map(([g, n]) => <button type="button" key={g} aria-pressed={vista === 'frente' && gesto === g} onClick={() => { setVista('frente'); setGesto(g); }}><Retrato f={f} p={p} gesto={g} busto /><span>{n}</span></button>)}</div>
            {p?.dibujo ? <p className={p.dibujo.viejo ? 'aviso' : 'suave'}>{p.dibujo.viejo ? 'Has cambiado la ficha: este dibujo es de antes. Vuelve a dibujarlo para verlo al día.' : `Dibujado por ${p.dibujo.por}. Los colores puedes cambiarlos sin gastar IA.`}</p> : p?.poses.some((x) => /^(angulos|gestos)-/.test(x.id)) ? <p className="suave">Lo que tienes en tus láminas se ve tal cual; lo demás es un boceto. Cambiar los colores no cambia tus láminas.</p> : <p className="suave">Esto es un boceto, hecho al momento y sin IA. Ya puedes guardarlo así.</p>}
          </div>
          {ocupado && <p role="status"><b>{ocupado}…</b></p>}
          {p?.tarea && <Marcha t={p.tarea} cancelada="Cancelado. Tu personaje sigue como estaba." cancelar="/api/casting/cancelar" repetir={p.tarea.que === 'dibujar' ? () => void dibujar() : undefined} />}
          {!enCurso && <div className="panel">
            {p?.dibujo && !p.dibujo.viejo ? <>
              <label>Pedir un cambio al dibujo<textarea rows={2} value={cambio} maxLength={1000} placeholder="Ej.: la bufanda más larga y las botas más grandes" onChange={(e) => setCambio(e.target.value)} /></label>
              <SelectorIA texto="IA que dibuja" valor={ia} onChange={setIa} />
              <div className="acciones"><button type="button" disabled={parado || !cambio.trim()} onClick={() => void dibujar(cambio).then((bien) => { if (bien) setCambio(''); })}>Cambiar el dibujo</button><button type="button" className="secundario" disabled={parado} onClick={() => void dibujar()}>Dibujar de cero</button></div>
            </> : <>
              <SelectorIA texto="IA que dibuja" valor={ia} onChange={setIa} />
              <div className="acciones"><button type="button" disabled={parado || !f.nombre.trim()} onClick={() => void dibujar()}>{p?.dibujo ? 'Volver a dibujar' : 'Dibujar con mi IA'}</button>{!id && <button type="button" className="secundario" disabled={parado || !f.nombre.trim()} onClick={() => void hacer('Guardando', async () => {})}>Guardar el boceto</button>}</div>
              {!f.nombre.trim() && <p className="suave">Ponle un nombre para guardarlo.</p>}
            </>}
            {p?.dibujo?.hayAntes && <p><button type="button" className="enlace" disabled={parado} onClick={() => void hacer('Cambiando de dibujo', () => postJson<Personaje>(`${ruta}/volver`, {}))}>Volver al dibujo de antes</button></p>}
          </div>}
        </div>
      </div>
      {borrar && p && (
        <Dialogo titulo="¿Borrar este personaje?" peligro ocupado={!!ocupado} onCerrar={() => setBorrar(false)}>
          <p><b>{p.nombre}</b></p>
          <p>Se borra <b>para siempre</b>, con su dibujo{!!imagenes.length && ' y las copias de tus imágenes'}{!!p.poses.length && ' y tus poses recortadas'}. No se puede deshacer.</p>
          <div className="acciones"><button className="secundario" disabled={!!ocupado} onClick={() => setBorrar(false)} autoFocus>Cancelar</button><button className="peligro" disabled={!!ocupado} onClick={() => void eliminar()}>{ocupado ? 'Borrando…' : 'Borrar definitivamente'}</button></div>
        </Dialogo>
      )}
    </section>
  );
}
