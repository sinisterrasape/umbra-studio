// La página real que se ve al lado del texto: el libro maquetado con Typst, tal como saldrá en el PDF.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { libro, type Bloque, type Diseno, type Libro } from './almacen.js';
import { catalogo, PLANTILLAS_DIR, rutaPropia, type Plantilla } from './catalogo.js';
import { archivoDe, carpetaDe, materiales, type Credito } from './material.js';
import { ponerPlantillas, typst } from './typst.js';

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

/** De quién son las fotos que salen en el libro, en su orden y una vez cada una. */
export function creditosDe(id: string, l: Libro): Trozo[][] {
  const enPortada = catalogo().portadas.find((p) => p.id === l.diseno.portada)?.foto ? l.diseno.imagen : null, ms = new Map(materiales(id).map((m) => [m.id, m.credito]));
  const xs = [enPortada, ...l.capitulos.flatMap((c) => c.bloques.flatMap((b) => (b.tipo === 'imagen' ? [b.material] : [])))].filter((x, n, ys) => x && ys.indexOf(x) === n);
  return xs.flatMap((x) => { const c = ms.get(x!); return c ? [credito(c)] : []; });
}
function credito(c: Credito): Trozo[] {
  const con = (t: string, e: string): Trozo => (e ? { t, e } : { t }), autor = con(c.autor || 'autor sin nombre', c.autorUrl);
  if (c.servicio === 'Pexels') return [{ t: 'Foto de ' }, autor, { t: ' en ' }, con('Pexels', c.pagina)];
  return [con(`«${c.titulo || 'Sin título'}»`, c.pagina), { t: ', de ' }, autor, { t: '. ' }, con(c.licencia, c.licenciaUrl), { t: ', a través de Openverse' }];
}

export interface Vista { huella: string; paginas: number; /** En qué página empieza cada capítulo y cada bloque. */ marcas: Record<string, number> }
const hechas = new Map<string, Promise<unknown>>();
/** Todo lo que puede cambiar la página: las plantillas de Umbra y, si es una añadida, esa. */
const VERSION_PLANTILLA = (p: Plantilla) => fs.readdirSync(PLANTILLAS_DIR).filter((f) => /\.(typ|svg)$/.test(f)).map((f) => fs.readFileSync(path.join(PLANTILLAS_DIR, f), 'utf8')).join('') + (p.de ? fs.readFileSync(rutaPropia(p.id, '.typ'), 'utf8') : '');
/** Hace una cosa una sola vez, aunque se pida a la vez desde dos sitios. */
function unaVez<T>(clave: string, hacer: () => Promise<T>): Promise<T> {
  const ya = hechas.get(clave) as Promise<T> | undefined;
  if (ya) return ya;
  const p = hacer().finally(() => hechas.delete(clave));
  hechas.set(clave, p);
  return p;
}
const dirDe = (id: string) => path.join(carpetaDe(id), 'vista');
/** Un archivo de una maquetación concreta. */
export const rutaDe = (id: string, huella: string, resto: string) => path.join(dirDe(id), `${huella}${resto}`);
const entradas = (id: string, huella: string) => {
  const { diseno } = JSON.parse(fs.readFileSync(rutaDe(id, huella, '.json'), 'utf8')) as { diseno: Diseno };
  return ['--input', `libro=/vista/${huella}.json`, path.join(dirDe(id), `${diseno.plantilla}.typ`)];
};

