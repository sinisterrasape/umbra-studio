// Lo que se rellena de un producto, al crearlo y en su página.
import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Ficha } from '../tipos';

export const EXTENSIONES = [['corta', 'Corta, 15–25'], ['media', 'Media, 30–50'], ['larga', 'Larga, 60–100']] as const;
export const FICHA_VACIA: Ficha = { titulo: '', idea: '', publico: '', extension: 'media', canal: null, web: false, indice: null };

const IA = 'umbra-productos-ia';
/** La IA elegida para los productos. Se recuerda en este navegador. */
export function useIA() {
  const [ia, setIa] = useState(() => localStorage.getItem(IA) ?? '');
  return [ia, (x: string) => { setIa(x); localStorage.setItem(IA, x); }] as const;
}

/** Uno de los canales conectados en Publisher. Si no hay ninguno, dice cómo conectarlo. */
export function ElegirCanal({ valor, onCambio, texto }: { valor: Ficha['canal']; onCambio: (c: Ficha['canal']) => void; texto: string }) {
  const [canales, setCanales] = useState<{ id: string; nombre: string }[] | null>(null);
  useEffect(() => void api<{ canales: { id: string; nombre: string }[] }>('/api/publisher/canales').then((d) => setCanales(d.canales), () => setCanales([])), []);
  if (!canales) return null;
  // Un canal ya elegido se sigue viendo aunque se haya desconectado.
  const lista = valor && !canales.some((c) => c.id === valor.id) ? [...canales, valor] : canales;
  if (!lista.length) return <p className="suave">Para partir de un canal tuyo, <a href="#/publisher/canales">conéctalo en Publisher</a>.</p>;
  return (
    <label>{texto}
      <select value={valor?.id ?? ''} onChange={(e) => { const c = lista.find((x) => x.id === e.target.value); onCambio(c ? { id: c.id, nombre: c.nombre } : null); }}>
        <option value="">Ninguno</option>
        {lista.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>
    </label>
  );
}

/** En qué punto está un producto. */
export function Punto({ p }: { p: Ficha }) {
  const [clase, texto] = p.indice?.aprobado ? ['lista', 'Índice aprobado'] : p.indice ? ['espera', 'Aprueba el índice'] : ['', 'Sin índice'];
  return <span className={`chapa ${clase}`}>{texto}</span>;
}


export function CamposFicha({ f, onCambio, conCanal = true }: { f: Ficha; onCambio: (f: Ficha) => void; conCanal?: boolean }) {
  return (
    <>
      <label>Nombre
        <input value={f.titulo} maxLength={120} required onChange={(e) => onCambio({ ...f, titulo: e.target.value })} placeholder="Cómo usar Umbra" />
      </label>
      <label>Qué quieres crear
        <textarea rows={5} value={f.idea} maxLength={5000} onChange={(e) => onCambio({ ...f, idea: e.target.value })} placeholder="Una guía para aprender a usar Umbra desde cero, hasta publicar el primer vídeo." />
      </label>
      <label>Para quién es
        <input value={f.publico} maxLength={500} onChange={(e) => onCambio({ ...f, publico: e.target.value })} placeholder="Personas que nunca han editado un vídeo" />
      </label>
      {conCanal && <ElegirCanal valor={f.canal} onCambio={(canal) => onCambio({ ...f, canal })} texto="Canal del que parte (opcional)" />}
      <label id="extension">Extensión, en páginas</label>
      <div className="segmentos extension" role="group" aria-labelledby="extension">
        {EXTENSIONES.map(([id, texto]) => <button type="button" key={id} aria-pressed={f.extension === id} onClick={() => onCambio({ ...f, extension: id })}>{texto}</button>)}
      </div>
      <div className="fila-ajuste con-web">
        <label htmlFor="web">Buscar también en la web<small className="suave">Sin esto, la IA usa tu material y lo que ya sabe. Con esto, anota las webs que consulta y gasta más.</small></label>
        <input id="web" type="checkbox" checked={f.web} onChange={(e) => onCambio({ ...f, web: e.target.checked })} />
      </div>
    </>
  );
}
