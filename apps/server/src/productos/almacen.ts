// Productos digitales (ebooks y guías): la ficha, el índice y el texto, enteros en la base de este PC, con sus versiones.
import type { Aspecto } from './svg.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.js';
import { ahora } from '../util.js';
import { catalogo } from './catalogo.js';

const EXTENSIONES = ['corta', 'media', 'larga'] as const;
export type Extension = (typeof EXTENSIONES)[number];
export interface Capitulo { id: string; titulo: string; resumen: string }
/** Lo que propone la IA y la persona retoca. «por»: qué IA lo hizo. «fuentes»: las webs que consultó, si buscó. */
export interface Indice { titulo: string; subtitulo: string; resultado: string; capitulos: Capitulo[]; otros: string[]; fuentes: { titulo: string; url: string }[]; por: string; aprobado: boolean }
/** «canal»: el de Publisher del que parte, si parte de uno. «web»: si la IA puede buscar en internet. */
export interface Ficha { titulo: string; idea: string; publico: string; extension: Extension; canal: { id: string; nombre: string } | null; web: boolean; indice: Indice | null }
/** Lo escrito en un capítulo, en bloques. En los textos, **negrita**, *cursiva* y [enlace](https://…). «material»: id de una imagen del producto. */
export type Bloque = { id: string } & (
  | { tipo: 'apartado'; texto: string }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'lista'; numerada: boolean; items: string[] }
  | { tipo: 'aviso'; titulo: string; texto: string }
  | { tipo: 'tabla'; filas: string[][]; pie: string }
  | { tipo: 'imagen'; material: string; pie: string });
