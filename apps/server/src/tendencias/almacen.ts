// Resultados de Tendencias que se guardan enteros en una tabla: estudios de canal y vídeos desmontados.
import { db } from '../db.js';

export interface Trabajo { id: string; estado: 'en_curso' | 'lista' | 'error' | 'cancelada'; paso: string | null; avance: number; avisos: string[]; creado: string }

export function almacen<T extends Trabajo>(tabla: string) {
  db.exec(`CREATE TABLE IF NOT EXISTS ${tabla} (id TEXT PRIMARY KEY, datos TEXT NOT NULL, creado TEXT NOT NULL)`);
  const todos = (): T[] => (db.prepare(`SELECT datos FROM ${tabla} ORDER BY creado DESC`).all() as { datos: string }[]).map((f) => JSON.parse(f.datos));
  const guardar = (t: T) => { db.prepare(`INSERT INTO ${tabla} (id, datos, creado) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET datos = excluded.datos, creado = excluded.creado`).run(t.id, JSON.stringify(t), t.creado); };
  for (const t of todos()) if (t.estado === 'en_curso') guardar({ ...t, estado: 'error', paso: 'Umbra se cerró antes de terminar: inténtalo otra vez' });
  return {
    todos, guardar,
    leer: (id: string): T | null => { const f = db.prepare(`SELECT datos FROM ${tabla} WHERE id = ?`).get(id) as { datos: string } | undefined; return f ? JSON.parse(f.datos) : null; },
    borrar: (id: string) => { db.prepare(`DELETE FROM ${tabla} WHERE id = ?`).run(id); },
    /** Deja escrito cómo ha terminado. Si falló sin llegar a nada, se queda lo que ya había de otra vez. */
    cerrar: (t: T, mal: { cancelada: boolean; texto: string } | null, antes: T | null, vacio: boolean) => {
      if (mal && vacio && antes?.estado === 'lista') { guardar({ ...antes, avisos: [...antes.avisos.filter((a) => !a.startsWith('No se pudo repetir')), `No se pudo repetir: ${mal.texto}`] }); return; }
      guardar({ ...t, estado: !mal ? 'lista' : mal.cancelada ? 'cancelada' : 'error', paso: mal?.texto ?? null, avance: mal ? t.avance : 1 });
    },
  };
}
