// Crear o cambiar un personaje: todas las opciones a la vista y el dibujo al lado. Uno guardado se guarda solo al cambiarlo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { COLORES, COMPLEMENTOS, GESTOS, NOMBRES_PARTE, PARTES, type Color, type Ficha, type Gesto, type Parte } from '../../../server/src/casting/rasgos';
import { api, postJson } from '../api';
import { alAzar, FICHA_NUEVA, PROPUESTAS } from '../casting/azar';
import { Figura, MOVIMIENTOS, type Vista } from '../casting/Figura';
import { avisarRecorte, olvidarPlantillas, Plantillas, type Recorte } from '../casting/Plantillas';
import { Retrato, type Personaje } from '../casting/Retrato';
import { Marcha, SelectorIA, useSeguir } from '../componentes/ComunTendencias';
import { Dialogo } from '../componentes/Dialogo';
import { Fallo } from '../componentes/Fallo';
import { useIA } from '../componentes/FichaProducto';
import '../casting/casting.css';

const VISTAS: [Vista, string][] = [['frente', 'De frente'], ['tres', 'Girado'], ['perfil', 'De lado'], ['espalda', 'De espaldas']];
const DE_CARACTER: Record<Ficha['caracter'], Gesto> = { curioso: 'normal', alegre: 'alegre', serio: 'serio', miedoso: 'sorpresa' };
const fichaDe = (x: Ficha) => Object.fromEntries(['nombre', 'oficio', ...Object.keys(PARTES), 'complementos', 'colores', 'rasgos', 'siempre'].map((k) => [k, x[k as keyof Ficha]])) as unknown as Ficha;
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
  const [mueve, setMueve] = useState('quieto');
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
  const opciones = (k: Parte) => (
    <fieldset className="c-campo"><legend>{NOMBRES_PARTE[k]}</legend><div className="c-opciones">{PARTES[k].map(([v, n]) => <button type="button" key={v} aria-pressed={f[k] === v} onClick={() => { cambiar({ [k]: v } as Partial<Ficha>); if (k === 'caracter') { setGesto(DE_CARACTER[v as Ficha['caracter']]); } }}>{n}</button>)}</div></fieldset>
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
  const complementos = (
    <fieldset className="c-campo"><legend>Complementos (puedes poner varios)</legend>
      <div className="c-opciones">{COMPLEMENTOS.map(([k, n]) => { const si = k in f.complementos; return <button type="button" key={k} aria-pressed={si} onClick={() => { const { [k]: _, ...resto } = escrito.current!.complementos; cambiar({ complementos: si ? resto : { ...resto, [k]: f.colores.acento } }); }}>{n}</button>; })}</div>
      {!!Object.keys(f.complementos).length && <div className="c-tonos">{COMPLEMENTOS.filter(([k]) => f.complementos[k]).map(([k, n]) => <label key={k}>{n}<input type="color" value={f.complementos[k]} onChange={(e) => cambiar({ complementos: { ...escrito.current!.complementos, [k]: e.target.value } })} /></label>)}</div>}
    </fieldset>
  );
  const imagenes = p?.imagenes ?? [], suyas = !!p?.dibujo || !!p?.poses.some((x) => /^(angulos|gestos)-/.test(x.id));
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
            <p className="suave">Si ya tienes el personaje, añade sus poses y ángulos. Tu IA las mira enteras (cuerpo, pelo, ropa, colores y lo que lleva) y rellena la ficha por ti.</p>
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
              <p className="suave">Gasta un poco de tu IA. Cambia toda la ficha menos el nombre, y la compara con tus imágenes antes de terminar.</p>
            </>}
            <Plantillas f={f} p={p} parado={parado} subir={subirLamina} quitar={(x) => void hacer('Quitando la pose', () => api<Personaje>(`${ruta}/poses/${x}`, { method: 'DELETE' }))} />
          </div>
          <div className="panel">
            <div className="c-bloque"><h2>Quién es</h2>
              <label>Nombre<input value={f.nombre} maxLength={60} placeholder="Ej.: Nora" onChange={(e) => cambiar({ nombre: e.target.value })} /></label>
              <label>Qué es o a qué se dedica<input value={f.oficio} maxLength={120} placeholder="Ej.: Exploradora de ríos" onChange={(e) => cambiar({ oficio: e.target.value })} /></label>
              {opciones('caracter')}
            </div>
            <div className="c-bloque"><h2>Cómo es</h2>{opciones('complexion')}{opciones('silueta')}{opciones('pecho')}{opciones('facciones')}{opciones('proporcion')}{opciones('estatura')}{color('piel')}{opciones('peinado')}{(f.peinado !== 'calvo' || f.barba !== 'nada') && color('pelo')}{opciones('barba')}{color('ojos')}{opciones('orejas')}</div>
            <div className="c-bloque"><h2>Qué lleva puesto</h2>{opciones('arriba')}{f.arriba !== 'nada' && color('ropa')}{f.arriba !== 'vestido' && <>{opciones('abajo')}{color('pantalon')}</>}{opciones('calzado')}{f.calzado !== 'descalzo' && color('zapatos')}{opciones('manos')}{f.manos !== 'nada' && color('manos')}{complementos}{color('acento')}</div>
            <div className="c-bloque"><h2>Los detalles</h2>
              <label>Cómo es, con detalle (opcional)<textarea rows={5} value={f.rasgos} maxLength={1500} placeholder="Ej.: cabeza grande, ojos muy redondos, botas amarillas y una brújula rota colgada del cuello" onChange={(e) => cambiar({ rasgos: e.target.value })} /></label>
              <label>Lo que nunca cambia (opcional)<input value={f.siempre} maxLength={300} placeholder="Ej.: la bufanda roja" onChange={(e) => cambiar({ siempre: e.target.value })} /></label>
              <p className="suave">Lo que no cabe arriba: un tatuaje, un dibujo en la ropa, un objeto. Tu IA lo añade en cada vídeo; la figura de al lado no lo enseña.</p>
            </div>
          </div>
        </fieldset>
        <div className="c-fija">
          <div className="panel">
            <h2>{suyas ? 'En tus vídeos' : 'Así se mueve en tus vídeos'}</h2>
            <div className="c-lienzo"><Figura f={f} vista={vista} gesto={gesto} mueve={mueve} vivo alto={460} ancho={460} /></div>
            <div className="segmentos" role="group" aria-label="Ver">{VISTAS.map(([v, n]) => <button type="button" key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{n}</button>)}</div>
            <div className="segmentos" role="group" aria-label="Movimiento">{MOVIMIENTOS.map(([m, n]) => <button type="button" key={m} aria-pressed={mueve === m} onClick={() => setMueve(m)}>{n}</button>)}</div>
            <div className="c-gestos" role="group" aria-label="Gestos">{GESTOS.map(([g, n]) => <button type="button" key={g} aria-pressed={gesto === g} onClick={() => setGesto(g)}><Figura f={f} gesto={g} busto ancho={180} alto={180} /><span>{n}</span></button>)}</div>
            <p className="suave">Cada estilo lo dibuja con su propio trazo, con estos mismos rasgos y colores. Cambiar la ficha no gasta IA.</p>
            {suyas && <><h3>{p?.dibujo ? 'El dibujo de tu IA' : 'Tus láminas'}</h3><div className="c-original">{(['frente', 'perfil', 'espalda'] as const).map((v) => <Retrato key={v} f={f} p={p} vista={v} />)}</div></>}
            {p?.dibujo && <p className={p.dibujo.viejo ? 'aviso' : 'suave'}>{p.dibujo.viejo ? 'Has cambiado la ficha: este dibujo es de antes. Vuelve a dibujarlo para verlo al día.' : `Dibujado por ${p.dibujo.por}. Los colores puedes cambiarlos sin gastar IA.`}</p>}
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
              <div className="acciones"><button type="button" disabled={parado || !f.nombre.trim()} onClick={() => void dibujar()}>{p?.dibujo ? 'Volver a dibujar' : 'Dibujar con mi IA'}</button>{!id && <button type="button" className="secundario" disabled={parado || !f.nombre.trim()} onClick={() => void hacer('Guardando', async () => {})}>Guardar</button>}</div>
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
