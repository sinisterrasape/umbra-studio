import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { db } from '../db.js';
import { PROYECTOS_DIR } from '../config.js';
import { motorDe } from '../motores/index.js';
import { borrarMiniaturas } from '../publisher/material.js';
import { subiendo } from '../publisher/subida.js';
import { olvidar } from './guardia.js';
import { borrando, cancelar, fases, proyecto, rutas, trabajando, type Proyecto } from './motor.js';

const ID_VALIDO = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const mismaRuta = (a: string, b: string) =>
  process.platform === 'win32' ? path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase() : path.resolve(a) === path.resolve(b);

/**
 * Devuelve la carpeta del proyecto SOLO si es exactamente PROYECTOS_DIR\<id>: nunca la carpeta de proyectos,
 * ni una superior, ni otra ruta guardada en la base de datos, ni un enlace o unión que apunte fuera.
 * Devuelve null si la carpeta ya no existe. Lanza un error si algo no cuadra (y entonces no se borra nada).
 */
export function carpetaSeguraDeProyecto(p: Pick<Proyecto, 'id' | 'carpeta'>, base = PROYECTOS_DIR): string | null {
  if (!ID_VALIDO.test(p.id)) throw new Error(`Identificador de proyecto no válido: «${p.id}»`);
  const raiz = path.resolve(base);
  const esperada = path.join(raiz, p.id);
  if (!mismaRuta(p.carpeta, esperada)) throw new Error(`La carpeta guardada (${p.carpeta}) no es la del proyecto (${esperada}): no se borra nada`);
  const rel = path.relative(raiz, esperada);
  if (!rel || rel === '.' || rel.startsWith('..') || path.isAbsolute(rel) || rel.includes(path.sep)) throw new Error('Ruta fuera de la carpeta de proyectos: no se borra nada');
  if (!fs.existsSync(esperada)) return null;
  if (fs.lstatSync(esperada).isSymbolicLink()) throw new Error('La carpeta del proyecto es un enlace: no se borra nada');
  // Uniones de Windows y enlaces intermedios: la ruta real tiene que seguir colgando de la carpeta de proyectos.
  if (!mismaRuta(fs.realpathSync.native(esperada), path.join(fs.realpathSync.native(raiz), p.id))) throw new Error('La carpeta del proyecto apunta a otro sitio: no se borra nada');
  return esperada;
}

/** Carpeta de Claude Code con el historial de las sesiones del proyecto (~/.claude/projects/<ruta codificada>). */
export function carpetaHistorialClaude(p: Pick<Proyecto, 'id' | 'carpeta'>): string | null {
  const config = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude');
  const base = path.join(config, 'projects');
  if (!fs.existsSync(base)) return null;
  // Claude Code nombra la carpeta con la ruta de trabajo cambiando todo lo que no es letra o número por «-».
  const nombre = rutas(p).trabajo.replace(/[^A-Za-z0-9]/g, '-');
  if (!/^[A-Za-z0-9-]+$/.test(nombre) || !nombre.includes(p.id)) return null;
  const dir = path.join(base, nombre);
  if (!fs.existsSync(dir)) return null;
  if (fs.lstatSync(dir).isSymbolicLink()) throw new Error('El historial de Claude del proyecto es un enlace: no se borra');
  if (!mismaRuta(path.dirname(fs.realpathSync.native(dir)), fs.realpathSync.native(base))) throw new Error('El historial de Claude apunta a otro sitio: no se borra');
  return dir;
}

