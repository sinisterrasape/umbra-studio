// Lo que la oficina recibe del servidor (apps/server/src/oficina/foto.ts).
import { useEffect, useState } from 'react';
import { seguirOficina } from '../lugar';

export type EstadoAgente = 'trabaja' | 'maquina' | 'vigila' | 'espera' | 'problema' | 'libre';
export interface Encargo { estado: Exclude<EstadoAgente, 'vigila' | 'libre'>; proyecto: string; proyectoId: string; enlace: string; desde: string; novedad?: string; texto: string }
export interface Agente {
  id: string; nombre: string; original: string; oficio: string; hace: string; estado: EstadoAgente; texto: string; accion: string | null; encargos: Encargo[];
  media: { encargos: number; coste: number; conCoste: number; ms: number; conTiempo: number; ia: string } | null;
}
export interface Espera { clave: string; agente: string; nombre: string; tipo: 'espera' | 'problema'; proyecto: string; enlace: string; texto: string; desde: string }
export interface Paso { id: number; hora: string; agente: string | null; proyecto: string; proyectoId: string; tipo: string; texto: string }
export interface Foto {
  agentes: Agente[]; esperan: Espera[]; actividad: Paso[]; enMarcha: number;
  maquina: { corriendo: { recurso: string; proyecto: string; desde: string; texto: string; avance: number | null }[]; cola: number; gpu: boolean };
}

/** La oficina en directo. Con la pestaña tapada se suelta la conexión: el navegador solo permite seis a la vez. */
export function useFoto(): [Foto | null, boolean] {
  const [foto, setFoto] = useState<Foto | null>(null), [cortado, setCortado] = useState(false);
  useEffect(() => {
    let dejar: (() => void) | null = null;
    const mirar = () => {
      if (document.hidden) { dejar?.(); dejar = null; return; }
      if (dejar) return;
      dejar = seguirOficina((t) => {
        const f = JSON.parse(t) as Foto;
        setFoto(f); setCortado(false);
        window.dispatchEvent(new CustomEvent('oficina-esperan', { detail: f.esperan.length })); // el número de la barra, a la vez
      }, () => setCortado(true));
    };
    mirar();
    document.addEventListener('visibilitychange', mirar);
    return () => { document.removeEventListener('visibilitychange', mirar); dejar?.(); };
  }, []);
  return [foto, cortado];
}
