// Las versiones de un producto: guardar una y volver a otra. Una versión lleva la ficha, el índice y el texto.
import { useState, type FormEvent } from 'react';
import type { VersionProducto } from '../tipos';
import { Dialogo } from './Dialogo';
import { Fallo } from './Fallo';

const cuando = (v: VersionProducto) => new Date(v.creado).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });

export function Versiones({ versiones, ocupado, error, onGuardar, onVolver }: { versiones: VersionProducto[]; ocupado: boolean; error: string; onGuardar: (nota: string) => Promise<void>; onVolver: (v: VersionProducto) => Promise<void> }) {
  const [nota, setNota] = useState('');
  const [volver, setVolver] = useState<VersionProducto | null>(null);
  const guardar = (e: FormEvent) => { e.preventDefault(); void onGuardar(nota).then(() => setNota('')); };
  return (
    <>
      <p className="suave">De la ficha, el índice, el texto y el diseño. El material no cambia al volver a una versión.</p>
      <form onSubmit={guardar}>
        <label>Nota (opcional)<input value={nota} maxLength={120} onChange={(e) => setNota(e.target.value)} placeholder="Antes de cambiar la idea" /></label>
        <div className="acciones"><button disabled={ocupado}>Guardar versión</button></div>
      </form>
      {!!versiones.length && <ul className="versiones">
        {versiones.map((v) => (
          <li key={v.numero}>
            <span><b>Versión {v.numero}</b>{v.nota && <span>{v.nota}</span>}<small className="suave">{cuando(v)}</small></span>
            <button type="button" className="secundario" disabled={ocupado} aria-label={`Volver a la versión ${v.numero}`} onClick={() => setVolver(v)}>Volver</button>
          </li>
        ))}
      </ul>}
      {volver && (
        <Dialogo titulo={`¿Volver a la versión ${volver.numero}?`} ocupado={ocupado} onCerrar={() => setVolver(null)}>
          <p>La ficha, el índice y el texto quedarán como estaban el {cuando(volver)}. Lo que tienes ahora se guarda como otra versión.</p>
          {error && <Fallo texto={error} />}
          <div className="acciones">
            <button className="secundario" disabled={ocupado} onClick={() => setVolver(null)} autoFocus>Cancelar</button>
            <button disabled={ocupado} onClick={() => void onVolver(volver).then(() => setVolver(null))}>Volver a esta versión</button>
          </div>
        </Dialogo>
      )}
    </>
  );
}