type Textos = Record<string, Bloque[]>;
export const TAMANOS = ['a5', '15x23', 'a4'] as const;
/** Cómo se ve el libro. «color» vacío: el de la plantilla. «imagen»: la de la portada, del material. */
export interface Diseno { plantilla: string; portada: string; color: string; imagen: string | null; tamano: (typeof TAMANOS)[number]; autor: string }
export type Tono = 'cercano' | 'profesional' | 'directo';
/** Cómo escribe la IA este libro. «nota»: lo que pide la persona para todo él. «muestra»: el capítulo de muestra. */
export interface Escritura { tono: Tono; nota: string; muestra: string; aprobada: boolean; terminado: boolean }
const ESCRITURA: Escritura = { tono: 'cercano', nota: '', muestra: '', aprobada: false, terminado: false };
/** Lo que va en los mismos datos que la ficha, para que una versión guarde el libro entero, pero no sale con ella. */
interface Libreria { textos?: Textos; diseno?: Diseno; escritura?: Escritura; aspecto?: Aspecto }
const DISENO: Diseno = { plantilla: 'moderna', portada: 'lisa', color: '', imagen: null, tamano: 'a5', autor: '' };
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
const montar = ({ datos, ...f }: Fila): Producto => { const { textos: _, diseno: __, escritura: ___, aspecto: ____, ...ficha } = JSON.parse(datos) as Omit<Ficha, 'canal' | 'web' | 'indice'> & Libreria; return { ...f, canal: null, web: false, indice: null, ...ficha }; };
const libreriaDe = (datos: string): Libreria => { const { textos, diseno, escritura, aspecto } = JSON.parse(datos) as Libreria; return { textos, diseno, escritura, aspecto }; };
const textosDe = (datos: string) => libreriaDe(datos).textos ?? {};
const unir = (ficha: Ficha, l: Libreria) => JSON.stringify({ ...ficha, ...l });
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
    fuentes: lista(o.fuentes, 30).map((f) => { const { titulo, url } = objeto(f); return { titulo: String(titulo ?? '').trim().slice(0, 200), url: String(url ?? '').trim() }; }).filter((f) => /^https?:\/\/[^\s"<>]{4,1000}$/.test(f.url) && URL.canParse(f.url)),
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
const alDia = (f: Fila, revision: unknown) => { if (revision !== f.revision) throw new Error('Este producto se ha cambiado en otra ventana. Recarga la página para ver lo último.'); };
export const guardar = db.transaction((id: string, x: unknown) => {
  const ficha = limpiar(x), f = fila(id), textos = textosDe(f.datos);
  alDia(f, (x as { revision?: unknown }).revision);
  // Si se quita un capítulo que ya tenía texto, antes se guarda una versión: su texto no se pierde.
  const quitado = producto(id).indice?.capitulos.find((c) => textos[c.id]?.length && !ficha.indice?.capitulos.some((y) => y.id === c.id));
  if (quitado) anotarSiFalta(id, f.datos, `Antes de quitar «${quitado.titulo.slice(0, 80)}»`);
  escribir(id, unir(ficha, libreriaDe(f.datos)));
  return producto(id);
});

// ---- El texto del libro
const MAX_BLOQUES = 400, MAX_LETRAS = 20_000, MAX_CAPITULO = 600_000;
function limpiarBloques(x: unknown): Bloque[] {
  if (!Array.isArray(x)) throw new Error('Faltan los bloques del capítulo');
  if (x.length > MAX_BLOQUES) throw new Error(`Un capítulo admite hasta ${MAX_BLOQUES} bloques`);
  if (JSON.stringify(x).length > MAX_CAPITULO) throw new Error('El capítulo es demasiado largo: pártelo en dos');
  const vistos = new Set<string>();
  const texto = (v: unknown, max = MAX_LETRAS) => {
    if (v !== undefined && typeof v !== 'string') throw new Error('Bloque no válido');
    if ((v ?? '').length > max) throw new Error(`Un bloque pasa de ${max.toLocaleString('es')} letras: pártelo en varios`);
    return v ?? '';
  };
  return x.map((b): Bloque => {
    const o = objeto(b), id = typeof o.id === 'string' && /^b_[\w-]{1,20}$/.test(o.id) && !vistos.has(o.id) ? o.id : `b_${crypto.randomUUID().slice(0, 8)}`;
    vistos.add(id);
    switch (o.tipo) {
      case 'apartado': return { id, tipo: 'apartado', texto: texto(o.texto, 300) };
      case 'texto': return { id, tipo: 'texto', texto: texto(o.texto) };
      case 'aviso': return { id, tipo: 'aviso', titulo: texto(o.titulo, 300), texto: texto(o.texto) };
      case 'lista': return { id, tipo: 'lista', numerada: o.numerada === true, items: lista(o.items, 200).map((i) => texto(i)) };
      case 'tabla': {
        const filas = lista(o.filas, 200).map((f) => lista(f, 10).map((c) => texto(c, 2000))), ancho = Math.max(1, ...filas.map((f) => f.length));
        return { id, tipo: 'tabla', filas: (filas.length ? filas : [[]]).map((f) => [...f, ...Array<string>(ancho - f.length).fill('')]), pie: texto(o.pie, 500) };
      }
      case 'imagen': return { id, tipo: 'imagen', material: typeof o.material === 'string' && /^m_[\w-]{1,20}$/.test(o.material) ? o.material : '', pie: texto(o.pie, 500) };
      default: throw new Error('Bloque no válido');
    }
  });
}
/** El libro entero, capítulo a capítulo. */
export function libro(id: string) {
  const f = fila(id), p = montar(f), textos = textosDe(f.datos);
  return { id, nombre: p.titulo, revision: p.revision, titulo: p.indice?.titulo ?? '', subtitulo: p.indice?.subtitulo ?? '', publico: p.publico, diseno: { ...DISENO, ...libreriaDe(f.datos).diseno }, escritura: { ...ESCRITURA, ...libreriaDe(f.datos).escritura }, aspecto: libreriaDe(f.datos).aspecto ?? 'esquema' as Aspecto, aprobado: !!p.indice?.aprobado, capitulos: (p.indice?.capitulos ?? []).map((c) => ({ ...c, bloques: textos[c.id] ?? [] })) };
}
export type Libro = ReturnType<typeof libro>;
/** Guarda un capítulo: su título y sus bloques. Devuelve la revisión nueva. */
export const guardarCapitulo = db.transaction((id: string, cual: string, x: unknown) => {
  const o = objeto(x), f = fila(id), p = montar(f), bloques = limpiarBloques(o.bloques);
  alDia(f, o.revision);
  if (!p.indice?.capitulos.some((c) => c.id === cual)) throw new Error('Ese capítulo ya no está en el índice');
  const indice = { ...p.indice, capitulos: p.indice.capitulos.map((c) => (c.id === cual ? { ...c, titulo: o.titulo as string } : c)) };
  escribir(id, unir(limpiar({ ...p, indice }), { ...libreriaDe(f.datos), textos: { ...textosDe(f.datos), [cual]: bloques } }));
  return { revision: f.revision + 1 };
});
/** Pone lo que ha escrito la IA. Si el capítulo ya tenía algo, antes se guarda una versión con esa nota. «fuentes»: las webs que cita. */
export const ponerCapitulo = db.transaction((id: string, cual: string, x: Bloque[], fuentes: Indice['fuentes'], nota: string) => {
  const f = fila(id), p = montar(f), textos = textosDe(f.datos);
  if (!p.indice?.capitulos.some((c) => c.id === cual)) throw new Error('Ese capítulo ya no está en el índice');
  if (textos[cual]?.length) anotarSiFalta(id, f.datos, nota);
  const todas = [...p.indice.fuentes, ...fuentes].filter((a, n, xs) => xs.findIndex((b) => b.url === a.url) === n);
  escribir(id, unir(limpiar({ ...p, indice: { ...p.indice, fuentes: todas } }), { ...libreriaDe(f.datos), textos: { ...textos, [cual]: limpiarBloques(x) } }));
});
/** Cambia los bloques de un capítulo sin tocar lo demás. */
export const ponerTextos = db.transaction((id: string, cual: string, bloques: Bloque[]) => { const f = fila(id), l = libreriaDe(f.datos); escribir(id, unir(limpiar(montar(f)), { ...l, textos: { ...l.textos, [cual]: limpiarBloques(bloques) } })); });
export const ponerEscritura = db.transaction((id: string, x: Partial<Escritura>) => { const f = fila(id), l = libreriaDe(f.datos); escribir(id, unir(limpiar(montar(f)), { ...l, escritura: { ...ESCRITURA, ...l.escritura, ...x } })); });
export const ponerAspecto = db.transaction((id: string, aspecto: Aspecto) => { const f = fila(id); escribir(id, unir(limpiar(montar(f)), { ...libreriaDe(f.datos), aspecto })); });
/** Pone una imagen detrás de un bloque, o cambia la que ya hay en «bloque». Devuelve el id de su bloque. */
export const insertarImagen = db.transaction((id: string, cual: string, tras: string, material: string, pie: string, bloque = ''): string => {
  const f = fila(id), p = montar(f), l = libreriaDe(f.datos), textos = textosDe(f.datos), bs = textos[cual] ?? [];
  if (!p.indice?.capitulos.some((c) => c.id === cual)) throw new Error('Ese capítulo ya no está en el índice');
  const ya = bs.find((b) => b.id === bloque), id2 = ya?.id ?? `b_${crypto.randomUUID().slice(0, 8)}`;
  // Si el texto de delante ya no está, va al final: la persona la mueve en el editor.
  const n = !tras ? 0 : bs.findIndex((b) => b.id === tras) + 1 || bs.length;
  const nuevos = ya ? bs.map((b) => (b === ya && b.tipo === 'imagen' ? { ...b, material } : b)) : [...bs.slice(0, n), { id: id2, tipo: 'imagen', material, pie }, ...bs.slice(n)];
  escribir(id, unir(limpiar(p), { ...l, textos: { ...textos, [cual]: limpiarBloques(nuevos) } }));
  return id2;
});
export const guardarVersionSiFalta = (id: string, nota: string) => anotarSiFalta(id, fila(id).datos, nota);
export const anadirCapitulo = db.transaction((id: string) => {
  const f = fila(id), p = montar(f);
  if (!p.indice) throw new Error('El libro todavía no tiene índice');
  escribir(id, unir(limpiar({ ...p, indice: { ...p.indice, capitulos: [...p.indice.capitulos, { id: nuevoCapitulo(), titulo: 'Capítulo nuevo', resumen: '' }] } }), libreriaDe(f.datos)));
});
/** Guarda el diseño, y con él el título y el subtítulo que se leen en la portada. */
export const guardarDiseno = db.transaction((id: string, x: unknown) => {
  const o = objeto(x), texto = lector(x), f = fila(id), p = montar(f);
  if (!p.indice) throw new Error('El libro todavía no tiene índice');
  const titulo = texto('titulo', 'Título', 200);
  if (!titulo) throw new Error('Ponle un título al libro');
  if (!catalogo().plantillas.some((t) => t.id === o.plantilla)) throw new Error('Esa plantilla no existe');
  if (!catalogo().portadas.some((t) => t.id === o.portada)) throw new Error('Esa portada no existe');
  const tamano = TAMANOS.find((t) => t === o.tamano), color = texto('color', 'Color', 7).toLowerCase();
  if (!tamano) throw new Error('Tamaño no válido');
  if (color && !/^#[0-9a-f]{6}$/.test(color)) throw new Error('Color no válido');
  const diseno: Diseno = { plantilla: o.plantilla as string, portada: o.portada as string, color, imagen: typeof o.imagen === 'string' && /^m_[\w-]{1,20}$/.test(o.imagen) ? o.imagen : null, tamano, autor: texto('autor', 'Autor', 80) };
  escribir(id, unir(limpiar({ ...p, indice: { ...p.indice, titulo, subtitulo: texto('subtitulo', 'Subtítulo', 300) } }), { ...libreriaDe(f.datos), diseno }));
});
/** El nombre de otro libro que usa esa plantilla, si hay alguno. */
export const usaPlantilla = (plantilla: string, menos: string | null) => { const f = (db.prepare('SELECT * FROM productos').all() as Fila[]).find((x) => x.id !== menos && libreriaDe(x.datos).diseno?.plantilla === plantilla); return f ? montar(f).titulo : null; };
/** Dónde se usa esa imagen, si se usa. */
export const usaImagen = (id: string, material: string) => {
  const l = libro(id), c = l.capitulos.find((x) => x.bloques.some((b) => b.tipo === 'imagen' && b.material === material));
  return c ? `el capítulo «${c.titulo}»` : l.diseno.imagen === material ? 'la portada' : null;
};
const escribir = (id: string, datos: string) => db.prepare('UPDATE productos SET datos = ?, revision = revision + 1, actualizado = ? WHERE id = ?').run(datos, ahora(), id);

/** «copiarMaterial» copia los archivos y dice, de cada imagen del original, cuál es la de la copia. */
export const duplicar = db.transaction((id: string, copiarMaterial: (nuevo: string) => Map<string, string>) => {
  const f = fila(id), p = montar(f), n = insertar(limpiar({ ...p, titulo: `${p.titulo.slice(0, 112)} (copia)` })), ids = copiarMaterial(n.id);
  const textos = Object.fromEntries(Object.entries(textosDe(f.datos)).map(([c, bs]) => [c, bs.map((b) => (b.tipo === 'imagen' ? { ...b, material: ids.get(b.material) ?? '' } : b))]));
  const { diseno, escritura, aspecto } = libreriaDe(f.datos);
  db.prepare('UPDATE productos SET datos = ? WHERE id = ?').run(unir(limpiar(n), { textos, escritura, aspecto, diseno: diseno && { ...diseno, imagen: diseno.imagen ? ids.get(diseno.imagen) ?? null : null } }), n.id);
  return producto(n.id);
});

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
const anotarSiFalta = (id: string, datos: string, nota: string) => { if (!db.prepare('SELECT 1 FROM productos_versiones WHERE producto_id = ? AND datos = ?').get(id, datos)) anotar(id, datos, nota); };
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
  anotarSiFalta(id, datos, `Antes de volver a la versión ${numero}`);
  escribir(id, v.datos);
});

/** Cambia el índice y deja la ficha como esté ahora. El índice que hubiera se guarda antes como versión, si no lo estaba ya. */
export const ponerIndice = db.transaction((id: string, indice: Indice, nota: string) => {
  const { datos } = fila(id), ficha = JSON.parse(datos) as Ficha;
  if (ficha.indice) anotarSiFalta(id, datos, nota);
  escribir(id, unir(limpiar({ ...ficha, indice }), libreriaDe(datos)));
});
