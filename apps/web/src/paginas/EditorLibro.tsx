// El editor de un libro: capítulos a la izquierda, el texto por bloques en el centro y la página real al lado.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../api';
import { useSeguir } from '../componentes/ComunTendencias';
import { ConseguirImagen } from '../componentes/ConseguirImagen';
import { Dialogo } from '../componentes/Dialogo';
import { Versiones } from '../componentes/Versiones';
import { conTexto, Editable, nombreDe, nuevoBloque, NUEVOS, type TipoBloque } from '../libro/Bloques';
import { PedirCambio, Propuesta } from '../libro/ConIA';
import '../libro/libro.css';
import { Pagina } from '../libro/Pagina';
import { useLibro } from '../libro/usarLibro';
import type { Bloque, CapituloLibro, DetalleProducto, Libro } from '../tipos';

type Campo = HTMLTextAreaElement;
/** Cambia lo escrito en un campo como si se hubiera tecleado. */
function escribirEn(c: Campo, desde: number, hasta: number, texto: string, elegir: [number, number]) {
  c.focus(); c.setRangeText(texto, desde, hasta); c.setSelectionRange(...elegir);
  c.dispatchEvent(new Event('input', { bubbles: true }));
}
/** Pone o quita negrita (**) o cursiva (*) en lo seleccionado. */
function marcar(c: Campo, m: string) {
  let a = c.selectionStart, b = c.selectionEnd; const v = c.value;
  while (a < b && /\s/.test(v[a])) a++;
  while (b > a && /\s/.test(v[b - 1])) b--;
  const x = v.slice(a, b), l = m.length;
  if (v.slice(a - l, a) === m && v.slice(b, b + l) === m && (l > 1 || v[a - 2] !== '*')) escribirEn(c, a - l, b + l, x, [a - l, b - l]);
  else escribirEn(c, a, b, `${m}${x || 'texto'}${m}`, [a + l, a + l + (x || 'texto').length]);
}

