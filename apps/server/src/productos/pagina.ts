// La página real que se ve al lado del texto: el libro maquetado con Typst, tal como saldrá en el PDF.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { libro, type Bloque } from './almacen.js';
import { carpetaDe, materiales, rutaOriginal } from './material.js';
import { PLANTILLAS_DIR, ponerPlantillas, typst } from './typst.js';

/** Un trozo de texto: n, negrita; c, cursiva; e, enlace. */
export interface Trozo { t: string; n?: true; c?: true; e?: string }
/** Parte un texto con **negrita**, *cursiva* y [enlace](https://…). Lo que no se cierra bien se queda como está escrito. */
export function trozos(texto: string, mas: Omit<Trozo, 't'> = {}): Trozo[] {
  const r: Trozo[] = [], poner = (t: string) => { if (t) r.push({ t, ...mas }); };
  let i = 0;
  for (const m of texto.matchAll(/\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)|\*(?=[^\s*])([^*]*[^\s*])\*|\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s()]+)\)/g)) {
    poner(texto.slice(i, m.index));
    r.push(...(m[1] !== undefined ? trozos(m[1], { ...mas, n: true }) : m[2] !== undefined ? trozos(m[2], { ...mas, c: true }) : trozos(m[3], { ...mas, e: m[4] })));
    i = m.index + m[0].length;
  }
  poner(texto.slice(i));
  return r;
}

/** El bloque como lo lee la plantilla. Null si está vacío: no deja huecos en la página. */
function paraPlantilla(b: Bloque, imagenes: Map<string, string>): object | null {
  const lleno = (t: string) => !!t.trim();
  switch (b.tipo) {
    case 'apartado': return lleno(b.texto) ? { ...b, texto: trozos(b.texto.trim()) } : null;
    // Una línea en blanco separa párrafos dentro del mismo bloque.
    case 'texto': return lleno(b.texto) ? b.texto.trim().split(/\n\s*\n/).map((t, n) => ({ id: n ? `${b.id}-${n}` : b.id, tipo: b.tipo, texto: trozos(t) })) : null;
    case 'lista': { const items = b.items.filter(lleno); return items.length ? { ...b, items: items.map((x) => trozos(x.trim())) } : null; }
    case 'aviso': return lleno(b.titulo + b.texto) ? { ...b, titulo: trozos(b.titulo.trim()), texto: trozos(b.texto.trim()) } : null;
    case 'tabla': return b.filas.flat().some(lleno) ? { ...b, filas: b.filas.map((f) => f.map((x) => trozos(x.trim()))), pie: trozos(b.pie.trim()) } : null;
    case 'imagen': { const archivo = imagenes.get(b.material); return archivo ? { id: b.id, tipo: b.tipo, archivo, pie: trozos(b.pie.trim()) } : null; }
  }
}

export interface Vista { huella: string; paginas: number; /** En qué página empieza cada capítulo y cada bloque. */ marcas: Record<string, number> }
const PLANTILLA = 'moderna', hechas = new Map<string, Promise<unknown>>();
const VERSION_PLANTILLA = () => fs.readdirSync(PLANTILLAS_DIR).filter((f) => f.endsWith('.typ')).map((f) => fs.readFileSync(path.join(PLANTILLAS_DIR, f), 'utf8')).join('');
/** Hace una cosa una sola vez, aunque se pida a la vez desde dos sitios. */
function unaVez<T>(clave: string, hacer: () => Promise<T>): Promise<T> {
  const ya = hechas.get(clave) as Promise<T> | undefined;
  if (ya) return ya;
  const p = hacer().finally(() => hechas.delete(clave));
  hechas.set(clave, p);
  return p;
}
const dirDe = (id: string) => path.join(carpetaDe(id), 'vista');
const entradas = (id: string, huella: string) => ['--input', `libro=/vista/${huella}.json`, path.join(dirDe(id), `${PLANTILLA}.typ`)];

/** Maqueta el libro como está guardado y dice en qué página cae cada cosa. */
export async function vista(id: string): Promise<Vista> {
  const l = libro(id), dir = dirDe(id);
  const imagenes = new Map(materiales(id).filter((m) => m.tipo === 'imagen').map((m) => [m.id, `/${path.basename(rutaOriginal(id, m))}`]));
  const datos = JSON.stringify({ titulo: l.titulo || l.nombre, subtitulo: l.subtitulo, capitulos: l.capitulos.map((c) => ({ id: c.id, titulo: c.titulo, bloques: c.bloques.map((b) => paraPlantilla(b, imagenes)).filter((b) => b !== null).flat() })) });
  const huella = crypto.createHash('sha1').update(datos).update(VERSION_PLANTILLA()).digest('hex').slice(0, 16), marcas = path.join(dir, `${huella}-marcas.json`);
  return unaVez(`${id}/${huella}`, async () => {
    if (!fs.existsSync(marcas)) {
      fs.mkdirSync(dir, { recursive: true });
      limpiar(dir);
      ponerPlantillas(dir);
      fs.writeFileSync(path.join(dir, `${huella}.json`), datos);
      const [, libroJson, plantilla] = entradas(id, huella);
      const xs = JSON.parse(await typst(['eval', '--in', plantilla, '--input', libroJson, '{import "/vista/comun.typ": marcas; marcas()}'], carpetaDe(id))) as { id: string; pag: number }[];
      const m = Object.fromEntries(xs.map((x) => [x.id, x.pag]));
      fs.writeFileSync(marcas, JSON.stringify({ huella, paginas: m.fin ?? 1, marcas: m } satisfies Vista));
    }
    return JSON.parse(fs.readFileSync(marcas, 'utf8')) as Vista;
  });
}
/** Una página como imagen. Devuelve su ruta. */
export async function pagina(id: string, huella: string, n: number): Promise<string> {
  libro(id);
  const dir = dirDe(id);
  if (!/^[0-9a-f]{16}$/.test(huella) || !Number.isInteger(n) || n < 1 || n > 9999 || !fs.existsSync(path.join(dir, `${huella}.json`))) throw new Error('Esa página ya no está: recarga el editor');
  const destino = path.join(dir, `${huella}-${n}.png`);
  return unaVez(destino, async () => {
    if (!fs.existsSync(destino)) {
      const haciendo = path.join(dir, `${huella}-${n}.haciendo.png`);
      await typst(['compile', '--pages', String(n), '--ppi', '150', ...entradas(id, huella), haciendo], carpetaDe(id));
      if (!fs.existsSync(haciendo)) throw new Error('El libro no tiene esa página');
      fs.renameSync(haciendo, destino);
    }
    return destino;
  });
}
/** Deja solo las últimas maquetaciones: cada cambio hace una. */
function limpiar(dir: string) {
  const viejas = fs.readdirSync(dir).filter((f) => /^[0-9a-f]{16}\.json$/.test(f)).map((f) => ({ h: f.slice(0, 16), t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t).slice(4).map((x) => x.h);
  for (const f of fs.readdirSync(dir)) if (viejas.includes(f.slice(0, 16))) fs.rmSync(path.join(dir, f), { force: true });
}
