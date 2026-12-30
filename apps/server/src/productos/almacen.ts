// Productos digitales (ebooks y guías): la ficha y el índice, enteros en la base de este PC, con sus versiones.
import crypto from 'node:crypto';
import { db } from '../db.js';
import { ahora } from '../util.js';

const EXTENSIONES = ['corta', 'media', 'larga'] as const;
export type Extension = (typeof EXTENSIONES)[number];
export interface Capitulo { id: string; titulo: string; resumen: string }
/** Lo que propone la IA y la persona retoca. «por»: qué IA lo hizo. «fuentes»: las webs que consultó, si buscó. */
export interface Indice { titulo: string; subtitulo: string; resultado: string; capitulos: Capitulo[]; otros: string[]; fuentes: { titulo: string; url: string }[]; por: string; aprobado: boolean }
/** «canal»: el de Publisher del que parte, si parte de uno. «web»: si la IA puede buscar en internet. */
export interface Ficha { titulo: string; idea: string; publico: string; extension: Extension; canal: { id: string; nombre: string } | null; web: boolean; indice: Indice | null }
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
const montar = ({ datos, ...f }: Fila): Producto => ({ ...f, canal: null, web: false, indice: null, ...JSON.parse(datos) as Omit<Ficha, 'canal' | 'web' | 'indice'> });
const fila = (id: string) => {
  const f = db.prepare('SELECT * FROM productos WHERE id = ?').get(id) as Fila | undefined;
  if (!f) throw new Error('No existe el producto');
  return f;
};

const objeto = (x: unknown) => (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
const lector = (x: unknown) => {
  const o = objeto(x);
  return (campo: string, nombre: string, max: number) => {
    const v = o[campo] ?? '';
    if (typeof v !== 'string') throw new Error(`${nombre}: tiene que ser texto`);
    if (v.trim().length > max) throw new Error(`${nombre}: máximo ${max.toLocaleString('es')} caracteres`);
    return v.trim();
  };
};
const lista = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(0, max) : []);
export const MAX_CAPITULOS = 40;
export const nuevoCapitulo = () => `c_${crypto.randomUUID().slice(0, 8)}`;

export function limpiarIndice(x: unknown): Indice | null {
  if (!x) return null;
  const o = objeto(x), texto = lector(x), vistos = new Set<string>();
  if (Array.isArray(o.capitulos) && o.capitulos.length > MAX_CAPITULOS) throw new Error(`Máximo ${MAX_CAPITULOS} capítulos`);
  const i: Indice = {
    titulo: texto('titulo', 'Título', 200), subtitulo: texto('subtitulo', 'Subtítulo', 300), resultado: texto('resultado', 'Qué sabrá hacer quien lo lea', 1000),
    capitulos: lista(o.capitulos, MAX_CAPITULOS).map((c, n) => {
      const t = lector(c), id = objeto(c).id, suyo = typeof id === 'string' && /^c_[\w-]{1,20}$/.test(id) && !vistos.has(id) ? id : nuevoCapitulo();
      vistos.add(suyo);
      return { id: suyo, titulo: t('titulo', `Capítulo ${n + 1}`, 200), resumen: t('resumen', `Capítulo ${n + 1}, de qué va`, 1000) };
    }),
    otros: lista(o.otros, 5).filter((s): s is string => typeof s === 'string' && !!s.trim()).map((s) => s.trim().slice(0, 200)),
    fuentes: lista(o.fuentes, 30).map((f) => { const { titulo, url } = objeto(f); return { titulo: String(titulo ?? '').trim().slice(0, 200), url: String(url ?? '').trim() }; }).filter((f) => /^https?:\/\/[^\s"<>]{4,1000}$/.test(f.url)),
    por: texto('por', 'IA', 60), aprobado: o.aprobado === true,
  };
  if (i.aprobado) {
    if (!i.titulo) throw new Error('Ponle un título al libro antes de aprobar el índice');
    if (!i.capitulos.length) throw new Error('El índice no tiene capítulos');
    const sin = i.capitulos.findIndex((c) => !c.titulo);
    if (sin >= 0) throw new Error(`El capítulo ${sin + 1} no tiene título`);
  }
  return i;
}

function limpiar(x: unknown): Ficha {
  const o = objeto(x), texto = lector(x);
  const titulo = texto('titulo', 'Nombre', 120);
  if (!titulo) throw new Error('Ponle un nombre al producto');
  const extension = EXTENSIONES.find((e) => e === (o.extension ?? 'media'));
  if (!extension) throw new Error('Extensión no válida');
  const canal = o.canal ? { id: lector(o.canal)('id', 'Canal', 60), nombre: lector(o.canal)('nombre', 'Canal', 120) } : null;
  if (canal && !/^[\w-]{10,60}$/.test(canal.id)) throw new Error('Canal no válido');
  return { titulo, idea: texto('idea', 'Qué quieres crear', 5000), publico: texto('publico', 'Para quién es', 500), extension, canal, web: o.web === true, indice: limpiarIndice(o.indice) };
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
  const p = producto(id);
  return insertar(limpiar({ ...p, titulo: `${p.titulo.slice(0, 112)} (copia)` }));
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

/** Cambia el índice y deja la ficha como esté ahora. El índice que hubiera se guarda antes como versión, si no lo estaba ya. */
export const ponerIndice = db.transaction((id: string, indice: Indice, nota: string) => {
  const { datos } = fila(id), ficha = JSON.parse(datos) as Ficha;
  if (ficha.indice && !db.prepare('SELECT 1 FROM productos_versiones WHERE producto_id = ? AND datos = ?').get(id, datos)) anotar(id, datos, nota);
  escribir(id, JSON.stringify(limpiar({ ...ficha, indice })));
});
