// Los bloques de un capítulo. Cada uno se escribe aquí y se ve maquetado en la página de al lado.
import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import type { Bloque, CapituloLibro, Libro } from '../tipos';

/** El capítulo ya tiene algo escrito. */
export const conTexto = (c: CapituloLibro) => c.bloques.some((b) => ('texto' in b ? b.texto : 'items' in b ? b.items.join('') : 'filas' in b ? b.filas.flat().join('') : b.material).trim());
export type TipoBloque = 'texto' | 'apartado' | 'pasos' | 'lista' | 'tabla' | 'aviso' | 'imagen';
export const NUEVOS: [TipoBloque, string][] = [['texto', 'Texto'], ['apartado', 'Apartado'], ['pasos', 'Pasos'], ['lista', 'Lista'], ['tabla', 'Tabla'], ['aviso', 'Aviso'], ['imagen', 'Imagen']];
export function nuevoBloque(t: TipoBloque): Bloque {
  const id = `b_${crypto.randomUUID().slice(0, 8)}`;
  switch (t) {
    case 'apartado': case 'texto': return { id, tipo: t, texto: '' };
    case 'pasos': case 'lista': return { id, tipo: 'lista', numerada: t === 'pasos', items: [''] };
    case 'tabla': return { id, tipo: 'tabla', filas: [['', ''], ['', '']], pie: '' };
    case 'aviso': return { id, tipo: 'aviso', titulo: '', texto: '' };
    case 'imagen': return { id, tipo: 'imagen', material: '', pie: '' };
  }
}
export const nombreDe = (b: Bloque) => (b.tipo === 'lista' ? (b.numerada ? 'Pasos' : 'Lista') : NUEVOS.find(([t]) => t === b.tipo)![1]);

/** Un campo que crece con lo que se escribe. «rico»: admite negrita, cursiva y enlaces. */
function Campo({ valor, onCambio, etiqueta, max = 20000, filas = 1, clase, pista, onKeyDown, onPaste }: { valor: string; onCambio: (x: string) => void; etiqueta: string; max?: number; filas?: number; clase?: string; pista?: string; onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void; onPaste?: (e: ClipboardEvent<HTMLTextAreaElement>) => void }) {
  return <textarea data-rico className={`crece ${clase ?? ''}`} aria-label={etiqueta} rows={Math.max(filas, valor.split('\n').length)} maxLength={max} value={valor} placeholder={pista} onChange={(e) => onCambio(e.target.value)} onKeyDown={onKeyDown} onPaste={onPaste} />;
}
const sinSaltos = (e: KeyboardEvent) => { if (e.key === 'Enter') e.preventDefault(); };