/** Conversaciones del proyecto que otros motores guardan en archivos con el id de la sesión en el nombre. */
export function archivosDeSesion(p: Pick<Proyecto, 'id' | 'motor'>): string[] {
  // Las fases guardan la última conversación; las de las IA que se agotaron por el camino están en los eventos.
  const usadas = new Map(fases(p.id).map((f) => [f.sesion_id, motorDe(p.motor)]));
  for (const { datos } of db.prepare("SELECT datos FROM eventos WHERE proyecto_id = ? AND tipo = 'claude' AND datos LIKE '%\"motor\"%'").all(p.id) as { datos: string }[]) {
    const d = JSON.parse(datos);
    if (d.tipo === 'inicio') usadas.set(d.sesionId, motorDe(d.motor));
  }
  return [...usadas].flatMap(([sesion, m]) => {
    if (!m.historial || !sesion || !/^[\w-]{16,}$/.test(sesion)) return [];
    const { base, parte } = m.historial(sesion);
    if (!fs.existsSync(base)) return [];
    return fs.readdirSync(base, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name.includes(parte)).map((f) => path.join(f.parentPath, f.name));
  });
}

/** «ultimo»: cuándo se tocó por última vez algo de dentro. No entra en los enlaces. */
export async function tamano(dir: string): Promise<{ bytes: number; archivos: number; ultimo: number }> {
  let bytes = 0, archivos = 0, ultimo = 0;
  const pila = [dir];
  while (pila.length) {
    const d = pila.pop()!;
    let entradas: fs.Dirent[];
    try { entradas = await fs.promises.readdir(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entradas) {
      const r = path.join(d, e.name);
      if (e.isDirectory()) pila.push(r);
      else if (e.isFile()) {
        archivos++;
        try { const s = await fs.promises.stat(r); bytes += s.size; ultimo = Math.max(ultimo, s.mtimeMs, s.ctimeMs); } catch { /* desapareció */ }
      }
    }
  }
  return { bytes, archivos, ultimo };
}

export async function tamanoProyecto(id: string) {
  const p = proyecto(id);
  if (!p) throw new Error('No existe el proyecto');
  const dir = carpetaSeguraDeProyecto(p);
  return { ...(dir ? await tamano(dir) : { bytes: 0, archivos: 0 }), trabajando: trabajando(id) };
}

/**
 * Borrado completo: detiene lo que esté en marcha, borra la carpeta del proyecto (entrada, trabajo con renders
 * y node_modules, logs), el historial de la IA de ese proyecto y sus filas de la base de datos.
 * Si la carpeta no se puede borrar, la base de datos se conserva para poder reintentarlo.
 */
export async function borrarProyecto(id: string): Promise<{ bytes: number; archivos: number }> {
  const p = proyecto(id);
  if (!p) throw new Error('No existe el proyecto');
  if (borrando.has(id)) throw new Error('El proyecto ya se está borrando');
  if (subiendo(id)) throw new Error('Se está subiendo a YouTube. Espera a que termine o cancélalo en Publisher');
  const dir = carpetaSeguraDeProyecto(p); // valida antes de tocar nada
  const historial = carpetaHistorialClaude(p), sesiones = archivosDeSesion(p);
  borrando.add(id);
  try {
    if (trabajando(id)) {
      cancelar(id);
      const t0 = Date.now();
      while (trabajando(id)) {
        if (Date.now() - t0 > 60000) throw new Error('No se pudo detener el proyecto a tiempo: inténtalo de nuevo');
        await new Promise((r) => setTimeout(r, 300));
      }
      await new Promise((r) => setTimeout(r, 1000)); // Windows tarda un momento en soltar los archivos
    }
    const medido = dir ? await tamano(dir) : { bytes: 0, archivos: 0 };
    if (dir) {
      await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
      if (fs.existsSync(dir)) throw new Error(`No se pudo borrar del todo ${dir} (¿algún archivo abierto en otro programa?)`);
    }
    if (historial) await fs.promises.rm(historial, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    for (const f of sesiones) await fs.promises.rm(f, { force: true, maxRetries: 5, retryDelay: 300 });
    borrarMiniaturas(id);
    olvidar(id);
    db.transaction(() => {
      for (const tabla of ['eventos', 'trabajos', 'fases', 'ordenes_prueba']) db.prepare(`DELETE FROM ${tabla} WHERE proyecto_id = ?`).run(id);
      db.prepare('DELETE FROM proyectos WHERE id = ?').run(id);
    })();
    return medido;
  } finally {
    borrando.delete(id);
  }
}
