// Lo que comparten las pantallas de Tendencias, y en parte las de Productos: cifras, enlaces, elección de IA, avance y competencia.
import { useEffect, useState } from 'react';
import { api, postJson } from '../api';
import { copia, RITMO } from '../lugar';
import { Fallo } from './Fallo';

export type Estado = 'en_curso' | 'lista' | 'error' | 'cancelada';
export interface Video { id: string; titulo: string; vistas: number; segundos: number; dias: number | null; outlier: number }
export type Nivel = 'libre' | 'hueco' | 'competido' | 'duro';

export const corto = new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 });
export const veces = (n: number) => `${n.toLocaleString('es', { maximumFractionDigits: n < 10 ? 1 : 0 })}x`;
export const hace = (d: number | null) => (d === null ? '' : d < 1 ? 'hoy' : d < 30 ? `hace ${d} ${d === 1 ? 'día' : 'días'}` : d < 365 ? `hace ${Math.round(d / 30)} ${Math.round(d / 30) === 1 ? 'mes' : 'meses'}` : d < 730 ? 'hace un año' : `hace ${Math.floor(d / 365)} años`);
export const enlace = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const NIVELES: Record<Nivel, [clase: string, nombre: string, explica: string]> = {
  libre: ['si', 'Casi libre', 'Apenas hay canales propios de este idioma.'],
  hueco: ['si', 'Hay hueco', 'Hay competencia, pero pocos canales fuertes.'],
  competido: ['duda', 'Competido', 'Ya hay canales fuertes: hace falta un ángulo distinto.'],
  duro: ['no', 'Muy competido', 'Varios canales fuertes dominan los resultados.'],
};

const GUARDADA = 'umbra-tendencias';
export interface Eleccion { modo: 'auto' | 'ia' | 'gusto'; nexlev: boolean; ronda: boolean; ia: string }
const BASE: Eleccion = { modo: 'auto', nexlev: true, ronda: true, ia: '' };
/** Cómo se busca y con qué IA. Se recuerda en este navegador. */
export function useEleccion() {
  const [eleccion, setEleccion] = useState<Eleccion>(() => { try { return { ...BASE, ...JSON.parse(localStorage.getItem(GUARDADA) ?? '{}') }; } catch { return BASE; } });
  const elegir = (x: Partial<Eleccion>) => { const n = { ...eleccion, ...x }; setEleccion(n); localStorage.setItem(GUARDADA, JSON.stringify(n)); };
  return [eleccion, elegir] as const;
}
export function SelectorIA({ texto, valor, onChange }: { texto: string; valor: string; onChange: (ia: string) => void }) {
  const [ias, setIas] = useState<{ id: string; nombre: string; sesion: boolean }[]>(() => copia<{ motores: { id: string; nombre: string; sesion: boolean }[] }>('/api/motores')?.motores ?? []);
  useEffect(() => void api<{ motores: typeof ias }>('/api/motores').then((d) => setIas(d.motores), () => {}), []);
  return <>
    <label htmlFor="ia">{texto}</label>
    <select id="ia" value={ias.some((m) => m.id === valor) ? valor : ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">La primera disponible, en el orden de Ajustes</option>
      {ias.map((m) => <option key={m.id} value={m.id} disabled={!m.sesion}>{m.nombre}{!m.sesion && ' (sin conectar)'}</option>)}
    </select>
  </>;
}

/** Cómo va una tarea y cómo terminó. */
export function Marcha({ t, cancelada, cancelar = '/api/tendencias/cancelar', repetir }: { t: { estado: Estado; paso: string | null; avance: number; avisos: string[] }; cancelada: string; cancelar?: string; repetir?: () => void }) {
  return (
    <div aria-live="polite">
      {t.estado === 'en_curso' && <div className="panel">
        <p><b>{t.paso}</b></p>
        <progress max={1} value={t.avance} aria-label="Avance" />
        <div className="acciones"><button className="secundario" onClick={() => void postJson(cancelar, {}).catch(() => {})}>Cancelar</button></div>
      </div>}
      {t.estado === 'error' && <Fallo texto={t.paso ?? 'La tarea se ha parado'} repetir={repetir} tarea ia />}
      {t.estado === 'cancelada' && <p className="aviso">{cancelada}</p>}
      {t.avisos.map((a) => <p key={a} className="aviso">{a}</p>)}
    </div>
  );
}

/** Repite una consulta mientras la tarea sigue en marcha. */
export function useSeguir(enCurso: boolean, pedir: () => Promise<unknown>, clave: string) {
  useEffect(() => {
    if (!enCurso) return;
    const t = setInterval(() => void pedir().catch(() => {}), RITMO);
    return () => clearInterval(t);
  }, [enCurso, clave]);
}
