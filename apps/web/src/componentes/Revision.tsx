// La revisión del libro: lo que comprueba Umbra, lo que propone la IA (se acepta o se descarta) y los avisos.
import { useCallback, useEffect, useState } from 'react';
import { postJson } from '../api';
import '../libro/libro.css';
import type { DetalleProducto, FalloLibro, HallazgoLibro, Indice, RevisionLibro } from '../tipos';
import { SelectorIA } from './ComunTendencias';
import { Gasto } from './Escritura';
import { useIA } from './FichaProducto';

const TIPOS: Record<HallazgoLibro['tipo'], string> = { errata: 'Errata', repetido: 'Repetido', contradiccion: 'Contradicción', confuso: 'Confuso' };
interface Comun { ruta: string; r: RevisionLibro; ocupado: boolean; onCambio: (d: DetalleProducto) => void; hacer: (a: () => Promise<unknown>) => Promise<void> }

/** Revisa solo, sin gastar IA, al entrar y cada vez que cambia el libro. */
export function useRevision(ruta: string, activa: boolean, r: RevisionLibro | undefined, revision: number, antes: () => Promise<unknown>, onCambio: (d: DetalleProducto) => void) {
  const [revisando, setRevisando] = useState(false), [fallo, setFallo] = useState('');
  const revisar = useCallback(async () => { setRevisando(true); setFallo(''); try { await antes(); onCambio(await postJson<DetalleProducto>(`${ruta}/revision`, {})); } catch (e) { setFallo((e as Error).message); } setRevisando(false); }, [ruta, antes, onCambio]);
  const alDia = !!r?.hecha?.alDia;
  // Una espera corta: aceptar varios arreglos seguidos hace una sola revisión.
  useEffect(() => { if (!activa || alDia) return; const t = setTimeout(() => void revisar(), 900); return () => clearTimeout(t); }, [activa, alDia, revision, revisar]);
  return { revisando: revisando || (activa && !alDia && !fallo), fallo, revisar };
}
export const graves = (r: RevisionLibro) => r.hecha?.fallos.filter((f) => f.grave) ?? [];

