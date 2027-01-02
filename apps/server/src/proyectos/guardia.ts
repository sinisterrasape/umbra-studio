// El motor que fabrica el vídeo (trabajo/motor) es de Umbra, no de la IA: al preparar el proyecto se apunta cómo es cada archivo y,
// antes de ejecutarlo, lo que haya cambiado vuelve a estar como estaba. Las copias van en datos/motores, una sola vez cada archivo.
// Los proyectos de antes no tienen nada apuntado y siguen igual. 100 vs 100 y Animatomía no usan este motor.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';
import { db } from '../db.js';
import { emitir } from '../eventos.js';

db.exec('CREATE TABLE IF NOT EXISTS motor_guardado (proyecto_id TEXT PRIMARY KEY, archivos TEXT NOT NULL)');
export const COPIAS = path.join(DATOS_DIR, 'motores');
const DEL_MOTOR = /^python motor\/motor\.py (\w+)/;
/** Lo que Python o Node cargarían solos si apareciera en la carpeta. */
const CODIGO = /\.(py|pyc|pyw|pyd|dll|so|dylib|js|mjs|cjs|node|json|html|css)$/i;
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

function archivos(dir: string, rel = ''): string[] {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? archivos(dir, r) : [r];
  });
}
const guardado = (id: string) => { const f = db.prepare('SELECT archivos FROM motor_guardado WHERE proyecto_id = ?').pluck().get(id) as string | undefined; return f ? JSON.parse(f) as Record<string, string> : null; };
/** ¿Tiene este proyecto el motor protegido? */
export const protegido = (id: string) => !!guardado(id);

function guardar(id: string, motor: string) {
  const r: Record<string, string> = {};
  fs.mkdirSync(COPIAS, { recursive: true });
  for (const f of archivos(motor)) {
    if (f.includes('__pycache__/')) continue;
    const b = fs.readFileSync(path.join(motor, f)), h = sha(b), copia = path.join(COPIAS, h);
    r[f] = h;
    if (!fs.existsSync(copia)) { fs.writeFileSync(`${copia}.${process.pid}`, b); fs.renameSync(`${copia}.${process.pid}`, copia); }
  }
  db.prepare('INSERT OR REPLACE INTO motor_guardado (proyecto_id, archivos) VALUES (?, ?)').run(id, JSON.stringify(r));
}

/** Deja el motor como estaba. Devuelve lo que había cambiado. */
export function restaurar(id: string, trabajo: string): string[] {
  const g = guardado(id), motor = path.join(trabajo, 'motor');
  if (!g) return [];
  const mal: string[] = [];
  // Un enlace en su sitio llevaría a escribir en otra carpeta.
  if (fs.existsSync(motor) && fs.lstatSync(motor).isSymbolicLink()) { fs.rmSync(motor, { recursive: true, force: true }); mal.push('motor'); }
  fs.mkdirSync(motor, { recursive: true });
  for (const e of fs.readdirSync(motor, { withFileTypes: true, recursive: true })) {
    const ruta = path.join(e.parentPath, e.name), rel = path.relative(motor, ruta).replaceAll('\\', '/');
    if (e.isSymbolicLink()) { fs.rmSync(ruta, { recursive: true, force: true }); mal.push(rel); }
    // Python vuelve a hacer su caché: no es un cambio de nadie.
    else if (e.isDirectory() && e.name === '__pycache__') fs.rmSync(ruta, { recursive: true, force: true });
    else if (e.isFile() && !rel.includes('__pycache__/') && !Object.hasOwn(g, rel) && CODIGO.test(rel)) { fs.rmSync(ruta, { force: true }); mal.push(rel); }
  }
  for (const [rel, h] of Object.entries(g)) {
    const ruta = path.join(motor, rel);
    if (fs.existsSync(ruta) && fs.statSync(ruta).isFile() && sha(fs.readFileSync(ruta)) === h) continue;
    const copia = path.join(COPIAS, h), b = fs.existsSync(copia) ? fs.readFileSync(copia) : null;
    if (!b || sha(b) !== h) throw new Error(`Ha cambiado «motor/${rel}» y falta su copia en datos/motores. Crea el vídeo de nuevo.`);
    fs.rmSync(ruta, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    fs.writeFileSync(ruta, b); mal.push(rel);
  }
  return mal;
}

/** La cola lo llama antes de ejecutar algo de un proyecto. */
export function antes(id: string | undefined, trabajo: string, comando: string) {
  const orden = DEL_MOTOR.exec(comando)?.[1];
  if (!id || !orden) return;
  // «preparar» trae el motor de Umbra: lo apuntado antes ya no vale.
  if (orden === 'preparar') return void db.prepare('DELETE FROM motor_guardado WHERE proyecto_id = ?').run(id);
  const mal = restaurar(id, trabajo);
  if (mal.length) emitir(id, null, 'aviso', { texto: `El motor del vídeo había cambiado y Umbra lo ha dejado como estaba (${mal.slice(0, 3).join(', ')}${mal.length > 3 ? '…' : ''}).` });
}
/** Y esto, cuando ha terminado bien. */
export function despues(id: string | undefined, trabajo: string, comando: string) {
  if (id && DEL_MOTOR.exec(comando)?.[1] === 'preparar') guardar(id, path.join(trabajo, 'motor'));
}

/** Al borrar un proyecto: también las copias que ya no usa ningún otro. */
export function olvidar(id: string) {
  if (!db.prepare('DELETE FROM motor_guardado WHERE proyecto_id = ?').run(id).changes) return;
  const usadas = new Set((db.prepare('SELECT archivos FROM motor_guardado').pluck().all() as string[]).flatMap((x) => Object.values(JSON.parse(x) as Record<string, string>)));
  for (const f of fs.existsSync(COPIAS) ? fs.readdirSync(COPIAS) : []) if (/^[0-9a-f]{64}$/.test(f) && !usadas.has(f)) fs.rmSync(path.join(COPIAS, f), { force: true });
}
