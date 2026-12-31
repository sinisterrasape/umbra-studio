// El diseño de un libro: plantilla, portada, color y tamaño, con la página real al lado, y la descarga en PDF, EPUB o todo junto.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, postJson } from '../api';
import { graves } from '../componentes/Revision';
import { useSeguir } from '../componentes/ComunTendencias';
import { Dialogo } from '../componentes/Dialogo';
import '../libro/libro.css';
import { conTexto } from '../libro/Bloques';
import { Buscador, MarchaPlantilla, SuPlantilla } from '../libro/MasPlantillas';
import { Pagina } from '../libro/Pagina';
import type { Vista } from '../libro/usarLibro';
import { Puerta } from './EditorLibro';
import type { CatalogoLibro, DetalleProducto, FalloLibro, DisenoLibro as Diseno, Libro } from '../tipos';

type Campos = Diseno & { titulo: string; subtitulo: string };
const GRUPOS = [['', 'Todas'], ['guia', 'Guías'], ['elegante', 'Elegantes'], ['informe', 'Informes'], ['oscura', 'Oscuras']];
const COLORES = [['#1d5fa8', 'Azul'], ['#13708a', 'Turquesa'], ['#0e6b4a', 'Verde'], ['#d9730d', 'Naranja'], ['#c62828', 'Rojo'], ['#b0306a', 'Rosa'], ['#6b4bb0', 'Morado'], ['#7a4a1c', 'Marrón'], ['#30343b', 'Gris']];
const TAMANOS = [['a5', 'A5', '14,8 × 21 cm. Para el móvil y la tableta'], ['15x23', '15 × 23', '15,2 × 22,9 cm. El de los libros'], ['a4', 'A4', '21 × 29,7 cm. Para imprimir en casa']] as const;
const DESCARGAS = [['pdf', 'PDF', 'Con tu plantilla, tal como lo ves aquí.'], ['epub', 'EPUB', 'Para Kindle, Apple Books y otros lectores. La letra y las páginas las pone cada lector: conserva tu portada, tu color y tus imágenes.'], ['zip', 'Todo junto', 'Un ZIP con el PDF, el EPUB, la portada en grande y las imágenes.']] as const;

