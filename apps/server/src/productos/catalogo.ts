// Las plantillas y portadas que se pueden elegir: las de Umbra (plantillas/plantillas.json) y las que añade cada persona (datos/plantillas).
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';

export interface Plantilla { id: string; nombre: string; texto: string; grupo: string; color: string; /** Solo las añadidas: de dónde sale, qué IA la adaptó y si se puede volver a como estaba. */ de?: { paquete: string; version: string; autores: string; licencia: string }; por?: string; antes?: boolean; /** El último cambio está deshecho: volver lo rehace. */ deshecho?: boolean; /** Sube cada vez que cambia. */ vez?: number }
export const PLANTILLAS_DIR = path.resolve(import.meta.dirname, '../../plantillas'), PROPIAS_DIR = path.join(DATOS_DIR, 'plantillas');
const lista = path.join(PROPIAS_DIR, 'propias.json');
const deUmbra = JSON.parse(fs.readFileSync(path.join(PLANTILLAS_DIR, 'plantillas.json'), 'utf8')) as { plantillas: Plantilla[]; portadas: { id: string; nombre: string; foto?: boolean }[] };

export const propias = (): Plantilla[] => { try { return JSON.parse(fs.readFileSync(lista, 'utf8')); } catch { return []; } };
export function guardarPropias(xs: Plantilla[]) {
  fs.mkdirSync(PROPIAS_DIR, { recursive: true });
  fs.writeFileSync(`${lista}.nueva`, JSON.stringify(xs, null, 1)); fs.renameSync(`${lista}.nueva`, lista);
}
export const catalogo = () => ({ plantillas: [...deUmbra.plantillas, ...propias()], portadas: deUmbra.portadas });
/** Un archivo de una plantilla añadida: su .typ, su muestra .webp, su licencia o cómo era antes del último cambio. */
export const rutaPropia = (id: string, ext: string) => path.join(PROPIAS_DIR, `${id}${ext}`);