export function EditorLibro({ id, capitulo = '', bloque = '' }: { id: string; capitulo?: string; bloque?: string }) {
  const u = useLibro(id), { l, caps } = u, volver = `#/productos/p/${encodeURIComponent(id)}`;
  const [cual, setCual] = useState(capitulo), [activo, setActivo] = useState<string | null>(null), [ver, setVer] = useState<'texto' | 'pagina'>('texto');
  const [versiones, setVersiones] = useState(false), [enlace, setEnlace] = useState<{ c: Campo; a: number; b: number } | null>(null), [quitado, setQuitado] = useState(false), [pedida, setPedida] = useState<Bloque | null>(null);
  const zona = useRef<HTMLElement>(null), ultimo = useRef<Campo | null>(null);
  useEffect(() => { document.documentElement.classList.add('con-editor'); return () => document.documentElement.classList.remove('con-editor'); }, []);
  const cap = caps.find((c) => c.id === cual) ?? caps[0], p = l?.propuesta ?? null, pensando = p?.estado === 'en_curso';
  // Mientras la IA escribe el libro solo se lee: lo que llega del servidor es lo último.
  const escribiendo = !!l?.escribiendo;
  useSeguir(escribiendo, u.releer, `${id}/escritura`);
  useSeguir(pensando, u.refrescar, `${id}/propuesta`);
  const abrir = useCallback((c: string, b: string | null = null) => { setCual(c); setActivo(b); setQuitado(false); }, []);

  // Si llega desde la revisión, abre el bloque que hay que arreglar.
  const cargado = !!l;
  useEffect(() => { if (cargado && bloque) { setActivo(bloque); setTimeout(() => { const x = zona.current?.querySelector<HTMLElement>(`[data-bloque="${CSS.escape(bloque)}"]`); x?.scrollIntoView({ block: 'center' }); x?.querySelector<HTMLElement>('textarea, select')?.focus({ preventScroll: true }); }, 150); } }, [cargado, bloque]);

  const atras = useCallback((que: 'deshacer' | 'rehacer') => { const c = u[que](); if (c) setCual(c); setQuitado(false); }, [u.deshacer, u.rehacer]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement, k = e.key.toLowerCase(), campo = t.matches?.('input, textarea, select'), suyo = t.matches?.('[data-rico]');
      if (escribiendo) return;
      if ((k === 'z' || k === 'y') && (!campo || suyo || t.matches('[data-titulo]')) && !document.querySelector('.velo')) { e.preventDefault(); atras(k === 'y' || e.shiftKey ? 'rehacer' : 'deshacer'); }
      if (suyo && (k === 'b' || k === 'i')) { e.preventDefault(); marcar(t as Campo, k === 'b' ? '**' : '*'); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [atras, escribiendo]);

  if (!l) return <Puerta volver={volver}>{u.error ? <p className="error" role="alert">{u.error}</p> : <p>Cargando…</p>}</Puerta>;
  if (!l.aprobado || !cap) return <Puerta volver={volver}><h1>{l.nombre}</h1><p>El editor se abre cuando apruebas el índice. Ve al libro, revísalo y pulsa «Aprobar el índice».</p></Puerta>;

  const cambiarCap = (c: CapituloLibro, clave?: string) => u.cambiar(u.escrito.current.map((x) => (x.id === c.id ? c : x)), clave);
  const poner = (bloques: Bloque[], clave?: string) => cambiarCap({ ...u.escrito.current.find((x) => x.id === cap.id)!, bloques }, clave);
  const cambiarBloque = (b: Bloque, campo?: string) => poner(u.escrito.current.find((x) => x.id === cap.id)!.bloques.map((x) => (x.id === b.id ? b : x)), campo && `${b.id}/${campo}`);
  const enfocar = (b: string) => setTimeout(() => { const x = zona.current?.querySelector<HTMLElement>(`[data-bloque="${b}"]`); x?.scrollIntoView({ block: 'nearest' }); x?.querySelector<HTMLElement>('textarea, select')?.focus(); });
  const anadir = (t: TipoBloque) => {
    const b = nuevoBloque(t), n = cap.bloques.findIndex((x) => x.id === activo), en = n < 0 ? cap.bloques.length : n + 1;
    poner([...cap.bloques.slice(0, en), b, ...cap.bloques.slice(en)]); setActivo(b.id); setQuitado(false); enfocar(b.id);
  };
  const mover = (de: number, a: number) => { const x = [...cap.bloques]; x.splice(a, 0, ...x.splice(de, 1)); poner(x); };
  const quitar = (b: Bloque) => { poner(cap.bloques.filter((x) => x.id !== b.id)); setActivo(null); setQuitado(true); };
  const dar = (m: string) => { const c = ultimo.current; if (c?.isConnected) marcar(c, m); };
  const subir = async (f: File) => {
    const antes = new Set(l.imagenes.map((i) => i.id));
    const x = await u.hacer(async () => { await api<DetalleProducto>(`${u.ruta}/material`, { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f }); return api<Libro>(`${u.ruta}/libro`); });
    return x?.imagenes.find((i) => !antes.has(i.id))?.id ?? null;
  };
  const descartar = () => u.hacer(() => api<Libro>(`${u.ruta}/libro/propuesta`, { method: 'DELETE' }));
  const aceptar = () => { if (p?.despues) cambiarBloque(p.despues); void descartar(); };
  const nuevoCapitulo = async () => { const x = await u.pedir('capitulos', {}, true); if (x) abrir(x.capitulos.at(-1)!.id); };
  const deOtro = p && (p.capitulo !== cap.id || !cap.bloques.some((b) => b.id === p.antes.id)) ? caps.find((c) => c.id === p.capitulo && c.bloques.some((b) => b.id === p.antes.id)) : null;

  return (
    <div className="libro" data-ver={ver}>
      <header>
        <a className="boton secundario" href={volver}>Salir</a>
        <h1>{l.nombre}</h1>
        <span className="suave" role="status">{u.guardado ? 'Guardado' : u.error ? 'Sin guardar' : 'Guardando…'}</span>
        <div className="ordenes-libro">
          <button type="button" className="secundario" disabled={escribiendo || !u.puede.deshacer} title="Ctrl+Z" onClick={() => atras('deshacer')}>Deshacer</button>
          <button type="button" className="secundario" disabled={escribiendo || !u.puede.rehacer} title="Ctrl+Y" onClick={() => atras('rehacer')}>Rehacer</button>
          <button type="button" className="secundario" onClick={() => setVersiones(true)}>Versiones</button>
          <a className="boton secundario" title="Diseño y descarga" href={`${volver}/diseno`}>Diseño</a>
        </div>
      </header>
      <div className="movil">
        <select aria-label="Capítulo" value={cap.id} onChange={(e) => abrir(e.target.value)}>{caps.map((c, n) => <option key={c.id} value={c.id}>{n + 1}. {c.titulo}</option>)}</select>
        <div className="segmentos" role="group" aria-label="Ver"><button type="button" aria-pressed={ver === 'texto'} onClick={() => setVer('texto')}>Texto</button><button type="button" aria-pressed={ver === 'pagina'} onClick={() => setVer('pagina')}>Página</button></div>
      </div>
      <div className="mesa">
        <nav aria-label="Capítulos">
          <ol>{caps.map((c, n) => <li key={c.id}><button type="button" aria-current={c.id === cap.id || undefined} onClick={() => abrir(c.id)}><span>{n + 1}. {c.titulo || 'Sin título'}</span><i className={conTexto(c) ? 'hecho' : ''} role="img" aria-label={conTexto(c) ? 'Con texto' : 'Sin escribir'} /></button></li>)}</ol>
          <button type="button" className="secundario" disabled={u.ocupado || escribiendo || caps.length >= 40} onClick={() => void nuevoCapitulo()}>+ Capítulo</button>
          <p className="leyenda-libro"><span><i className="hecho" />Con texto</span><span><i />Sin escribir</span></p>
        </nav>
        <section className="escribir" ref={zona} aria-label="Texto" onFocus={(e) => { const t = e.target as HTMLElement; if (t.matches('[data-rico]')) ultimo.current = t as Campo; }}>
          {escribiendo && <p className="aviso ia-escribe" role="status">Tu IA está escribiendo el libro. Puedes leerlo; para cambiarlo, espera a que termine o párala desde <a href={volver}>el libro</a>.</p>}
          <fieldset className="opciones" disabled={escribiendo}>
          <div className="formato" role="toolbar" aria-label="Añadir y dar formato" onMouseDown={(e) => { if ((e.target as HTMLElement).closest('[data-formato]')) e.preventDefault(); }}>
            {NUEVOS.map(([t, nombre]) => <button key={t} type="button" onClick={() => anadir(t)}>+ {nombre}</button>)}
            <span className="hueco" />
            <button type="button" data-formato disabled={!activo} title="Ctrl+B" onClick={() => dar('**')}><b>Negrita</b></button>
            <button type="button" data-formato disabled={!activo} title="Ctrl+I" onClick={() => dar('*')}><em>Cursiva</em></button>
            <button type="button" data-formato disabled={!activo} onClick={() => { const c = ultimo.current; if (c?.isConnected) setEnlace({ c, a: c.selectionStart, b: c.selectionEnd }); }}>Enlace</button>
          </div>
          {u.error && <p className="error" role="alert">{u.error}</p>}
          {deOtro && <p className="aviso">{pensando ? 'Tu IA está cambiando un bloque' : 'Hay un cambio de tu IA esperando'} en «{deOtro.titulo}». <button type="button" className="enlace" onClick={() => { abrir(deOtro.id, p!.antes.id); enfocar(p!.antes.id); }}>Ver</button></p>}
          <input data-titulo className="titulo-capitulo" aria-label="Título del capítulo" value={cap.titulo} maxLength={200} onFocus={() => setActivo(null)} onChange={(e) => cambiarCap({ ...cap, titulo: e.target.value }, `${cap.id}/titulo`)} />
          {cap.resumen && <p className="suave">De qué va: {cap.resumen}</p>}
          {cap.bloques.map((b, n) => {
            const suya = p && p.capitulo === cap.id && p.antes.id === b.id ? p : null;
            return (
              <div key={b.id} data-bloque={b.id} className={`bloque-libro ${activo === b.id ? 'elegido' : ''}`} onFocusCapture={() => { setActivo(b.id); setQuitado(false); }}>
                <div className="cabeza"><small>{nombreDe(b)}</small>
                  <button type="button" className="secundario" disabled={!n} aria-label={`Subir ${nombreDe(b)}`} onClick={() => mover(n, n - 1)}>↑</button>
                  <button type="button" className="secundario" disabled={n === cap.bloques.length - 1} aria-label={`Bajar ${nombreDe(b)}`} onClick={() => mover(n, n + 1)}>↓</button>
                  <button type="button" className="borrar" aria-label={`Quitar ${nombreDe(b)}`} onClick={() => quitar(b)}>Quitar</button>
                </div>
                <Editable b={b} libro={l} ruta={u.ruta} ocupado={u.ocupado} onCambio={cambiarBloque} onSubir={subir} onConseguir={() => setPedida(b)} />
                {suya ? <Propuesta p={suya} ahora={b} onAceptar={aceptar} onDescartar={() => void descartar()} />
                  : activo === b.id && ['texto', 'lista', 'aviso'].includes(b.tipo) && <PedirCambio ocupado={u.ocupado || pensando} onPedir={(pide, ia) => void u.pedir('propuesta', { capitulo: cap.id, bloque: b.id, pide, ia })} />}
              </div>
            );
          })}
          {quitado && <p role="status">Bloque quitado. <button type="button" className="enlace" onClick={() => atras('deshacer')}>Deshacer</button></p>}
          {!cap.bloques.length && !quitado && <p className="vacio-libro">Este capítulo está vacío. Empieza con <button type="button" className="enlace" onClick={() => anadir('texto')}>un texto</button> o añade otro bloque desde arriba.</p>}
          </fieldset>
        </section>
        <section className="al-lado" aria-label="Así queda la página">
          <Pagina ruta={u.ruta} vista={u.vista} fallo={u.falloVista} typst={l.typst} bloque={activo} capitulo={cap.id} alDia={u.guardado} onTypst={u.refrescar} />
        </section>
      </div>
      {versiones && <Dialogo titulo="Versiones" ocupado={u.ocupado} onCerrar={() => setVersiones(false)}>
        <Versiones versiones={l.versiones} ocupado={u.ocupado || pensando || escribiendo} error={u.error} onGuardar={async (nota) => { await u.pedir('versiones', { nota }); }} onVolver={async (v) => { if (await u.pedir(`versiones/${v.numero}/recuperar`, {}, true)) { setActivo(null); setVersiones(false); } }} />
        {u.error && <p className="error" role="alert">{u.error}</p>}
        <div className="acciones"><button type="button" className="secundario" onClick={() => setVersiones(false)}>Cerrar</button></div>
      </Dialogo>}
      {pedida?.tipo === 'imagen' && <ConseguirImagen ruta={u.ruta} inicial={{ tipo: 'dibujo', que: pedida.pie, capitulo: cap.id, material: l.imagenes.find((i) => i.id === pedida.material)?.dibujo ? pedida.material : '' }} onCerrar={() => setPedida(null)}
        onElegida={async (material) => { await u.refrescar(); cambiarBloque({ ...pedida, material }); setPedida(null); }} />}
      {enlace && <PonerEnlace texto={enlace.c.value.slice(enlace.a, enlace.b)} onCerrar={() => setEnlace(null)} onPoner={(t, url) => { const x = `[${t}](${url})`; setEnlace(null); escribirEn(enlace.c, enlace.a, enlace.b, x, [enlace.a + x.length, enlace.a + x.length]); }} />}
    </div>
  );
}
export const Puerta = ({ volver, children }: { volver: string; children: ReactNode }) => <div className="libro puerta"><div className="panel"><p><a href={volver}>← Volver al libro</a></p>{children}</div></div>;

function PonerEnlace({ texto, onPoner, onCerrar }: { texto: string; onPoner: (texto: string, url: string) => void; onCerrar: () => void }) {
  const [t, setT] = useState(texto.replace(/[[\]\n]/g, ' ').trim()), [url, setUrl] = useState(''), [mal, setMal] = useState(false);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const x = url.trim(), entera = /^(https?:\/\/|mailto:)/i.test(x) ? x : /^[^\s@/]+@[^\s@/]+$/.test(x) ? `mailto:${x}` : `https://${x}`;
    if (!/^(https?:\/\/[^\s/]+\.[^\s]+|mailto:\S+@\S+)$/i.test(entera)) { setMal(true); return; }
    onPoner(t.replace(/[[\]\n]/g, ' ').trim() || entera, entera.replaceAll('(', '%28').replaceAll(')', '%29'));
  };
  return (
    <Dialogo titulo="Poner un enlace" onCerrar={onCerrar}>
      <form onSubmit={enviar}>
        <label>Texto que se ve<input value={t} maxLength={300} onChange={(e) => setT(e.target.value)} /></label>
        <label>Dirección<input value={url} autoFocus inputMode="url" maxLength={1000} placeholder="https://…" onChange={(e) => { setUrl(e.target.value); setMal(false); }} /></label>
        {mal && <p className="error" role="alert">Esa dirección no parece completa. Cópiala entera desde el navegador.</p>}
        <div className="acciones"><button type="button" className="secundario" onClick={onCerrar}>Cancelar</button><button disabled={!url.trim()}>Poner enlace</button></div>
      </form>
    </Dialogo>
  );
}
