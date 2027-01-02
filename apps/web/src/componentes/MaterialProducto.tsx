// El material de un producto: documentos, imágenes, texto pegado y vídeos de YouTube. Umbra saca el texto en este PC.
import { useRef, useState, type FormEvent } from 'react';
import { api, postJson } from '../api';
import { EN_PC } from '../lugar';
import type { DetalleProducto, MaterialProducto } from '../tipos';
import { Dialogo } from './Dialogo';

const ADMITE = '.pdf,.docx,.txt,.md,.markdown,.csv,.jpg,.jpeg,.png,.webp';

export function Material({ ruta, v, material, bloqueado, onCambio }: { ruta: string; v: string; material: MaterialProducto[]; bloqueado: boolean; onCambio: (d: DetalleProducto) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [encima, setEncima] = useState(false);
  const [leyendo, setLeyendo] = useState('');
  const [errores, setErrores] = useState<string[]>([]);
  const [enlace, setEnlace] = useState('');
  const [nota, setNota] = useState<{ nombre: string; texto: string } | null>(null);
  const [quitar, setQuitar] = useState<MaterialProducto | null>(null);
  const parado = bloqueado || !!leyendo;

  const hacer = async (que: string, accion: () => Promise<DetalleProducto>) => {
    setLeyendo(que);
    try { onCambio(await accion()); return true; } catch (e) { setErrores((x) => [...x, (e as Error).message]); return false; } finally { setLeyendo(''); }
  };
  // De uno en uno: así uno que falla no estropea los demás.
  const subir = async (archivos: File[]) => {
    if (parado) return;
    setErrores([]);
    for (const [i, f] of archivos.entries()) await hacer(`Leyendo ${archivos.length > 1 ? `${i + 1} de ${archivos.length}: ` : ''}${f.name}`, () => api<DetalleProducto>(`${ruta}/material`, { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f }));
  };
  const video = async (e: FormEvent) => { e.preventDefault(); setErrores([]); if (await hacer('Leyendo los subtítulos del vídeo', () => postJson(`${ruta}/material/video`, { enlace }))) setEnlace(''); };
  const guardarNota = async (e: FormEvent) => { e.preventDefault(); setErrores([]); if (await hacer('Guardando el texto', () => postJson(`${ruta}/material/nota`, nota))) setNota(null); };

  return (
    <div className="panel">
      <h2>Tu material</h2>
      <p className="suave">Lo que ya tienes sobre el tema. La IA se basa en ello para el índice. Se guarda en {EN_PC ? 'este' : 'tu'} ordenador; el texto y las imágenes se envían a tu IA cuando le pides algo.</p>
      <button type="button" className={`zona soltar ${encima ? 'activa' : ''}`} disabled={parado} onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)} onDrop={(e) => { e.preventDefault(); setEncima(false); void subir([...e.dataTransfer.files]); }}>
        <span><b>Suelta aquí archivos o elígelos</b><small>PDF, Word, texto e imágenes</small></span>
      </button>
      <input ref={input} type="file" multiple hidden accept={ADMITE} aria-label="Archivos" onChange={(e) => { const x = [...e.target.files ?? []]; e.target.value = ''; void subir(x); }} />
      <form className="en-fila" onSubmit={video}>
        <label>Vídeo de YouTube<input value={enlace} inputMode="url" onChange={(e) => setEnlace(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" /></label>
        <button className="secundario" disabled={parado || !enlace.trim()}>Añadir vídeo</button>
      </form>
      {nota ? (
        <form onSubmit={guardarNota}>
          <label>Nombre (opcional)<input value={nota.nombre} maxLength={120} onChange={(e) => setNota({ ...nota, nombre: e.target.value })} placeholder="Apuntes de la reunión" /></label>
          <label>Texto<textarea rows={8} autoFocus value={nota.texto} maxLength={100000} onChange={(e) => setNota({ ...nota, texto: e.target.value })} /></label>
          <div className="acciones"><button type="button" className="secundario" onClick={() => setNota(null)}>Cancelar</button><button disabled={parado || !nota.texto.trim()}>Guardar texto</button></div>
        </form>
      ) : <div className="acciones"><button type="button" className="secundario" disabled={parado} onClick={() => setNota({ nombre: '', texto: '' })}>Pegar texto</button></div>}
      <div aria-live="polite">
        {leyendo && <><p><b>{leyendo}</b></p><progress aria-label="Leyendo" /></>}
        {errores.map((e, i) => <p key={i} className="error">{e}</p>)}
      </div>
      {!!material.length && <ul className="material">
        {material.map((m) => (
          <li key={m.id}>
            {m.tipo === 'imagen' && <img src={`${ruta}/material/${m.id}?v=${v}`} alt="" loading="lazy" />}
            <span><b>{m.nombre}</b><small className="suave">{m.detalle}</small>{m.aviso && <small className="aviso">{m.aviso}</small>}</span>
            <a href={`${ruta}/material/${m.id}?v=${v}`} target="_blank" rel="noreferrer" aria-label={`Ver ${m.nombre}`}>{m.tipo === 'imagen' ? 'Ver' : 'Ver texto'}</a>
            <button type="button" className="borrar" disabled={parado} aria-label={`Quitar ${m.nombre}`} onClick={() => setQuitar(m)}>Quitar</button>
          </li>
        ))}
      </ul>}
      {quitar && (
        <Dialogo titulo="¿Quitar este material?" ocupado={!!leyendo} onCerrar={() => setQuitar(null)}>
          <p><b>{quitar.nombre}</b></p>
          <p>Se borra la copia que tiene Umbra y no se puede deshacer. {quitar.tipo === 'nota' ? '' : 'El original no se toca. '}El índice no cambia.</p>
          <div className="acciones">
            <button className="secundario" onClick={() => setQuitar(null)} autoFocus>Cancelar</button>
            <button className="peligro" disabled={!!leyendo} onClick={() => { setErrores([]); void hacer('Quitando', () => api(`${ruta}/material/${quitar.id}`, { method: 'DELETE' })).then(() => setQuitar(null)); }}>Quitar</button>
          </div>
        </Dialogo>
      )}
    </div>
  );
}
