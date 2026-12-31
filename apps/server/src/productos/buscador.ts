// «Buscar más plantillas»: el catálogo público de Typst, solo con lo que sirve para un libro y se puede vender.
import fs from 'node:fs';
import path from 'node:path';
import { PROPIAS_DIR, propias } from './catalogo.js';

export interface Encontrada { paquete: string; version: string; nombre: string; texto: string; autores: string; licencia: string; tipo: 'libro' | 'guia'; entrada: string; mini: string }
const BASE = process.env.PLATAFORMA_TYPST_UNIVERSE ?? 'https://packages.typst.org/preview', DIA = 24 * 3600_000, guardado = path.join(PROPIAS_DIR, 'catalogo.json');
/** Licencias que dejan vender el libro sin pedir nada más que nombrar al autor de la plantilla. */
const LICENCIAS = new Set(['MIT', 'MIT-0', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'ISC', 'Unlicense', 'CC0-1.0', 'Zlib', 'BlueOak-1.0.0']);
/** Las que ya trae Umbra adaptadas, y las que no sirven aunque su ficha no lo diga. */
const YA = new Set(['bookly', 'orange-book', 'ilkman', 'craken-book', 'min-book', 'obelisk', 'biz-report', 'noteworks', 'twilight-book', 'guido', 'ilm',
  // Vistas una a una: en japonés o chino, con la imagen de un juego, o solo para escribir manuales de Typst.
  'js', 'inelegant-note', 'endfield-doc', 'mantys']);
/** No sirven para un libro en español: otros alfabetos, juegos, teatro, y las que llevan el escudo de alguien. */
const RARO = /\b(chinese|arabic|persian|japan\w*|russian|cjk|dnd|5e|dungeon\w*|ttrpg|campaign|screenplays?|stageplays?|flying circus|poetry|springer|geology|cnam|cards?)\b|[^\u0000-\u024f\u2000-\u22ff]/i;
const NO = /\b(exam\w*|quiz\w*|question|tests?|letters?|letterhead|fax|invoices?|vollmacht|minutes|cv|resume|labels?|calendar|checklists?|flash|vocabulary|thes[ei]s|universi\w*|faculty|facultad|school|students?|college|undergraduate|phd|bachelor|internships?|homeworks?|assignments?|exercises?|problem sets?|olympiad|labs?|physics|unofficial|oficial|institut\w*|polite\w*|polytech\w*|insa|centrale|lithuan\w*|finnish|norwegian|gost|characters?|drawings?|motorsport|racing|un-r|grant|proposal|rebuttal|national|french|german\w*|usaf|hours|log|cheat\w*|cornell|chords?|songs?|sites|web|lcars|bordering|unicode|apprenticeship|bylaws|attorney|elsearticle|matura|vvsu|szu|fcfm|ifsc|ubc|ufg|junia|hit|utbm|hut|hfut|ensa|ensam|miage|ulfg|zju|sysu|ecole|legislative|tactilelibrary|enterprise|worldbuilding|two-column|strath\w*|ja|abitur|revision sheets|quote|slides|sheets?|office for|page borders?|headings and helpers|linguistics)\b/i;

const partes = (v: string) => v.split('.').map(Number), mayor = (a: string, b: string) => { const x = partes(a), y = partes(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const titulo = (n: string) => n.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');
/** Se queda con la última versión de cada plantilla que cumple. «typst»: la versión que usa Umbra. */
export function filtrar(indice: any[], typst: string): Encontrada[] {
  const ultimas = new Map<string, any>();
  for (const p of indice) if (/^[a-z][a-z0-9-]{0,60}$/.test(p?.name) && /^\d+\.\d+\.\d+$/.test(p.version) && (!ultimas.has(p.name) || mayor(p.version, ultimas.get(p.name).version))) ultimas.set(p.name, p);
  const r: Encontrada[] = [];
  for (const p of ultimas.values()) {
    const cs = new Set<string>(p.categories ?? []), libro = cs.has('book'), texto = String(p.description ?? ''), que = `${p.name.replaceAll('-', ' ')} ${texto}`;
    if (!p.template || YA.has(p.name) || !String(p.license ?? '').split(/\s+(?:AND|OR)\s+|[()]/).filter(Boolean).every((l) => LICENCIAS.has(l)) || !p.license) continue;
    if (p.compiler && mayor(p.compiler, typst)) continue;
    if (RARO.test(que) || (!libro && (NO.test(que) || !['report', 'layout', 'office'].some((c) => cs.has(c)) || ['thesis', 'cv', 'presentation', 'poster', 'paper', 'flyer'].some((c) => cs.has(c))))) continue;
    r.push({ paquete: p.name, version: p.version, nombre: titulo(p.name), texto: texto.slice(0, 200), autores: (p.authors ?? []).map((a: string) => a.replace(/\s*<[^>]*>/g, '')).filter(Boolean).join(', ').slice(0, 200), licencia: p.license, tipo: libro ? 'libro' : 'guia', entrada: String(p.template.entrypoint ?? 'main.typ'), mini: `${BASE}/thumbnails/${p.name}-${p.version}-small.webp` });
  }
  return r.sort((a, b) => (a.tipo === b.tipo ? a.nombre.localeCompare(b.nombre) : a.tipo === 'libro' ? -1 : 1));
}
/** El catálogo, guardado un día. Sin conexión vale el último. */
export async function buscar(typst: string): Promise<(Encontrada & { puesta: boolean })[]> {
  let lista: Encontrada[] | null = null;
  const leer = () => { try { return JSON.parse(fs.readFileSync(guardado, 'utf8')) as Encontrada[]; } catch { return null; } };
  if (fs.existsSync(guardado) && Date.now() - fs.statSync(guardado).mtimeMs < DIA) lista = leer();
  if (!lista) {
    const x = await fetch(`${BASE}/index.json`, { signal: AbortSignal.timeout(30_000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (Array.isArray(x)) { lista = filtrar(x, typst); fs.mkdirSync(PROPIAS_DIR, { recursive: true }); fs.writeFileSync(guardado, JSON.stringify(lista)); } else lista = leer();
  }
  if (!lista) throw new Error('El catálogo de Typst no contesta. Mira tu conexión y vuelve a intentarlo');
  const puestas = new Set(propias().map((p) => p.de?.paquete));
  return lista.map((p) => ({ ...p, puesta: puestas.has(p.paquete) }));
}
