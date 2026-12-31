// Los archivos que la IA tiene que dejar escritos en cada fase, para no gastar un render si se paró antes de tiempo.
// Los declaran las propias instrucciones: <!-- umbra escribe: metadatos.json traducciones/{extra}.json -->
// «{extra}» = uno por cada idioma adicional del vídeo. Sin esa línea no se comprueba nada.
import fs from 'node:fs';
import path from 'node:path';
import type { OpcionesEntrega } from './opciones.js';

export function sinEscribir(instrucciones: string, trabajo: string, o: OpcionesEntrega): string[] {
  let texto = '';
  try { texto = fs.readFileSync(instrucciones, 'utf8'); } catch { return []; }
  const pedidos = texto.match(/<!--\s*umbra escribe:\s*(.+?)\s*-->/)?.[1].split(/\s+/) ?? [];
  return pedidos.flatMap((r) => (r.includes('{extra}') ? Object.keys(o.extras).map((c) => r.replaceAll('{extra}', c)) : [r])).flatMap((r) => {
    let t: string;
    try { t = fs.readFileSync(path.join(trabajo, r), 'utf8'); } catch { return [r]; }
    if (!t.trim()) return [`${r} (está vacío)`];
    if (r.endsWith('.json')) try { JSON.parse(t); } catch { return [`${r} (no es un JSON válido)`]; }
    return [];
  });
}
