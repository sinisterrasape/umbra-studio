// Traducciones al día con el editor: qué frases cambió la persona, cuáles hay que volver a traducir y de qué texto salió cada una.
// «traducciones/editadas.json» lo lee motor.py doblar; «traducciones/origen.json» guarda el texto que se tradujo la última vez.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { OpcionesEntrega } from './opciones.js';

const FORMATOS = ['horizontal', 'vertical'] as const;
type Formato = (typeof FORMATOS)[number];
interface Sub { i?: number; inicio: number; fin: number; texto: string }
interface Tiempos { lineas: { texto: string; inicio: number; fin: number }[]; subtitulos: Sub[] }
/** Una línea del guion cuyos subtítulos cambió la persona: null si los quitó; «texto» solo si lo cambió; «inicio» y «fin» solo si los movió. */
export type Editada = { texto?: string; inicio?: number; fin?: number } | null;
type Editadas = Partial<Record<Formato, Record<string, Editada>>>;
type Origen = Record<string, Partial<Record<Formato, { lineas: string[]; subtitulos: Record<string, string> }>>>;

const leer = <T,>(f: string, si: T): T => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return si; } };
const escribir = (f: string, x: unknown) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(x, null, 1)); };
const huella = (t: Tiempos) => createHash('sha1').update(t.lineas.map((l) => `${l.inicio.toFixed(3)}-${l.fin.toFixed(3)}-${l.texto}`).join('|')).digest('hex').slice(0, 16);

/** Compara los subtítulos del editor con los de la voz, línea a línea del guion. */
export function editadas(trabajo: string, f: Formato): Record<string, Editada> {
  const t = leer<Tiempos | null>(path.join(trabajo, `voz/tiempos_${f}.json`), null), m = leer<any>(path.join(trabajo, 'edicion/montaje.json'), {})[f];
  if (!t || !m?.subtitulos || m.huella !== huella(t)) return {};
  const linea = (s: number) => Math.max(0, t.lineas.findLastIndex((l) => l.inicio <= s + 0.01)), de = t.subtitulos.map((s) => linea(s.inicio));
  const junta = (v: Sub[], cual: (s: Sub, n: number) => number) => { const r = new Map<number, Sub[]>(); v.forEach((s, n) => { const k = cual(s, n); r.set(k, [...(r.get(k) ?? []), s]); }); return r; };
  const antes = junta(t.subtitulos, (_, n) => de[n]), ahora = junta(m.subtitulos, (s) => (s.i !== undefined ? de[s.i] ?? linea(s.inicio) : linea(s.inicio))), r: Record<string, Editada> = {};
  const texto = (v: Sub[]) => v.map((s) => s.texto.trim()).join(' ');
  for (const [k, a] of antes) {
    const h = ahora.get(k)?.sort((x, y) => x.inicio - y.inicio);
    if (!h) { r[k] = null; continue; }
    const x: Editada = {}, ini = h[0].inicio, fin = Math.max(...h.map((s) => s.fin));
    if (texto(h) !== texto(a)) x.texto = texto(h);
    if (Math.abs(ini - a[0].inicio) > 0.02) x.inicio = ini;
    if (Math.abs(fin - a.at(-1)!.fin) > 0.02) x.fin = fin;
    if (Object.keys(x).length) r[k] = x;
  }
  return r;
}

const idiomas = (o: OpcionesEntrega) => Object.entries(o.extras).map(([c, x]) => ({ c, formatos: FORMATOS.filter((f) => o[f] && (x[f] || x.subtitulos)) })).filter((x) => x.formatos.length);
const textos = (trabajo: string, f: Formato): string[] => (leer<any>(path.join(trabajo, 'guion.json'), {})[f]?.lineas ?? []).map((l: any) => String(l.texto));
const soloTexto = (e: Record<string, Editada>) => Object.fromEntries(Object.entries(e).flatMap(([k, x]) => (x?.texto ? [[k, x.texto]] : [])));

/** Antes de la entrega: deja escrito lo editado y dice qué falta por traducir (vacío si está todo al día). */
export function porTraducir(trabajo: string, o: OpcionesEntrega): string {
  const suyos = idiomas(o); if (!suyos.length) return '';
  const e: Editadas = Object.fromEntries(FORMATOS.filter((f) => o[f]).map((f) => [f, editadas(trabajo, f)]));
  escribir(path.join(trabajo, 'traducciones/editadas.json'), e);
  const origen = leer<Origen>(path.join(trabajo, 'traducciones/origen.json'), {}), r: string[] = [];
  for (const { c, formatos } of suyos) {
    const tr = leer<any>(path.join(trabajo, `traducciones/${c}.json`), null);
    for (const f of formatos) {
      const g = textos(trabajo, f), hecho = origen[c]?.[f];
      // Sin origen, o es la primera vez (lo piden las instrucciones de la fase) o la traducción es de este mismo guion.
      if (tr && hecho) g.forEach((x, k) => { if (hecho.lineas[k] !== x || !tr[f]?.[k]) r.push(`- ${c}.json → "${f}"[${k}] (lo que dice la voz): «${x}»`); });
      if (tr && hecho && tr[f]?.length !== g.length) r.push(`- ${c}.json → "${f}" debe tener ${g.length} frases, una por línea del guion.`);
      for (const [k, x] of Object.entries(soloTexto(e[f] ?? {}))) if (!tr?.subtitulos?.[f]?.[k] || hecho?.subtitulos[k] !== x) r.push(`- ${c}.json → "subtitulos"."${f}"."${k}" (lo que se lee): «${x}»`);
    }
  }
  return r.length ? `La persona cambió textos en el editor. En \`traducciones/<idioma>.json\` traduce estas entradas, y solo estas (las demás se quedan como estén):
${r.join('\n')}

- "horizontal" y "vertical" son listas con una frase por línea del guion: es lo que dirá la voz doblada, así que debe durar parecido.
- "subtitulos" es un objeto aparte: \`"subtitulos": { "horizontal": { "2": "…" } }\`. La clave es el número de línea (empieza en 0) y el valor, lo que se leerá. No cambies por ello la frase de la voz.
- No toques escenas, guion ni montaje.` : '';
}
/** Apunta de qué textos salieron las traducciones que hay. */
export function sellarTraducciones(trabajo: string, o: OpcionesEntrega, soloSiFalta = false) {
  const a = path.join(trabajo, 'traducciones/origen.json'), r = leer<Origen>(a, {});
  for (const { c, formatos } of idiomas(o)) {
    if (!fs.existsSync(path.join(trabajo, `traducciones/${c}.json`))) continue;
    for (const f of formatos) if (!soloSiFalta || !r[c]?.[f]) r[c] = { ...r[c], [f]: { lineas: textos(trabajo, f), subtitulos: soloSiFalta ? {} : soloTexto(editadas(trabajo, f)) } };
  }
  if (Object.keys(r).length) escribir(a, r);
}
/** Lo que la IA dejó sin traducir después de pedírselo. */
export function sinTraducir(trabajo: string, o: OpcionesEntrega): string[] {
  const r: string[] = [];
  for (const { c, formatos } of idiomas(o)) {
    const tr = leer<any>(path.join(trabajo, `traducciones/${c}.json`), null);
    for (const f of formatos) for (const k of Object.keys(soloTexto(editadas(trabajo, f)))) if (typeof tr?.subtitulos?.[f]?.[k] !== 'string' || !tr.subtitulos[f][k].trim()) r.push(`${c}, ${f}, línea ${k}`);
  }
  return r;
}