export function Editable({ b, libro, ruta, ocupado, onCambio, onSubir, onConseguir }: { b: Bloque; libro: Libro; ruta: string; ocupado: boolean; onCambio: (b: Bloque, campo?: string) => void; onSubir: (f: File) => Promise<string | null>; onConseguir: () => void }) {
  const caja = useRef<HTMLDivElement>(null), archivo = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  /** Pone el cursor en el campo n cuando ya se ha dibujado. */
  const irA = (n: number) => setTimeout(() => { const x = caja.current?.querySelectorAll('textarea')[n]; x?.focus(); x?.setSelectionRange(x.value.length, x.value.length); });

  if (b.tipo === 'apartado') return <Campo valor={b.texto} etiqueta="Título del apartado" clase="apartado" max={300} pista="Título del apartado" onKeyDown={sinSaltos} onCambio={(texto) => onCambio({ ...b, texto }, 'texto')} />;
  if (b.tipo === 'texto') return <Campo valor={b.texto} etiqueta="Texto" filas={2} pista="Escribe aquí. Una línea en blanco separa dos párrafos." onCambio={(texto) => onCambio({ ...b, texto }, 'texto')} />;
  if (b.tipo === 'aviso') return <div className="dos-campos">
    <Campo valor={b.titulo} etiqueta="Título del aviso" clase="fuerte" max={300} pista="Título del aviso" onKeyDown={sinSaltos} onCambio={(titulo) => onCambio({ ...b, titulo }, 'titulo')} />
    <Campo valor={b.texto} etiqueta="Texto del aviso" filas={2} pista="Qué hay que tener en cuenta" onCambio={(texto) => onCambio({ ...b, texto }, 'texto')} />
  </div>;
  if (b.tipo === 'lista') {
    const poner = (items: string[], foco?: number) => { onCambio({ ...b, items }); if (foco !== undefined) irA(foco); };
    return <div ref={caja} className="items">
      {b.items.map((x, n) => <div key={n}><span aria-hidden="true">{b.numerada ? `${n + 1}.` : '•'}</span>
        <Campo valor={x} etiqueta={`${b.numerada ? 'Paso' : 'Punto'} ${n + 1}`} pista={n ? '' : b.numerada ? 'Primer paso' : 'Primer punto'} onCambio={(v) => onCambio({ ...b, items: b.items.map((y, k) => (k === n ? v : y)) }, `i${n}`)}
          onKeyDown={(e) => {
            const t = e.currentTarget, i = t.selectionStart;
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (b.items.length < 200) poner([...b.items.slice(0, n), x.slice(0, i).trimEnd(), x.slice(t.selectionEnd).trimStart(), ...b.items.slice(n + 1)], n + 1); }
            if (e.key === 'Backspace' && !x && b.items.length > 1) { e.preventDefault(); poner(b.items.filter((_, k) => k !== n), Math.max(0, n - 1)); }
          }}
          onPaste={(e) => {
            const lineas = e.clipboardData.getData('text/plain').split(/\r?\n/).map((s) => s.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim()).filter(Boolean);
            if (lineas.length < 2) return;
            e.preventDefault();
            poner([...b.items.slice(0, n), ...(x ? [x] : []), ...lineas, ...b.items.slice(n + 1)].slice(0, 200), n + lineas.length - (x ? 0 : 1));
          }} />
      </div>)}
      <button type="button" className="enlace" disabled={b.items.length >= 200} onClick={() => poner([...b.items, ''], b.items.length)}>{b.numerada ? 'Añadir paso' : 'Añadir punto'}</button>
    </div>;
  }
  if (b.tipo === 'tabla') {
    const ancho = b.filas[0].length, filas = (fs: string[][]) => onCambio({ ...b, filas: fs });
    return <div>
      <div className="rejilla"><table><tbody>{b.filas.map((f, n) => <tr key={n}>{f.map((x, k) => <td key={k}>
        <Campo valor={x} etiqueta={n ? `Fila ${n}, columna ${k + 1}` : `Título de la columna ${k + 1}`} clase={n ? '' : 'fuerte'} max={2000} pista={n ? '' : `Columna ${k + 1}`} onCambio={(v) => onCambio({ ...b, filas: b.filas.map((g, i) => (i === n ? g.map((y, j) => (j === k ? v : y)) : g)) }, `f${n}-${k}`)} />
      </td>)}</tr>)}</tbody></table></div>
      <p className="ordenes">
        <button type="button" className="enlace" disabled={b.filas.length >= 200} onClick={() => filas([...b.filas, Array<string>(ancho).fill('')])}>Añadir fila</button>
        <button type="button" className="enlace" disabled={ancho >= 10} onClick={() => filas(b.filas.map((f) => [...f, '']))}>Añadir columna</button>
        <button type="button" className="enlace" disabled={b.filas.length <= 2} onClick={() => filas(b.filas.slice(0, -1))}>Quitar la última fila</button>
        <button type="button" className="enlace" disabled={ancho <= 1} onClick={() => filas(b.filas.map((f) => f.slice(0, -1)))}>Quitar la última columna</button>
      </p>
      <Campo valor={b.pie} etiqueta="Pie de la tabla" max={500} pista="Pie de la tabla (opcional)" onKeyDown={sinSaltos} onCambio={(pie) => onCambio({ ...b, pie }, 'pie')} />
    </div>;
  }
  const elegida = libro.imagenes.find((i) => i.id === b.material);
  const subir = async (f?: File) => { if (!f) return; setSubiendo(true); const material = await onSubir(f); setSubiendo(false); if (material) onCambio({ ...b, material }); };
  return <div className="imagen">
    {elegida && <img src={`${ruta}/material/${elegida.id}?v=${libro.v}`} alt={elegida.nombre} />}
    {b.material && !elegida && <p className="aviso">Esa imagen ya no está en el material. Elige otra.</p>}
    <div className="en-fila">
      <label>Imagen<select value={elegida?.id ?? ''} disabled={subiendo} onChange={(e) => onCambio({ ...b, material: e.target.value })}>
        <option value="">Elige una de tu material</option>
        {libro.imagenes.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
      </select></label>
      <button type="button" className="secundario" disabled={subiendo || ocupado} onClick={() => archivo.current?.click()}>{subiendo ? 'Subiendo…' : 'Subir otra'}</button>
      <input ref={archivo} type="file" hidden accept=".jpg,.jpeg,.png,.webp" aria-label="Subir imagen" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void subir(f); }} />
    </div>
    <p className="ordenes"><button type="button" className="secundario" disabled={subiendo || ocupado} onClick={onConseguir}>{elegida?.dibujo ? 'Cambiar el dibujo o buscar otra' : 'Dibujar o buscar una'}</button></p>
    <Campo valor={b.pie} etiqueta="Pie de la imagen" max={500} pista="Pie de la imagen (opcional)" onKeyDown={sinSaltos} onCambio={(pie) => onCambio({ ...b, pie }, 'pie')} />
  </div>;
}

/** Enseña la negrita y la cursiva; un enlace, como su texto. La página real la parte el servidor (pagina.ts). */
const conFormato = (t: string) => t.split(/(\*\*(?=\S)[\s\S]*?\S\*\*|\*(?=[^\s*])[^*]*[^\s*]\*|\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^\s()]+\))/).map((x, n) => (n % 2 === 0 ? x : x.startsWith('**') ? <b key={n}>{x.slice(2, -2)}</b> : x[0] === '*' ? <em key={n}>{x.slice(1, -1)}</em> : <u key={n}>{x.slice(1, x.indexOf(']('))}</u>));
/** Un bloque solo para leer: el antes y el después de un cambio con IA. */
export function Leer({ b }: { b: Bloque }) {
  if (b.tipo === 'lista') { const xs = b.items.map((x, n) => <li key={n}>{conFormato(x)}</li>); return b.numerada ? <ol>{xs}</ol> : <ul>{xs}</ul>; }
  return <p>{b.tipo === 'aviso' && b.titulo && <><b>{conFormato(b.titulo)}</b> </>}{'texto' in b && conFormato(b.texto)}</p>;
}
