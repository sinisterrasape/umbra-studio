// Un personaje a la vista: la lámina de la persona o el dibujo de la IA, si los tiene, o su figura.
import { COLORES, type Ficha, type Gesto } from '../../../server/src/casting/rasgos';
import type { TareaProducto } from '../tipos';
import { Figura, type Vista } from './Figura';

export interface Personaje extends Ficha {
  id: string; revision: number; creado: string; actualizado: string; imagenes: { id: string; nombre: string; ancho: number; alto: number }[];
  /** Los recortes de las láminas de Flow. */
  poses: { id: string; v: string; ancho: number; alto: number }[];
  /** «viejo»: la ficha ha cambiado desde que se hizo. */
  dibujo: { v: number; viejo: boolean; por: string; hayAntes: boolean } | null;
  tarea: (TareaProducto & { que: 'entender' | 'dibujar' }) | null;
}
export const urlPose = (id: string, p: Personaje['poses'][number]) => `/api/casting/${encodeURIComponent(id)}/poses/${p.id}?v=${p.v}`;
export function Retrato({ f, p, vista = 'frente', gesto = 'normal', busto, mueve }: { f: Ficha; p?: Personaje | null; vista?: Vista; gesto?: Gesto; busto?: boolean; mueve?: string }) {
  const cara = busto || (vista === 'frente' && gesto !== 'normal'), dibujo = vista === 'tres' ? null : p?.dibujo;
  // Sin dibujo de la IA, mejor la lámina de la persona que la figura.
  const suya = !dibujo && p?.poses.find((x) => x.id === (cara ? `gestos-${gesto}` : `angulos-${vista === 'perfil' ? 'lado' : vista}`));
  if (suya) return <img className="retrato" alt={`${f.nombre}, de tus láminas`} src={urlPose(p!.id, suya)} />;
  if (!dibujo) return <Figura f={f} vista={vista} gesto={gesto} busto={busto} mueve={mueve} ancho={busto ? 180 : 300} alto={busto ? 180 : 420} />;
  return <img className="retrato" alt={`Dibujo de ${f.nombre}`} src={`/api/casting/${encodeURIComponent(p!.id)}/dibujo/${busto ? `busto-${gesto}` : cara ? gesto : vista}.svg?v=${dibujo.v}&c=${COLORES.map(([k]) => f.colores[k].slice(1)).join('-')}`} />;
}