/** Maqueta el libro como está guardado y dice en qué página cae cada cosa. */
export async function vista(id: string): Promise<Vista> {
  const l = libro(id), dir = dirDe(id), d = l.diseno;
  const imagenes = new Map(materiales(id).filter((m) => m.tipo === 'imagen').map((m) => [m.id, `/${path.basename(archivoDe(id, m))}`]));
  // Si la plantilla ya no existe, sale con la primera.
  const { plantillas, portadas } = catalogo(), plantilla = plantillas.find((p) => p.id === d.plantilla) ?? plantillas[0], portada = portadas.find((p) => p.id === d.portada) ?? portadas[0];
  const diseno = { ...d, plantilla: plantilla.id, portada: portada.id, color: d.color || plantilla.color, imagen: (portada.foto && d.imagen && imagenes.get(d.imagen)) || null };
  const datos = JSON.stringify({ titulo: l.titulo || l.nombre, subtitulo: l.subtitulo, diseno, capitulos: l.capitulos.map((c) => ({ id: c.id, titulo: c.titulo, bloques: c.bloques.map((b) => paraPlantilla(b, imagenes)).filter((b) => b !== null).flat() })), creditos: creditosDe(id, l) });
  const huella = crypto.createHash('sha1').update(datos).update(VERSION_PLANTILLA(plantilla)).digest('hex').slice(0, 16), marcas = rutaDe(id, huella, '-marcas.json');
  return unaVez(`${id}/${huella}`, async () => {
    if (!fs.existsSync(marcas)) {
      fs.mkdirSync(dir, { recursive: true });
      limpiar(dir);
      ponerPlantillas(dir, plantilla.id);
      fs.writeFileSync(rutaDe(id, huella, '.json'), datos);
      const [, libroJson, donde] = entradas(id, huella);
      const xs = JSON.parse(await typst(['eval', '--in', donde, '--input', libroJson, '{import "/vista/comun.typ": marcas; marcas()}'], carpetaDe(id))) as { id: string; pag: number }[];
      const m = Object.fromEntries(xs.map((x) => [x.id, x.pag]));
      fs.writeFileSync(marcas, JSON.stringify({ huella, paginas: m.fin ?? 1, marcas: m } satisfies Vista));
    }
    return JSON.parse(fs.readFileSync(marcas, 'utf8')) as Vista;
  });
}
/** Los bloques con tablas cuyas palabras no caben en su columna, medidas con las letras de la plantilla. */
export async function anchos(id: string, huella: string): Promise<string[]> {
  const [, libroJson, donde] = entradas(id, huella);
  return JSON.parse(await typst(['eval', '--in', donde, '--input', libroJson, '--input', 'revisar=si', 'query(<no-cabe>).map(m => m.value)'], carpetaDe(id))) as string[];
}
/** Hace un archivo de esa maquetación, si no estaba ya: con otro nombre hasta que está entero. */
export const archivo = (id: string, huella: string, resto: string, hacer: (destino: string) => unknown) => {
  const destino = rutaDe(id, huella, resto);
  return unaVez(destino, async () => {
    if (!fs.existsSync(destino)) {
      const { dir, name, ext } = path.parse(destino), haciendo = path.join(dir, `${name}.haciendo${ext}`);
      await hacer(haciendo);
      if (!fs.existsSync(haciendo)) throw new Error('El libro no tiene esa página');
      fs.renameSync(haciendo, destino);
    }
    return destino;
  });
};
/** Saca de Typst el PDF entero, o una página como imagen. */
export const compilar = (id: string, huella: string, destino: string, ...args: string[]) => typst(['compile', ...args, ...entradas(id, huella), destino], carpetaDe(id));
export function hayMaqueta(id: string, huella: string) {
  libro(id);
  if (!/^[0-9a-f]{16}$/.test(huella) || !fs.existsSync(rutaDe(id, huella, '.json'))) throw new Error('Esa página ya no está: recarga el editor');
}
/** Una página como imagen. Devuelve su ruta. */
export async function pagina(id: string, huella: string, n: number): Promise<string> {
  hayMaqueta(id, huella);
  if (!Number.isInteger(n) || n < 1 || n > 9999) throw new Error('El libro no tiene esa página');
  return archivo(id, huella, `-${n}.png`, (d) => compilar(id, huella, d, '--pages', String(n), '--ppi', '150'));
}
/** Deja solo las últimas maquetaciones: cada cambio hace una. */
function limpiar(dir: string) {
  const viejas = fs.readdirSync(dir).filter((f) => /^[0-9a-f]{16}\.json$/.test(f)).map((f) => ({ h: f.slice(0, 16), t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t).slice(4).map((x) => x.h);
  for (const f of fs.readdirSync(dir)) if (viejas.includes(f.slice(0, 16))) fs.rmSync(path.join(dir, f), { force: true });
}
