// Ventana para poner el horario fijo de un canal: cada fila es una hora con sus días.
import { useState } from 'react';
import { api } from '../api';
import { porSemana, type Franja } from '../huecos';
import type { Canal } from '../paginas/Publisher';
import { sonar } from '../sonido';
import { Dialogo } from './Dialogo';
import { NombreCanal } from './Subidas';
import { Fallo } from './Fallo';

const DIAS = [['L', 'lunes'], ['M', 'martes'], ['X', 'miércoles'], ['J', 'jueves'], ['V', 'viernes'], ['S', 'sábado'], ['D', 'domingo']];

export function Horario({ canal, onCerrar }: { canal: Canal; onCerrar: (guardado: boolean) => void }) {
  const [filas, setFilas] = useState<Franja[]>(() => (canal.horario?.length ? canal.horario : [{ hora: '18:00', dias: [], formato: '' }]));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const poner = (i: number, x: Partial<Franja>) => setFilas(filas.map((f, k) => (k === i ? { ...f, ...x } : f)));
  const falta = filas.some((f) => !f.hora) ? 'Escribe la hora.' : filas.some((f) => !f.dias.length) ? 'Elige los días de cada hora.' : '', n = porSemana(filas);
  const guardar = async () => {
    setOcupado(true); setError('');
    try {
      await api(`/api/publisher/canales/${encodeURIComponent(canal.id)}/horario`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ horario: filas }) });
      sonar('ok'); onCerrar(true);
    } catch (e) { setError((e as Error).message); setOcupado(false); sonar('error'); }
  };
  return (
    <Dialogo titulo="Horario fijo" ocupado={ocupado} onCerrar={() => onCerrar(false)}>
      <p><NombreCanal c={canal} /></p>
      <p className="suave">Los días y horas en que publica este canal. Al publicar, cada vídeo ocupa el siguiente hueco libre. Un hueco sin vídeo se queda vacío.</p>
      {filas.map((f, i) => (
        <div key={i} className="franja" role="group" aria-label={`Hora ${i + 1}`}>
          <input type="time" aria-label="Hora" value={f.hora} onChange={(e) => poner(i, { hora: e.target.value })} />
          <div className="dias-semana">
            {DIAS.map(([letra, nombre], d) => <button key={d} type="button" aria-label={nombre} aria-pressed={f.dias.includes(d)} onClick={() => poner(i, { dias: f.dias.includes(d) ? f.dias.filter((x) => x !== d) : [...f.dias, d].sort() })}>{letra}</button>)}
          </div>
          <select aria-label="Tipo de vídeo" value={f.formato} onChange={(e) => poner(i, { formato: e.target.value as Franja['formato'] })}><option value="">Largos y Shorts</option><option value="largo">Solo largos</option><option value="short">Solo Shorts</option></select>
          <button type="button" className="secundario" onClick={() => setFilas(filas.filter((_, k) => k !== i))}>Quitar</button>
        </div>
      ))}
      <p><button type="button" className="secundario" disabled={filas.length >= 20} onClick={() => setFilas([...filas, { hora: '18:00', dias: [], formato: '' }])}>＋ Añadir hora</button></p>
      <p className="suave">{filas.length ? `${n === 1 ? '1 hueco' : `${n} huecos`} por semana. ` : 'Sin horario fijo. '}Lo que ya está programado no cambia de fecha.</p>
      {error && <Fallo texto={error} />}
      <div className="acciones">
        <button disabled={!!falta || ocupado} onClick={() => void guardar()}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
        <button className="secundario" disabled={ocupado} onClick={() => onCerrar(false)}>Cancelar</button>
        {falta && <span className="suave">{falta}</span>}
      </div>
    </Dialogo>
  );
}
