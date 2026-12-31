// Los archivos que la IA tiene que dejar escritos en cada fase, para no gastar un render si se paró antes de tiempo.
// Los declaran las propias instrucciones: <!-- umbra escribe: src/guion.ts?horizontal textos/{idioma}.json textos/{extra}.json -->
// «{idioma}» = el principal; «{extra}» = uno por cada idioma adicional; «?condición» = solo si se cumple (las de «si» en estilo.json).
// Uno que sigue igual que en la plantilla tampoco está escrito: puede traer los textos de un vídeo de ejemplo. Sin esa línea no se comprueba nada.
import fs from 'node:fs';
import path from 'node:path';
import { cumple, type OpcionesEntrega } from './opciones.js';

const leer = (a: string): string | null => { try { return fs.readFileSync(a, 'utf8').replaceAll('\r\n', '\n'); } catch { return null; } };

/** «instrucciones»: su texto, ya con los huecos rellenos. */
export function sinEscribir(instrucciones: string, trabajo: string, o: OpcionesEntrega, plantilla?: string): string[] {
  const pedidos = instrucciones.replaceAll('\r\n', '\n').match(/<!--\s*umbra escribe:\s*(.+?)\s*-->/)?.[1].split(/\s+/) ?? [];
  return pedidos.flatMap((pedido) => {
    const [r, si] = pedido.split('?');
    if (!cumple(si, o)) return [];
    return r.includes('{extra}') ? Object.keys(o.extras).map((c) => r.replaceAll('{extra}', c)) : [r.replaceAll('{idioma}', o.idioma)];
  }).flatMap((r) => {
    const t = leer(path.join(trabajo, r));
    if (t === null) return [r];
    if (!t.trim()) return [`${r} (está vacío)`];
    if (r.endsWith('.json')) try { JSON.parse(t); } catch { return [`${r} (no es un JSON válido)`]; }
    return plantilla && t === leer(path.join(plantilla, r)) ? [`${r} (sigue siendo el de la plantilla)`] : [];
  });
}
