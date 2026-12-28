// Productos digitales (ebooks y guías): se guardan enteros en la base de este PC, con sus versiones.
import crypto from 'node:crypto';
import { db } from '../db.js';
import { ahora } from '../util.js';

const EXTENSIONES = ['corta', 'media', 'larga'] as const;
export interface Ficha { titulo: string; idea: string; publico: string; extension: (typeof EXTENSIONES)[number] }
export interface Producto extends Ficha { id: string; revision: number; archivado: string | null; creado: string; actualizado: string }
export interface Version { numero: number; nota: string; creado: string }

db.exec(`
CREATE TABLE IF NOT EXISTS productos (
  id TEXT PRIMARY KEY, datos TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, archivado TEXT, creado TEXT NOT NULL, actualizado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS productos_versiones (
  producto_id TEXT NOT NULL, numero INTEGER NOT NULL, nota TEXT NOT NULL, datos TEXT NOT NULL, creado TEXT NOT NULL, PRIMARY KEY (producto_id, numero)
);`);

type Fila = Omit<Producto, keyof Ficha> & { datos: string };
const montar = ({ datos, ...f }: Fila): Producto => ({ ...f, ...JSON.parse(datos) as Ficha });
const fila = (id: string) => {
  const f = db.prepare('SELECT * FROM productos WHERE id = ?').get(id) as Fila | undefined;
  if (!f) throw new Error('No existe el producto');
  return f;
};

function limpiar(x: unknown): Ficha {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const texto = (campo: string, nombre: string, max: number) => {
    const v = o[campo] ?? '';
    if (typeof v !== 'string') throw new Error(`${nombre}: tiene que ser texto`);
    if (v.trim().length > max) throw new Error(`${nombre}: máximo ${max.toLocaleString('es')} caracteres`);
    return v.trim();
  };
  const titulo = texto('titulo', 'Nombre', 120);
  if (!titulo) throw new Error('Ponle un nombre al producto');
  const extension = EXTENSIONES.find((e) => e === (o.extension ?? 'media'));
  if (!extension) throw new Error('Extensión no válida');
  return { titulo, idea: texto('idea', 'Qué quieres crear', 5000), publico: texto('publico', 'Para quién es', 500), extension };
}

export const productos = () => (db.prepare('SELECT * FROM productos ORDER BY actualizado DESC').all() as Fila[]).map(montar);
export const producto = (id: string) => montar(fila(id));
export const versiones = (id: string) => db.prepare('SELECT numero, nota, creado FROM productos_versiones WHERE producto_id = ? ORDER BY numero DESC').all(id) as Version[];

function insertar(ficha: Ficha) {
  const id = `pr_${crypto.randomUUID().slice(0, 8)}`, t = ahora();
  db.prepare('INSERT INTO productos (id, datos, creado, actualizado) VALUES (?, ?, ?, ?)').run(id, JSON.stringify(ficha), t, t);
  return producto(id);
}
export const crear = (x: unknown) => insertar(limpiar(x));

/** «revision» es la que tenía delante quien guarda: si otra ventana ha guardado después, no se pisa. */
export function guardar(id: string, x: unknown) {
  const ficha = limpiar(x), f = fila(id);
  if ((x as { revision?: unknown }).revision !== f.revision) throw new Error('Este producto se ha cambiado en otra ventana. Recarga la página para ver lo último.');
  escribir(id, JSON.stringify(ficha));
  return producto(id);
}
const escribir = (id: string, datos: string) => db.prepare('UPDATE productos SET datos = ?, revision = revision + 1, actualizado = ? WHERE id = ?').run(datos, ahora(), id);

export function duplicar(id: string) {
  const { titulo, idea, publico, extension } = producto(id);
  return insertar({ titulo: `${titulo.slice(0, 112)} (copia)`, idea, publico, extension });
}

export function archivar(id: string, si: boolean) {
  fila(id);
  db.prepare('UPDATE productos SET archivado = ? WHERE id = ?').run(si ? ahora() : null, id);
  return producto(id);
}

/** Lo borra con sus versiones. No se puede deshacer. */
export const borrar = db.transaction((id: string) => {
  fila(id);
  db.prepare('DELETE FROM productos_versiones WHERE producto_id = ?').run(id);
  db.prepare('DELETE FROM productos WHERE id = ?').run(id);
});

const anotar = (id: string, datos: string, nota: string) => db.prepare(
  'INSERT INTO productos_versiones (producto_id, numero, nota, datos, creado) SELECT ?, COALESCE(MAX(numero), 0) + 1, ?, ?, ? FROM productos_versiones WHERE producto_id = ?').run(id, nota, datos, ahora(), id);
const ultima = (id: string) => db.prepare('SELECT numero, datos FROM productos_versiones WHERE producto_id = ? ORDER BY numero DESC LIMIT 1').get(id) as { numero: number; datos: string } | undefined;

export const guardarVersion = db.transaction((id: string, nota: unknown) => {
  const { datos } = fila(id), u = ultima(id);
  if (u?.datos === datos) throw new Error(`No ha cambiado nada desde la versión ${u.numero}`);
  anotar(id, datos, typeof nota === 'string' ? nota.trim().slice(0, 120) : '');
});

/** Vuelve a una versión. Lo que hay ahora se guarda antes como otra versión, si no lo estaba ya. */
export const recuperar = db.transaction((id: string, numero: number) => {
  const { datos } = fila(id);
  const v = db.prepare('SELECT datos FROM productos_versiones WHERE producto_id = ? AND numero = ?').get(id, numero) as { datos: string } | undefined;
  if (!v) throw new Error('No existe esa versión');
  if (v.datos === datos) return;
  if (!db.prepare('SELECT 1 FROM productos_versiones WHERE producto_id = ? AND datos = ?').get(id, datos)) anotar(id, datos, `Antes de volver a la versión ${numero}`);
  escribir(id, v.datos);
});