export function DisenoLibro({ id }: { id: string }) {
  const ruta = `/api/productos/${encodeURIComponent(id)}`, volver = `#/productos/p/${encodeURIComponent(id)}`;
  const [l, setL] = useState<Libro | null>(null), [cat, setCat] = useState<CatalogoLibro | null>(null), [d, setD] = useState<Campos | null>(null);
  const [guardado, setGuardado] = useState(true), [error, setError] = useState(''), [subiendo, setSubiendo] = useState(false);
  const [vista, setVista] = useState<Vista | null>(null), [fallo, setFallo] = useState(''), [ver, setVer] = useState<'diseno' | 'pagina'>('diseno');
  const [grupo, setGrupo] = useState(''), [mira, setMira] = useState({ donde: 'portada', vez: 0 }), [bajar, setBajar] = useState(false), [buscar, setBuscar] = useState(false);
  const escrito = useRef<Campos | null>(null), servidor = useRef<Campos | null>(null), fila = useRef<Promise<unknown>>(Promise.resolve()), archivo = useRef<HTMLInputElement>(null);
  useEffect(() => { document.documentElement.classList.add('con-editor'); return () => document.documentElement.classList.remove('con-editor'); }, []);

  useEffect(() => {
    Promise.all([api<Libro>(`${ruta}/libro`), api<CatalogoLibro>('/api/productos/plantillas')]).then(([x, c]) => {
      const suyo = { ...x.diseno, plantilla: (c.plantillas.find((p) => p.id === x.diseno.plantilla) ?? c.plantillas[0]).id, titulo: x.titulo || x.nombre, subtitulo: x.subtitulo };
      servidor.current = escrito.current = suyo; setL(x); setCat(c); setD(suyo);
    }, (e: Error) => setError(e.message));
  }, [ruta]);
  /** Guarda lo elegido, uno detrás de otro para que no se crucen. */
  const guardar = useCallback(() => {
    const turno = fila.current.catch(() => {}).then(async () => {
      const x = escrito.current;
      if (!x || x === servidor.current) return;
      const y = await api<Libro>(`${ruta}/libro/diseno`, { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(x) });
      servidor.current = x; setL(y); setError(''); setGuardado(escrito.current === x);
    });
    fila.current = turno;
    return turno;
  }, [ruta]);
  const guardarSolo = useCallback(() => { guardar().catch((e: Error) => setError(e.message)); }, [guardar]);
  useEffect(() => { if (guardado) return; const t = setTimeout(guardarSolo, 350); return () => clearTimeout(t); }, [d, guardado, guardarSolo]);
  useEffect(() => {
    window.addEventListener('pagehide', guardarSolo); window.addEventListener('plataforma-reconectada', guardarSolo);
    return () => { window.removeEventListener('pagehide', guardarSolo); window.removeEventListener('plataforma-reconectada', guardarSolo); guardarSolo(); };
  }, [guardarSolo]);
  const refrescar = useCallback(() => api<Libro>(`${ruta}/libro`).then(setL), [ruta]);

  const enCurso = cat?.tarea?.estado === 'en_curso', vez = cat?.plantillas.find((p) => p.id === d?.plantilla)?.vez;
  useSeguir(enCurso, () => api<CatalogoLibro>('/api/productos/plantillas').then(setCat), 'plantillas');

  // La página se maqueta cuando lo elegido ya está guardado; solo vale la última.
  const instalado = !!l?.typst.instalado;
  useEffect(() => {
    if (!instalado || !guardado) return;
    let vale = true;
    api<Vista>(`${ruta}/vista`).then((v) => { if (vale) { setVista({ ...v, marcas: { ...v.marcas, portada: 1 } }); setFallo(''); } }, (e: Error) => { if (vale) setFallo(e.message); });
    return () => { vale = false; };
  }, [ruta, instalado, guardado, d, vez]);

  if (!l || !d || !cat) return <Puerta volver={volver}>{error ? <p className="error" role="alert">{error}</p> : <p>Cargando…</p>}</Puerta>;
  if (!l.aprobado) return <Puerta volver={volver}><h1>{l.nombre}</h1><p>El diseño se abre cuando apruebas el índice. Ve al libro, revísalo y pulsa «Aprobar el índice».</p></Puerta>;

  const poner = (x: Partial<Campos>, donde?: string) => {
    const y = { ...escrito.current!, ...x };
    escrito.current = y; setD(y); setGuardado(false);
    if (donde) setMira((m) => ({ donde, vez: m.vez + 1 }));
  };
  const muestra = (l.capitulos.find((c) => conTexto(c)) ?? l.capitulos[0])?.id ?? 'portada';
  const plantilla = cat.plantillas.find((p) => p.id === d.plantilla) ?? cat.plantillas[0], portada = cat.portadas.find((p) => p.id === d.portada) ?? cat.portadas[0];
  const color = d.color || plantilla.color, propio = !!d.color && !COLORES.some(([c]) => c === d.color);
  const subir = async (f?: File) => {
    if (!f) return;
    setSubiendo(true); setError('');
    try {
      const antes = new Set(l.imagenes.map((i) => i.id));
      await api<DetalleProducto>(`${ruta}/material`, { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f });
      const x = await api<Libro>(`${ruta}/libro`), nueva = x.imagenes.find((i) => !antes.has(i.id));
      setL(x);
      if (nueva) poner({ imagen: nueva.id }, 'portada');
    } catch (e) { setError((e as Error).message); } finally { setSubiendo(false); }
  };

  return (
    <div className="libro" data-ver={ver}>
      <header>
        <a className="boton secundario" href={volver}>Salir</a>
        <h1>{l.nombre}</h1>
        <span className="suave" role="status">{guardado ? 'Guardado' : error ? 'Sin guardar' : 'Guardando…'}</span>
        <div className="ordenes-libro">
          <a className="boton secundario" href={`${volver}/editor`}>Editar el texto</a>
          <button type="button" onClick={() => setBajar(true)}>Descargar</button>
        </div>
      </header>
      <div className="movil">
        <div className="segmentos" role="group" aria-label="Ver"><button type="button" aria-pressed={ver === 'diseno'} onClick={() => setVer('diseno')}>Diseño</button><button type="button" aria-pressed={ver === 'pagina'} onClick={() => setVer('pagina')}>Página</button></div>
      </div>
      <div className="mesa de-diseno">
        <section className="escribir disenar" aria-label="Diseño">
          {error && <p className="error" role="alert">{error}</p>}
          <h2>Plantilla</h2>
          <div><div className="segmentos" role="group" aria-label="Tipo de plantilla">{[...GRUPOS, ...(cat.plantillas.some((p) => p.de) ? [['mia', 'Tuyas']] : [])].map(([g, nombre]) => <button key={g} type="button" aria-pressed={grupo === g} onClick={() => setGrupo(g)}>{nombre}</button>)}</div></div>
          <div className="muestras" role="group" aria-label="Plantillas">
            {cat.plantillas.filter((p) => !grupo || p.grupo === grupo).map((p) => <button key={p.id} type="button" aria-pressed={p.id === plantilla.id} onClick={() => poner({ plantilla: p.id }, muestra)}>
              <img src={p.de ? `/api/productos/plantillas/${p.id}/muestra?v=${p.vez}` : `/plantillas/${p.id}.webp`} alt="" width="320" height="454" loading="lazy" /><b>{p.nombre}</b><small>{p.texto}</small>
            </button>)}
          </div>

          <MarchaPlantilla c={cat} enUso={plantilla.id} onCambio={setCat} onUsar={(x) => poner({ plantilla: x }, muestra)} />
          {plantilla.de && <SuPlantilla key={plantilla.id} p={plantilla} libro={id} ocupado={enCurso} onCambio={setCat} onQuitada={(c) => { setCat(c); setGrupo(''); poner({ plantilla: c.plantillas[0].id }, muestra); }} />}
          <div className="acciones"><button type="button" className="secundario buscar-mas" disabled={enCurso || !instalado} onClick={() => setBuscar(true)}>Buscar más plantillas</button></div>
          {!instalado && <p className="suave">Para buscar más, antes pulsa «Preparar la página», junto al libro.</p>}

          <h2>Color</h2>
          <div className="colores" role="group" aria-label="Color">
            <button type="button" className="de-plantilla" aria-pressed={!d.color} onClick={() => poner({ color: '' })}><i style={{ background: plantilla.color }} />El de la plantilla</button>
            {COLORES.map(([c, nombre]) => <button key={c} type="button" className="color" aria-label={nombre} title={nombre} aria-pressed={d.color === c} style={{ background: c }} onClick={() => poner({ color: c })} />)}
            <label className="de-plantilla" data-puesto={propio || undefined}><input type="color" value={color} onChange={(e) => poner({ color: e.target.value })} />Otro</label>
          </div>

          <h2>Portada</h2>
          <div className="muestras" role="group" aria-label="Portadas">
            {cat.portadas.map((p) => <button key={p.id} type="button" aria-pressed={p.id === portada.id} onClick={() => poner({ portada: p.id }, 'portada')}><img src={`/plantillas/portada-${p.id}.webp`} alt="" width="320" height="454" loading="lazy" /><b>{p.nombre}</b></button>)}
          </div>
          {portada.foto && <div className="imagen-portada">
            <label>Imagen de la portada
              <select value={d.imagen ?? ''} onChange={(e) => poner({ imagen: e.target.value || null }, 'portada')}>
                <option value="">Sin imagen: un dibujo con tu color</option>
                {l.imagenes.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
              </select>
            </label>
            <button type="button" className="secundario" disabled={subiendo} onClick={() => archivo.current?.click()}>{subiendo ? 'Subiendo…' : 'Subir otra'}</button>
            <input ref={archivo} type="file" hidden accept=".jpg,.jpeg,.png,.webp" aria-label="Subir imagen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void subir(f); }} />
          </div>}
          <label>Título<input value={d.titulo} maxLength={200} onChange={(e) => poner({ titulo: e.target.value }, 'portada')} /></label>
          <label>Subtítulo<input value={d.subtitulo} maxLength={300} onChange={(e) => poner({ subtitulo: e.target.value }, 'portada')} /></label>
          <label>Autor o marca<input value={d.autor} maxLength={80} placeholder="Opcional" onChange={(e) => poner({ autor: e.target.value }, 'portada')} /></label>

          <h2>Tamaño de la página</h2>
          <div className="tamanos" role="group" aria-label="Tamaño de la página">
            {TAMANOS.map(([t, nombre, texto]) => <button key={t} type="button" aria-pressed={d.tamano === t} onClick={() => poner({ tamano: t })}><b>{nombre}</b><small>{texto}</small></button>)}
          </div>
        </section>
        <section className="al-lado" aria-label="Así queda la página">
          <Pagina ruta={ruta} vista={vista} fallo={fallo} typst={l.typst} bloque={null} capitulo={mira.donde} vez={mira.vez} alDia={guardado} onTypst={refrescar} />
        </section>
      </div>
      {buscar && <Buscador onEmpieza={setCat} onCerrar={() => setBuscar(false)} />}
      {bajar && <Descargar libro={l} ruta={ruta} antes={guardar} revision={`${volver}/revision`} onCerrar={() => setBajar(false)} />}
    </div>
  );
}

function Descargar({ libro, ruta, antes, revision, onCerrar }: { libro: Libro; ruta: string; antes: () => Promise<unknown>; revision: string; onCerrar: () => void }) {
  const [haciendo, setHaciendo] = useState(''), [hecho, setHecho] = useState<Record<string, string>>({}), [error, setError] = useState(''), [mal, setMal] = useState<FalloLibro[] | null>(null), listo = libro.typst.instalado, primera = useRef(antes);
  // Se revisa siempre antes de descargar. No gasta IA.
  useEffect(() => { if (listo) primera.current().then(() => postJson<DetalleProducto>(`${ruta}/revision`, {})).then((d) => setMal(graves(d.revision)), (e: Error) => setError(e.message)); }, [ruta, listo]);
  const bajar = async (que: string) => {
    setHaciendo(que); setError('');
    try {
      await antes();
      const r = await postJson<{ url: string; tam: number }>(`${ruta}/exportar/${que}`, {});
      const a = document.createElement('a'); a.href = r.url; a.download = ''; document.body.append(a); a.click(); a.remove();
      setHecho((h) => ({ ...h, [que]: r.tam < 1e6 ? `${Math.max(1, Math.round(r.tam / 1e3))} KB` : `${(r.tam / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} MB` }));
    } catch (e) { setError((e as Error).message); } finally { setHaciendo(''); }
  };
  return (
    <Dialogo titulo="Descargar el libro" ocupado={!!haciendo} onCerrar={onCerrar}>
      {listo && !mal && !error && <p role="status">Revisando el libro…</p>}
      {mal?.length === 0 && <p role="status" className="suave">Revisado: nada grave por arreglar.</p>}
      {!!mal?.length && <div className="aviso" role="status"><p><b>{mal.length === 1 ? 'Queda un fallo grave' : `Quedan ${mal.length} fallos graves`}. La descarga se abre al arreglarlo{mal.length > 1 && 's'}.</b></p><ul>{[...new Set(mal.map((f) => f.que))].map((q) => { const n = mal.filter((f) => f.que === q).length; return <li key={q}>{q}{n > 1 && ` (${n})`}</li>; })}</ul><p><a href={revision}>Ver la revisión</a></p></div>}
      {!listo && <p className="aviso">Falta preparar la página: ciérralo y pulsa «Preparar la página», a la derecha.</p>}
      <ul className="descargas">
        {DESCARGAS.map(([que, nombre, texto]) => <li key={que}><div><b>{nombre}</b><small>{texto}</small>{hecho[que] && <small className="ok" role="status">Descargado: {hecho[que]}</small>}</div>
          <button type="button" className={que === 'zip' ? '' : 'secundario'} disabled={!listo || !!haciendo || !mal || mal.length > 0} aria-label={`Descargar ${nombre}`} onClick={() => void bajar(que)}>{haciendo === que ? 'Preparando…' : 'Descargar'}</button></li>)}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="acciones"><button type="button" className="secundario" disabled={!!haciendo} onClick={onCerrar}>Cerrar</button></div>
    </Dialogo>
  );
}
