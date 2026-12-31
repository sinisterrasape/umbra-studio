// El índice que propone la IA: se retoca a mano, se piden cambios y se aprueba.
import { useState, type FormEvent } from 'react';
import type { Capitulo, Indice } from '../tipos';

const MAX = 40;

/** Título, subtítulo y capítulos. Todo se guarda solo con la ficha. */
export function EditarIndice({ indice: i, fijo, onCambio }: { indice: Indice; fijo: boolean; onCambio: (i: Indice) => void }) {
  const [arrastra, setArrastra] = useState<string | null>(null);
  const [quitado, setQuitado] = useState<{ c: Capitulo; en: number } | null>(null);
  const poner = (capitulos: Capitulo[]) => onCambio({ ...i, capitulos });
  const cambiar = (id: string, x: Partial<Capitulo>) => poner(i.capitulos.map((c) => (c.id === id ? { ...c, ...x } : c)));
  const mover = (de: number, a: number) => { const x = [...i.capitulos]; x.splice(a, 0, ...x.splice(de, 1)); poner(x); };
  return (
    <fieldset className="opciones" disabled={fijo}>
      <div className="panel">
        <h2>Enfoque</h2>
        <label>Título<input value={i.titulo} maxLength={200} onChange={(e) => onCambio({ ...i, titulo: e.target.value })} /></label>
        {!fijo && !!i.otros.length && <p className="suave otros">Otros títulos: {i.otros.map((t) => <button key={t} type="button" className="enlace" onClick={() => onCambio({ ...i, titulo: t, otros: i.otros.map((x) => (x === t ? i.titulo : x)).filter(Boolean) })}>{t}</button>)}</p>}
        <label>Subtítulo<input value={i.subtitulo} maxLength={300} onChange={(e) => onCambio({ ...i, subtitulo: e.target.value })} /></label>
        <label>Qué sabrá hacer quien lo lea<textarea rows={3} value={i.resultado} maxLength={1000} onChange={(e) => onCambio({ ...i, resultado: e.target.value })} /></label>
      </div>
      <div className="panel">
        <h2>Capítulos</h2>
        <ol className="capitulos">
          {i.capitulos.map((c, n) => (
            <li key={c.id} className={arrastra === c.id ? 'va' : ''}
              onDragOver={(e) => { if (arrastra && arrastra !== c.id) { e.preventDefault(); mover(i.capitulos.findIndex((x) => x.id === arrastra), n); } }} onDrop={(e) => e.preventDefault()}>
              <span className="n" draggable={!fijo} title={fijo ? undefined : 'Arrastra para cambiar el orden'} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.titulo); setArrastra(c.id); }} onDragEnd={() => setArrastra(null)}>{n + 1}</span>
              <div>
                <input value={c.titulo} maxLength={200} aria-label={`Título del capítulo ${n + 1}`} onChange={(e) => cambiar(c.id, { titulo: e.target.value })} />
                <textarea rows={2} value={c.resumen} maxLength={1000} aria-label={`De qué va el capítulo ${n + 1}`} onChange={(e) => cambiar(c.id, { resumen: e.target.value })} />
              </div>
              {!fijo && <div className="mover">
                <button type="button" className="secundario redondo" disabled={!n} aria-label={`Subir el capítulo ${n + 1}`} onClick={() => mover(n, n - 1)}>↑</button>
                <button type="button" className="secundario redondo" disabled={n === i.capitulos.length - 1} aria-label={`Bajar el capítulo ${n + 1}`} onClick={() => mover(n, n + 1)}>↓</button>
                <button type="button" className="borrar" aria-label={`Quitar el capítulo ${n + 1}`} onClick={() => { setQuitado({ c, en: n }); poner(i.capitulos.filter((x) => x.id !== c.id)); }}>Quitar</button>
              </div>}
            </li>
          ))}
        </ol>
        {!fijo && <div className="acciones">
          <button type="button" className="secundario" disabled={i.capitulos.length >= MAX} onClick={() => poner([...i.capitulos, { id: `c_${crypto.randomUUID().slice(0, 8)}`, titulo: '', resumen: '' }])}>+ Añadir capítulo</button>
          {quitado && !i.capitulos.some((c) => c.id === quitado.c.id) && i.capitulos.length < MAX && <span role="status">Capítulo quitado. <button type="button" className="enlace" onClick={() => { const x = [...i.capitulos]; x.splice(quitado.en, 0, quitado.c); poner(x); setQuitado(null); }}>Deshacer</button></span>}
        </div>}
      </div>
      {!!i.fuentes.length && <div className="panel">
        <h2>Fuentes</h2>
        <p className="suave">Webs que la IA dice haber consultado. Ábrelas antes de fiarte de un dato.</p>
        <ul className="lista-corta">{i.fuentes.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noreferrer">{f.titulo || f.url}</a><span className="suave">{URL.canParse(f.url) ? new URL(f.url).hostname : ''}</span></li>)}</ul>
      </div>}
    </fieldset>
  );
}

/** Aprobar el índice o pedir cambios a la IA. */
export function Decision({ editor, diseno, aprobado, ocupado, onAprobar, onAbrir, onPedir }: { editor: string; diseno: string; aprobado: boolean; ocupado: boolean; onAprobar: () => void; onAbrir: () => void; onPedir: (cambio: string) => Promise<boolean> }) {
  const [cambio, setCambio] = useState('');
  const pedir = async (e: FormEvent) => { e.preventDefault(); if (await onPedir(cambio)) setCambio(''); };
  if (aprobado) return (
    <div className="panel">
      <h2>Índice aprobado</h2>
      <p>Ya puedes escribir los capítulos, elegir el diseño y descargar el libro. Que los escriba tu IA llega en un próximo paso de Umbra.</p>
      <a className="boton ancho-entero" href={editor}>Abrir el editor</a>
      <a className="boton secundario ancho-entero" href={diseno}>Diseño y descarga</a>
      <button className="secundario ancho-entero" disabled={ocupado} onClick={onAbrir}>Volver a abrirlo</button>
    </div>
  );
  return (
    <div className="panel">
      <h2>Tu decisión</h2>
      <p>Cámbialo a mano, pide cambios a tu IA o apruébalo tal como está.</p>
      <button className="ancho-entero" disabled={ocupado} onClick={onAprobar}>Aprobar el índice</button>
      <form onSubmit={pedir}>
        <label>O pide cambios a tu IA<textarea rows={3} value={cambio} maxLength={2000} disabled={ocupado} onChange={(e) => setCambio(e.target.value)} placeholder="Junta los capítulos 4 y 5" /></label>
        <button className="secundario ancho-entero" disabled={ocupado || !cambio.trim()}>Pedir cambios</button>
      </form>
    </div>
  );
}
