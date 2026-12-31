// Los cinco pasos que siguen todos los estilos y cómo se completa la ficha de uno con su proceso común.
// Un estilo solo declara lo suyo: { "id", "nombre", "descripcion", "grupo", "proceso": "biblioteca" } y, si cambia algo, eso.
// El proceso está en estilos/_comun/<proceso>/proceso.json y puede heredar de otro. Las rutas de ambos parten de la carpeta del estilo.
import fs from 'node:fs';
import path from 'node:path';
import { ESTILOS_DIR } from '../config.js';
import type { Estilo, FaseEstilo } from './cargador.js';

/** «entrada» es de la plataforma. «debe»: lo que el paso tiene que declarar para que Umbra sepa pararse, enseñar y comprobar. */
export const PASOS: Record<string, { quien: string; que: string; aprueba?: boolean; debe: (keyof FaseEstilo)[] }> = {
  entrada: { quien: 'Bruno', que: 'Reúne el material y crea la carpeta de trabajo', debe: [] },
  analisis: { quien: 'Leo', que: 'Entiende a fondo la referencia, o la idea si no hay vídeo', aprueba: true, debe: ['documento'] },
  guion: { quien: 'Vera', que: 'Escribe el guion y se mide la voz', aprueba: true, debe: ['documento'] },
  prueba: { quien: 'Nico', que: 'Hace las escenas y el vídeo de prueba', aprueba: true, debe: ['entregables'] },
  entrega: { quien: 'Marta', que: 'Textos, vídeo final y comprobación', debe: ['verificar', 'entregables'] },
};

type Obj = Record<string, any>;
const esObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
/** Lo del estilo manda; los objetos se completan por dentro, las listas se cambian enteras y null quita lo heredado. */
function unir(base: Obj, suyo: Obj): Obj {
  const r = { ...base };
  for (const [k, v] of Object.entries(suyo)) {
    if (v === null) delete r[k];
    else r[k] = esObj(v) ? unir(esObj(base[k]) ? base[k] : {}, v) : v;
  }
  return r;
}
/** «opciones» como objeto cambia o añade opciones del proceso por su id: { "duracion": { "max": 300 } }. */
function completar(base: Obj, suyo: Obj): Obj {
  const { opciones, herramientas_extra, hereda: _, ...resto } = suyo, r = unir(base, resto);
  if (Array.isArray(opciones)) r.opciones = opciones;
  else if (esObj(opciones)) {
    const antes = (base.opciones ?? []) as Obj[];
    r.opciones = [...antes.map((o) => unir(o, opciones[o.id] ?? {})), ...Object.keys(opciones).filter((id) => !antes.some((o) => o.id === id)).map((id) => ({ id, ...opciones[id] }))];
  }
  if (herramientas_extra) r.herramientas_permitidas = [...(base.herramientas_permitidas ?? []), ...herramientas_extra];
  return r;
}
function leerProceso(id: string, vistos: string[] = []): Obj {
  if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw new Error(`«proceso» no es válido: ${id}`);
  if (vistos.includes(id)) throw new Error(`el proceso «${id}» se hereda a sí mismo`);
  const f = path.join(ESTILOS_DIR, '_comun', id, 'proceso.json');
  if (!fs.existsSync(f)) throw new Error(`no existe el proceso «${id}» (estilos/_comun/${id}/proceso.json)`);
  const p = JSON.parse(fs.readFileSync(f, 'utf8'));
  return completar(p.hereda ? leerProceso(p.hereda, [...vistos, id]) : {}, p);
}
/** Ficha completa: la del estilo sobre la de su proceso. Sin «proceso», tal cual. */
export function conProceso(ficha: Obj): Obj {
  if (ficha.proceso === undefined) return ficha;
  const r = completar(leerProceso(ficha.proceso), ficha);
  for (const n of Object.keys(r.sin ?? {})) delete r.fases?.[n];
  return r;
}

/** Instrucciones de una fase, con los huecos {{…}} rellenos con los «textos» de su proceso o de su estilo. */
export const instruccionesDe = (e: Pick<Estilo, 'dir' | 'textos'>, f: FaseEstilo) =>
  fs.readFileSync(path.join(e.dir, f.instrucciones!), 'utf8').replaceAll('\r\n', '\n').replace(/\{\{([\w-]+)\}\}/g, (x, k: string) => e.textos?.[k] ?? x);

/** Lo que tiene que cumplir un estilo que sigue el proceso común. */
export function erroresProceso(e: Partial<Estilo>, dir: string): string[] {
  const err: string[] = [], orden = Object.keys(PASOS), suyos = Object.keys(e.fases ?? {});
  if (!fs.existsSync(path.join(dir, 'ESTILO.md'))) err.push('falta «ESTILO.md», que explica a la IA cómo es el estilo');
  for (const n of suyos) if (!PASOS[n]) err.push(`«${n}» no es un paso del proceso (${orden.slice(1).join(', ')})`);
  if (suyos.some((n, i) => i > 0 && orden.indexOf(n) < orden.indexOf(suyos[i - 1]))) err.push(`los pasos van en este orden: ${orden.slice(1).join(', ')}`);
  for (const n of Object.keys(e.sin ?? {})) if (!['analisis', 'guion'].includes(n) || !e.sin![n]) err.push(`«sin»: solo se puede saltar analisis o guion, diciendo por qué`);
  for (const [n, p] of Object.entries(PASOS).slice(1)) {
    if (e.sin?.[n]) continue;
    const f = e.fases?.[n];
    if (!f) { err.push(`falta el paso «${n}»`); continue; }
    for (const k of p.debe) if (!f[k] || (Array.isArray(f[k]) && !(f[k] as unknown[]).length)) err.push(`fase ${n}: falta «${k}»`);
    if (p.aprueba && f.pausa === false) err.push(`fase ${n}: tiene que esperar la aprobación del usuario`);
    if (f.instrucciones && fs.existsSync(path.join(dir, f.instrucciones))) {
      const huecos = [...new Set(instruccionesDe({ dir, textos: e.textos }, f).match(/\{\{[\w-]+\}\}/g) ?? [])];
      if (huecos.length) err.push(`fase ${n}: falta el texto de ${huecos.join(', ')}`);
    }
  }
  return err;
}
