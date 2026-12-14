import fs from 'node:fs';
import path from 'node:path';
import { ESTILOS_DIR } from '../config.js';
import type { EntregaEstilo } from '../proyectos/opciones.js';

/**
 * Comando local o entregable que depende de lo que eligió el usuario: «si» = "horizontal", "vertical",
 * "doblaje" o "extras" ("!" delante la niega; una lista exige todas). Sin «si», siempre.
 */
export type Condicional = string | { comando?: string; ruta?: string; si?: string | string[] };
export const textoDe = (c: Condicional) => (typeof c === 'string' ? c : c.comando ?? c.ruta ?? '');
export const condicionDe = (c: Condicional) => (typeof c === 'string' ? undefined : c.si);
const CONDICIONES = /^!?(horizontal|vertical|doblaje|extras)$/;

export interface FaseEstilo {
  titulo?: string;
  modelo: string;
  esfuerzo: string;
  /** Instrucciones de la fase para Claude (ruta relativa a la carpeta del estilo). */
  instrucciones: string;
  /** Si es false, la fase no se detiene para aprobar (por defecto true). */
  pausa?: boolean;
  /** Documento (relativo a la carpeta de trabajo) que se muestra para aprobar. */
  documento?: string;
  /** Comandos que lanza la plataforma después de Claude, en orden, en la cola de trabajos. */
  local?: Condicional[];
  recurso?: 'gpu' | 'cpu';
  verificar?: string;
  /** Archivos que deben existir al terminar (relativos a la carpeta de trabajo). */
  entregables?: Condicional[];
}

export interface Estilo {
  id: string;
  nombre: string;
  descripcion: string;
  miniatura?: string;
  skill: string;
  plantilla?: string;
  /**
   * Comando que crea la carpeta de trabajo, tal como lo hace la skill (p. ej. su nuevo_video.py).
   * Lista [programa, ...argumentos] con {skill}, {trabajo} y {entrada}. Si falta, se copia «plantilla».
   */
  crear?: string[];
  /** Comandos que se ejecutan en la carpeta de trabajo ya creada (p. ej. npm ci). */
  preparar?: string[];
  fases: Record<string, FaseEstilo>;
  herramientas_permitidas?: string[];
  /** Formatos que admite el estilo (por defecto los dos) y fase tras cuya aprobación ya no se cambian las opciones. */
  entrega?: EntregaEstilo & { bloquear_tras?: string };
  /** Rutas absolutas resueltas por el cargador. */
  dir: string;
  errores: string[];
}

const MODELOS = /^(opus|sonnet|haiku|fable|claude-[\w.-]+)$/;
const ESFUERZOS = ['low', 'medium', 'high', 'xhigh', 'max'];

export function validarEstilo(e: Partial<Estilo>, dir: string): string[] {
  const err: string[] = [];
  const existe = (rel?: string) => !!rel && fs.existsSync(path.join(dir, rel));
  if (!e.id || !/^[\w-]+$/.test(e.id)) err.push('«id» falta o no es válido (letras, números, - y _)');
  if (e.id && e.id !== path.basename(dir)) err.push(`«id» (${e.id}) debe coincidir con la carpeta (${path.basename(dir)})`);
  if (!e.nombre) err.push('falta «nombre»');
  if (!e.skill || !existe(e.skill)) err.push(`no existe la carpeta de la skill «${e.skill}»`);
  if (e.plantilla && !existe(e.plantilla)) err.push(`no existe la plantilla «${e.plantilla}»`);
  if (e.crear && (!Array.isArray(e.crear) || !e.crear.some((a) => a.includes('{trabajo}')))) err.push('«crear» debe ser una lista y contener {trabajo}');
  if (!e.fases || !Object.keys(e.fases).length) err.push('«fases» está vacío');
  for (const f of e.entrega?.formatos ?? []) if (!['horizontal', 'vertical'].includes(f)) err.push(`entrega.formatos: «${f}» no válido (horizontal, vertical)`);
  if (e.entrega?.bloquear_tras && !e.fases?.[e.entrega.bloquear_tras]) err.push(`entrega.bloquear_tras: no existe la fase «${e.entrega.bloquear_tras}»`);
  for (const [n, f] of Object.entries(e.fases ?? {})) {
    if (n === 'entrada') err.push('«entrada» es una fase común de la plataforma: no la declares');
    if (!MODELOS.test(f.modelo ?? '')) err.push(`fase ${n}: modelo «${f.modelo}» no válido`);
    if (!ESFUERZOS.includes(f.esfuerzo)) err.push(`fase ${n}: esfuerzo «${f.esfuerzo}» no válido (${ESFUERZOS.join(', ')})`);
    if (!existe(f.instrucciones)) err.push(`fase ${n}: no existe «${f.instrucciones}»`);
    if (f.recurso && !['gpu', 'cpu'].includes(f.recurso)) err.push(`fase ${n}: recurso debe ser gpu o cpu`);
    for (const c of [...(f.local ?? []), ...(f.entregables ?? [])]) {
      if (!textoDe(c)) err.push(`fase ${n}: comando o entregable vacío`);
      const si = condicionDe(c);
      for (const x of si === undefined ? [] : Array.isArray(si) ? si : [si]) if (!CONDICIONES.test(x)) err.push(`fase ${n}: condición «${x}» no válida (horizontal, vertical, doblaje, extras; ! la niega)`);
    }
  }
  return err;
}

export function cargarEstilos(): Estilo[] {
  if (!fs.existsSync(ESTILOS_DIR)) return [];
  return fs.readdirSync(ESTILOS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(ESTILOS_DIR, d.name, 'estilo.json')))
    .map((d) => {
      const dir = path.join(ESTILOS_DIR, d.name);
      try {
        const e = JSON.parse(fs.readFileSync(path.join(dir, 'estilo.json'), 'utf8'));
        return { ...e, dir, errores: validarEstilo(e, dir) } as Estilo;
      } catch (x) {
        return { id: d.name, nombre: d.name, descripcion: '', skill: '', fases: {}, dir, errores: [`estilo.json no es JSON válido: ${x}`] };
      }
    });
}

export function estilo(id: string): Estilo | undefined {
  return cargarEstilos().find((e) => e.id === id);
}

/** Fases del proyecto: la entrada común y después las del estilo, en el orden de la ficha. */
export function fasesDe(e: Estilo): string[] {
  return ['entrada', ...Object.keys(e.fases)];
}
