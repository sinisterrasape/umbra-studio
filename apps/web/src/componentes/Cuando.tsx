import { EN_PC } from '../lugar';
import { campo, dia, propuesta, sumarDias, type Modo } from '../fechas';

export interface Fecha { modo: Modo | null; cuando: number | null }
const MODOS: [Modo, string, string][] = [
  ['fecha', 'Elegir fecha', 'Se sube en privado y YouTube lo publica solo ese día, a tu hora.'],
  ['pronto', 'Cuanto antes', `Se publica una hora después de que YouTube lo procese. Deja ${EN_PC ? 'este equipo' : 'tu ordenador'} encendido hasta que quede programado.`],
  ['privado', 'Dejar en privado', 'Solo lo ves tú. Puedes ponerle fecha después.'],
  ['oculto', 'Subir en oculto', 'Solo lo ve quien tenga el enlace. Cuando quieras, le pones fecha aquí: hasta ese día queda en privado y el enlace deja de funcionar.'],
];
export const CampoFecha = ({ valor, onValor, nombre }: { valor: number | null; onValor: (t: number | null) => void; nombre: string }) => (
  <input type="datetime-local" className="fecha" aria-label={nombre} value={valor ? campo(valor) : ''} min={campo(Date.now())} onChange={(e) => { const t = new Date(e.target.value).getTime(); onValor(Number.isFinite(t) ? t : null); }} />
);
export function Cuando({ valor, onValor }: { valor: Fecha; onValor: (f: Fecha) => void }) {
  return (
    <>
      <div className="ops" role="group" aria-label="Cuándo se publica">
        {MODOS.map(([m, texto]) => <button key={m} type="button" className="op" aria-pressed={valor.modo === m} onClick={() => onValor({ modo: m, cuando: m === 'fecha' ? valor.cuando ?? propuesta(dia(sumarDias(new Date(), 1))) : valor.cuando })}>{texto}</button>)}
      </div>
      {valor.modo === 'fecha' && <p style={{ margin: '10px 0' }}><CampoFecha nombre="Día y hora" valor={valor.cuando} onValor={(cuando) => onValor({ modo: 'fecha', cuando })} /></p>}
      {valor.modo && <p className="suave">{MODOS.find(([m]) => m === valor.modo)![2]}</p>}
    </>
  );
}
/** Lo que falta por elegir, o «». */
export const faltaFecha = (f: Fecha) => (!f.modo ? 'Elige cuándo se publica.' : f.modo === 'fecha' && !f.cuando ? 'Elige el día y la hora.' : f.modo === 'fecha' && f.cuando! < Date.now() + 10 * 60_000 ? 'Esa hora ya pasó o es demasiado pronto.' : '');
