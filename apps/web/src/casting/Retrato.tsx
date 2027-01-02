// Un personaje a la vista: el dibujo de la IA, si lo tiene, o el boceto.
import { useMemo } from 'react';
import { COLORES, type Ficha, type Gesto } from '../../../server/src/casting/rasgos';
import type { TareaProducto } from '../tipos';
import { boceto, type Vista } from './boceto';

export interface Personaje extends Ficha {
  id: string; revision: number; creado: string; actualizado: string; imagenes: { id: string; nombre: string; ancho: number; alto: number }[];
  /** Los recortes de las láminas de Flow. */
  poses: { id: string; v: string; ancho: number; alto: number }[];
  /** «viejo»: la ficha ha cambiado desde que se hizo. */
  dibujo: { v: number; viejo: boolean; por: string; hayAntes: boolean } | null;
  tarea: (TareaProducto & { que: 'entender' | 'dibujar' }) | null;
}
export const urlPose = (id: string, p: Personaje['poses'][number]) => `/api/casting/${encodeURIComponent(id)}/poses/${p.id}?v=${p.v}`;
export function Retrato({ f, p, vista = 'frente', gesto = 'normal', busto, saluda }: { f: Ficha; p?: Personaje | null; vista?: Vista; gesto?: Gesto; busto?: boolean; saluda?: boolean }) {
  const svg = useMemo(() => (p?.dibujo ? '' : boceto(f, { vista, gesto, busto, pose: saluda ? 'saluda' : 'parado' })), [f, p?.dibujo, vista, gesto, busto, saluda]);
  // Sin dibujo de la IA, mejor la lámina de la persona que el boceto.
  const suya = !p?.dibujo && p?.poses.find((x) => x.id === (busto || (vista === 'frente' && gesto !== 'normal') ? `gestos-${gesto}` : `angulos-${vista === 'perfil' ? 'lado' : vista}`));
  if (suya) return <img className="retrato" alt={`${f.nombre}, de tus láminas`} src={urlPose(p!.id, suya)} />;
  if (!p?.dibujo) return <span className="retrato" role="img" aria-label={`Boceto de ${f.nombre || 'tu personaje'}`} dangerouslySetInnerHTML={{ __html: svg }} />;
  const cual = busto ? `busto-${gesto}` : vista === 'frente' && gesto !== 'normal' ? gesto : vista;
  return <img className="retrato" alt={`Dibujo de ${f.nombre}`} src={`/api/casting/${encodeURIComponent(p.id)}/dibujo/${cual}.svg?v=${p.dibujo.v}&c=${COLORES.map(([k]) => f.colores[k].slice(1)).join('-')}`} />;
}
