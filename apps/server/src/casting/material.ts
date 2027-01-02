// Lleva las poses de un personaje a un vídeo de la biblioteca: al doble de tamaño y apuntadas en material/fuentes.json.
import fs from 'node:fs';
import path from 'node:path';
import { ejecutar } from '../util.js';
import * as casting from './almacen.js';

/** «Nika» → «nika»: como se le llama dentro del vídeo. */
export const apodo = (nombre: string) => nombre.normalize('NFD').replace(/[^\w ]/g, '').trim().toLowerCase().replace(/\s+/g, '-') || 'personaje';

export async function llevarAlVideo(id: string, trabajo: string, como?: string): Promise<{ apodo: string; poses: string[] }> {
  const p = casting.personaje(id), a = como ?? apodo(p.nombre), dir = path.join(trabajo, 'material', a), lista = path.join(trabajo, 'material/fuentes.json');
  if (!p.poses.length) throw new Error(`«${p.nombre}» todavía no tiene láminas recortadas`);
  fs.mkdirSync(dir, { recursive: true });
  const fuentes = fs.existsSync(lista) ? JSON.parse(fs.readFileSync(lista, 'utf8')) : {};
  for (let i = 0; i < p.poses.length; i += 6) await Promise.all(p.poses.slice(i, i + 6).map(async (x) => {
    const r = await ejecutar('ffmpeg', ['-y', '-v', 'error', '-i', casting.pose(id, x.id), '-vf', 'scale=iw*2:ih*2:flags=lanczos,unsharp=5:5:0.6', path.join(dir, `${x.id}.png`)], { timeoutMs: 60_000 });
    if (r.codigo !== 0) throw new Error(`No se pudo preparar la pose «${x.id}»`);
  }));
  for (const x of p.poses) fuentes[`${a}/${x.id}`] = { tipo: 'foto', archivo: `${a}/${x.id}.png`, w: x.ancho * 2, h: x.alto * 2 };
  fs.writeFileSync(lista, JSON.stringify(fuentes, null, 1));
  return { apodo: a, poses: p.poses.map((x) => x.id) };
}
