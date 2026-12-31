// Pedir a la IA un cambio en un solo bloque, y decidir si se queda.
import { useState, type FormEvent } from 'react';
import { postJson } from '../api';
import { Fallo } from '../componentes/Fallo';
import { SelectorIA } from '../componentes/ComunTendencias';
import { useIA } from '../componentes/FichaProducto';
import type { Bloque, PropuestaBloque } from '../tipos';
import { Leer } from './Bloques';

const RAPIDOS: [string, string][] = [['Más corto', 'Más corto: di lo mismo con menos palabras'], ['Más claro', 'Más claro: palabras sencillas y frases cortas, para alguien que empieza'], ['Otro ejemplo', 'Cambia el ejemplo por otro distinto o, si no hay, añade uno corto']];

export function PedirCambio({ ocupado, onPedir }: { ocupado: boolean; onPedir: (pide: string, ia: string) => void }) {
  const [pide, setPide] = useState('');
  const [ia, setIa] = useIA();
  const enviar = (e: FormEvent) => { e.preventDefault(); if (pide.trim()) onPedir(pide, ia); };
  return (
    <form className="con-ia" onSubmit={enviar}>
      <div className="fichas-idioma">{RAPIDOS.map(([n, p]) => <button key={n} type="button" disabled={ocupado} onClick={() => onPedir(p, ia)}>{n}</button>)}</div>
      <div className="pide">
        <input value={pide} maxLength={1000} disabled={ocupado} aria-label="Pedir un cambio a la IA en este bloque" placeholder="Pide un cambio solo en este bloque" onChange={(e) => setPide(e.target.value)} />
        <button disabled={ocupado || !pide.trim()}>Pedir</button>
      </div>
      <SelectorIA texto="IA que cambia" valor={ia} onChange={setIa} />
    </form>
  );
}

export function Propuesta({ p, ahora, onAceptar, onDescartar }: { p: PropuestaBloque; ahora: Bloque; onAceptar: () => void; onDescartar: () => void }) {
  return (
    <div className="con-ia" aria-live="polite">
      {p.estado === 'en_curso' && <><p><b>Tu IA está cambiando este bloque…</b></p><progress aria-label="Cambiando" /><div className="acciones"><button type="button" className="secundario" onClick={() => void postJson('/api/productos/cancelar', {}).catch(() => {})}>Cancelar</button></div></>}
      {(p.estado === 'error' || p.estado === 'cancelada') && <>{p.estado === 'error' ? <Fallo texto={p.paso ?? 'El cambio se ha parado'} tarea ia /> : <p className="aviso">Cambio cancelado. Tu texto sigue igual.</p>}<div className="acciones"><button type="button" className="secundario" onClick={onDescartar}>Entendido</button></div></>}
      {p.estado === 'lista' && p.despues && <>
        <div className="antes-despues"><div><small>Antes</small><Leer b={p.antes} /></div><div><small>Después, por {p.por}</small><Leer b={p.despues} /></div></div>
        {JSON.stringify(ahora) !== JSON.stringify(p.antes) && <p className="aviso">Has cambiado este bloque después de pedirlo. Si aceptas, se sustituye por la propuesta.</p>}
        <div className="acciones"><button type="button" onClick={onAceptar}>Aceptar</button><button type="button" className="secundario" onClick={onDescartar}>Descartar</button></div>
      </>}
    </div>
  );
}