export function ListaRevision({ ruta, editor, diseno, indice, r, ocupado, u, onCambio, hacer }: Comun & { editor: string; diseno: string; indice: Indice; u: ReturnType<typeof useRevision> }) {
  const mal = graves(r), avisos = r.hecha?.fallos.filter((f) => !f.grave) ?? [], donde = (id: string) => { const n = indice.capitulos.findIndex((c) => c.id === id); return n < 0 ? 'Todo el libro' : `${n + 1}. ${indice.capitulos[n].titulo}`; };
  const sitio = (x: { capitulo: string; bloque: string }) => (x.capitulo ? `${editor}/${x.capitulo}${x.bloque && `/${x.bloque}`}` : diseno);
  const decidir = (h: HallazgoLibro, aceptar: boolean) => void hacer(async () => onCambio(await postJson(`${ruta}/revision/${h.id}`, { aceptar })));
  const fila = (f: FalloLibro, n: number) => <li key={`${f.bloque}${f.que}${n}`}><div><small className="suave">{donde(f.capitulo)}</small><b>{f.que}</b><p>{f.detalle}</p></div><a className="boton secundario" href={sitio(f)} aria-label={`Ir al sitio: ${f.que}, ${donde(f.capitulo)}`}>Ir al sitio</a></li>;
  return <div className="panel">
    <h2>Revisión del libro</h2>
    <p role="status" className="suave">{u.fallo ? '' : u.revisando ? 'Revisando el texto, los enlaces, el PDF y el EPUB…' : r.hecha && `${mal.length ? `${mal.length} por arreglar` : 'Nada grave por arreglar'} · ${avisos.length === 1 ? '1 aviso' : `${avisos.length} avisos`} · ${r.hecha.paginas} páginas`}</p>
    {u.fallo && <p className="error" role="alert">{u.fallo} <button type="button" className="enlace" onClick={() => void u.revisar()}>Volver a revisar</button></p>}
    {!!mal.length && <section className="de-capitulo"><h3>Por arreglar</h3><p className="suave">Mientras quede algo aquí, el libro no se puede descargar.</p><ul className="fallos graves">{mal.map(fila)}</ul></section>}
    {!!r.hallazgos.length && <section className="de-capitulo"><h3>Propuestas de {r.por || 'tu IA'}</h3><p className="suave">Puede equivocarse: léelas antes de aceptarlas.</p>
      <ul className="fallos">{r.hallazgos.map((h) => <li key={h.id}><div>
        <small className="suave">{donde(h.capitulo)} · {TIPOS[h.tipo]}</small><p>{h.porque}</p>
        <Cambio antes={h.antes} despues={h.despues} />
        <div className="acciones">
          <a className="boton secundario" href={sitio(h)}>Ir al sitio</a>
          <button type="button" className="secundario" disabled={ocupado} onClick={() => decidir(h, false)}>Descartar</button>
          {h.despues && <button type="button" disabled={ocupado} onClick={() => decidir(h, true)}>Aceptar</button>}
        </div>
      </div></li>)}</ul></section>}
    {!!avisos.length && <section className="de-capitulo"><h3>Avisos</h3><p className="suave">No impiden descargar.</p><ul className="fallos">{avisos.map(fila)}</ul></section>}
  </div>;
}
/** El antes y el después, con lo que cambia marcado. */
function Cambio({ antes, despues }: { antes: string; despues: string }) {
  if (!despues) return <p className="cita">«{antes}»</p>;
  const a = antes.split(/(\s+)/), b = despues.split(/(\s+)/); let i = 0, f = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  while (f < Math.min(a.length, b.length) - i && a[a.length - 1 - f] === b[b.length - 1 - f]) f++;
  const con = (x: string[]) => <p>{x.slice(0, i).join('')}{x.length - f > i && <mark>{x.slice(i, x.length - f).join('')}</mark>}{f > 0 && x.slice(-f).join('')}</p>;
  return <div className="antes-despues"><div><small>Antes</small>{con(a)}</div><div><small>Después</small>{con(b)}</div></div>;
}

export function PanelRevision({ ruta, diseno, r, hayTexto, ocupado, u, onCambio, hacer }: Comun & { diseno: string; hayTexto: boolean; u: ReturnType<typeof useRevision> }) {
  const [ia, setIa] = useIA(), n = graves(r).length, limpio = !!r.hecha?.alDia && !n && !u.revisando, leido = r.tarea?.estado === 'lista';
  return <>
    <div className="panel">
      <h2>Descargar</h2>
      <p>{u.fallo ? 'No se ha podido revisar.' : u.revisando ? 'Espera a que termine la revisión.' : n ? `Primero arregla ${n === 1 ? 'el fallo grave' : `los ${n} fallos graves`}.` : 'El libro está listo para descargar.'}</p>
      {limpio ? <a className="boton ancho-entero" href={diseno}>Diseño y descarga</a> : <a className="boton secundario ancho-entero" href={diseno}>Ir a Diseño</a>}
    </div>
    <div className="panel">
      <h2>Que lo lea tu IA</h2>
      <p>{!hayTexto ? 'Primero hace falta algún capítulo escrito.' : 'Lee el libro entero y busca erratas, repeticiones, contradicciones y frases confusas. Tú aceptas cada cambio.'}</p>
      {leido && !r.hallazgos.length && <p role="status"><b>{r.hechos ? 'Ya has decidido todas sus propuestas.' : 'Lo ha leído y no propone cambios.'}</b></p>}
      <SelectorIA texto="IA que lee" valor={ia} onChange={setIa} />
      <button type="button" className={`ancho-entero ${leido ? 'secundario' : ''}`} disabled={ocupado || !hayTexto} onClick={() => void hacer(async () => onCambio(await postJson(`${ruta}/revision/leer`, { ia })))}>{r.tarea?.estado === 'en_curso' ? 'Leyendo…' : leido ? 'Que lo lea otra vez' : 'Leer el libro'}</button>
      <Gasto g={r.gasto} />
    </div>
  </>;
}
