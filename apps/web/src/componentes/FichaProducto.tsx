// Lo que se rellena de un producto, al crearlo y en su página.
import type { Ficha } from '../tipos';

export const EXTENSIONES = [['corta', 'Corta, 15–25'], ['media', 'Media, 30–50'], ['larga', 'Larga, 60–100']] as const;
export const FICHA_VACIA: Ficha = { titulo: '', idea: '', publico: '', extension: 'media' };

export function CamposFicha({ f, onCambio }: { f: Ficha; onCambio: (f: Ficha) => void }) {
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
      <label id="extension">Extensión, en páginas</label>
      <div className="segmentos extension" role="group" aria-labelledby="extension">
        {EXTENSIONES.map(([id, texto]) => <button type="button" key={id} aria-pressed={f.extension === id} onClick={() => onCambio({ ...f, extension: id })}>{texto}</button>)}
      </div>
    </>
  );
}
