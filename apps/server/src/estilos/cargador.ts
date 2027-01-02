import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR, ESTILOS_DIR } from '../config.js';
import { conProceso, erroresProceso } from './proceso.js';
import type { CampoOpcion, EntregaEstilo, InfoOpciones } from '../proyectos/opciones.js';

/**
 * Comando local o entregable que depende de lo que eligió el usuario: «si» = "horizontal", "vertical",
 * "doblaje", "extras" u "<opción>=<valor>" (opción propia del estilo, p. ej. "audio=naturaleza"); "!" delante la
 * niega; una lista exige todas. Sin «si», siempre.
 */
export type Condicional = string | { comando?: string; ruta?: string; si?: string | string[] };
export const textoDe = (c: Condicional) => (typeof c === 'string' ? c : c.comando ?? c.ruta ?? '');
export const condicionDe = (c: Condicional) => (typeof c === 'string' ? undefined : c.si);
const CONDICIONES = /^!?((horizontal|vertical|doblaje|extras)|[\w-]+=[\w.-]+)$/;

/** Imágenes que el usuario genera fuera y sube en esta fase (rutas relativas a la carpeta de trabajo). */
export interface ImagenesFase {
  /** JSON con «imagenes»: id, titulo, tipo, formato, uso, prompt y referencias. Debe existir al terminar los comandos de la fase. */
  lista: string;
  /** Comando que revisa y prepara cada imagen subida: {imagen} = id, {archivo} = ruta. Si falla, escribe «ERROR: motivo». */
  al_subir: string;
  /** JSON que deja ese comando para cada {imagen}: original, archivos, avisos y huella (sha1 del prompt, 12 letras). */
  resultado: string;
}

export interface FaseEstilo {
  titulo?: string;
  /** Sin «modelo» la fase es solo local: no llama a Claude y ejecuta únicamente sus comandos «local». */
  modelo?: string;
  esfuerzo?: string;
  /** Instrucciones de la fase para Claude (ruta relativa a la carpeta del estilo). */
  instrucciones?: string;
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
  /** La fase pide imágenes al usuario: no se puede aprobar hasta que estén todas. */
  imagenes?: ImagenesFase;
}

export interface Estilo {
  id: string;
  nombre: string;
  descripcion: string;
  miniatura?: string;
  /** Carpeta de la skill: relativa al estilo, o «{datos}/…» si es compartida y pesada (se descarga, no va a git). */
  skill: string;
  /** Orden con la que se instala una skill de «{datos}» (se muestra si falta). */
  instalar?: string;
  /** Grupo de la galería (id de estilos/grupos.json): sus estilos se abren desde una sola tarjeta. */
  grupo?: string;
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
  /**
   * Qué recibe la entrada común: "video" (por defecto: link o vídeo de referencia, con audio, fotogramas y
   * transcripción), "medio" (una imagen o un clip corto que el estilo usa tal cual; solo se copia y se mide) o
   * "idea" (un tema o un guion escrito; también admite un link o un vídeo de referencia, como "video").
   */
  entrada?: 'video' | 'medio' | 'idea';
  /** false = el estilo no tiene narrador: la web no pide idioma, voz ni idiomas adicionales. */
  narrador?: boolean;
  /** Cómo entran los personajes de Casting: «figura» (con el dibujo animado de Umbra), «texto» (los dibuja la IA con lo del estilo; por defecto) o false (no salen). */
  personajes?: false | 'figura' | 'texto';
  /** Pasos del proceso que este estilo no tiene, con el motivo: { "guion": "No hay narrador" }. */
  sin?: Record<string, string>;
  /** Fases que cambiaron de nombre, { "viejo": "nuevo" }: los vídeos ya empezados siguen con el nuevo. */
  antes?: Record<string, string>;
  /** Opción de tipo «enlace» con la música de referencia: Gemini escucha su primer minuto antes del análisis. */
  escuchar?: string;
  /** Opciones propias del estilo que el usuario elige en cada vídeo (van a umbra_opciones.json → estilo). */
  opciones?: CampoOpcion[];
  /** Estilos que entregan el vídeo ya montado: cómo editarlo por encima (estilos/_comun/editor/externo.py). */
  editor?: { prueba: Partial<Record<'horizontal' | 'vertical', string>>; /** Carpetas con el código que la IA cambia al pedir retoques. */ codigo?: string[]; remotion?: unknown };
  /** Proceso común que completa la ficha (estilos/_comun/<proceso>/proceso.json; ver proceso.ts). */
  proceso?: string;
  /** Lo que rellena los huecos {{…}} de las instrucciones comunes. */
  textos?: Record<string, string>;
  /** Rutas absolutas resueltas por el cargador. */
  dir: string;
  errores: string[];
}

const MODELOS = /^(opus|sonnet|haiku|fable|claude-[\w.-]+)$/;
const ESFUERZOS = ['low', 'medium', 'high', 'xhigh', 'max'];

/** Ruta absoluta de la skill de un estilo («{datos}» = carpeta de datos de la plataforma). */
export const rutaSkill = (e: Pick<Estilo, 'skill' | 'dir'>) =>
  e.skill.startsWith('{datos}') ? path.join(DATOS_DIR, e.skill.slice('{datos}'.length)) : path.join(e.dir, e.skill);

export function validarEstilo(e: Partial<Estilo>, dir: string): string[] {
  const err: string[] = [];
  const existe = (rel?: string) => !!rel && fs.existsSync(path.join(dir, rel));
  if (!e.id || !/^[\w-]+$/.test(e.id)) err.push('«id» falta o no es válido (letras, números, - y _)');
  if (e.id && e.id !== path.basename(dir)) err.push(`«id» (${e.id}) debe coincidir con la carpeta (${path.basename(dir)})`);
  if (!e.nombre) err.push('falta «nombre»');
  if (!e.skill || !fs.existsSync(rutaSkill({ skill: e.skill, dir }))) {
    err.push(e.skill && e.instalar ? `falta instalar la skill. En la carpeta de Umbra, ejecuta: ${e.instalar}` : `no existe la carpeta de la skill «${e.skill}»`);
  }
  if (e.grupo !== undefined && !/^[\w-]+$/.test(e.grupo)) err.push('«grupo» no es válido (letras, números, - y _)');
  if (e.plantilla && !existe(e.plantilla)) err.push(`no existe la plantilla «${e.plantilla}»`);
  if (e.crear && (!Array.isArray(e.crear) || !e.crear.some((a) => a.includes('{trabajo}')))) err.push('«crear» debe ser una lista y contener {trabajo}');
  if (!e.fases || !Object.keys(e.fases).length) err.push('«fases» está vacío');
  if (e.proceso) err.push(...erroresProceso(e, dir));
  for (const f of e.entrega?.formatos ?? []) if (!['horizontal', 'vertical'].includes(f)) err.push(`entrega.formatos: «${f}» no válido (horizontal, vertical)`);
  if (e.entrega?.bloquear_tras && !e.fases?.[e.entrega.bloquear_tras]) err.push(`entrega.bloquear_tras: no existe la fase «${e.entrega.bloquear_tras}»`);
  if (e.entrada && !['video', 'medio', 'idea'].includes(e.entrada)) err.push(`«entrada» debe ser video, medio o idea`);
  if (e.narrador !== undefined && typeof e.narrador !== 'boolean') err.push('«narrador» debe ser true o false');
  if (![undefined, false, 'figura', 'texto'].includes(e.personajes)) err.push('«personajes» debe ser "figura", "texto" o false');
  const ids = new Set<string>();
  for (const c of e.opciones ?? []) {
    if (!c?.id || !/^[\w-]+$/.test(c.id)) { err.push(`opciones: id «${c?.id}» no válido`); continue; }
    if (ids.has(c.id)) err.push(`opciones: id «${c.id}» repetido`);
    ids.add(c.id);
    if (!c.titulo) err.push(`opciones.${c.id}: falta «titulo»`);
    if (c.tipo === 'seleccion') {
      if (!c.valores?.length) err.push(`opciones.${c.id}: una selección necesita «valores»`);
      else if (!c.valores.some((v) => v.valor === c.por_defecto)) err.push(`opciones.${c.id}: «por_defecto» no está en «valores»`);
    } else if (c.tipo === 'numero') {
      if (typeof c.por_defecto !== 'number') err.push(`opciones.${c.id}: «por_defecto» debe ser un número`);
      else if ((c.min !== undefined && c.por_defecto < c.min) || (c.max !== undefined && c.por_defecto > c.max)) err.push(`opciones.${c.id}: «por_defecto» fuera de min–max`);
      if (c.total && (!c.total.nombre || !(c.min! > 0) || !Object.values(c.total.de ?? {}).length || !Object.values(c.total.de).every((x) => e.opciones!.some((y) => y?.id === x && y.tipo === 'numero')))) err.push(`opciones.${c.id}: «total» necesita «nombre», «de» con campos numéricos del estilo y un «min» mayor que 0`);
    } else if (c.tipo === 'reparto') {
      if (typeof c.por_defecto !== 'number' || c.por_defecto < 0 || c.por_defecto > 100) err.push(`opciones.${c.id}: «por_defecto» debe ser un número de 0 a 100`);
      if (!Array.isArray(c.partes) || c.partes.length !== 2 || !c.partes.every((x) => typeof x === 'string' && x)) err.push(`opciones.${c.id}: un reparto necesita «partes» con dos nombres`);
    } else if (c.tipo !== 'enlace') err.push(`opciones.${c.id}: tipo «${(c as any).tipo}» no válido (seleccion, numero, reparto, enlace)`);
  }
  if (e.escuchar && !e.opciones?.some((c) => c.id === e.escuchar && c.tipo === 'enlace')) err.push(`«escuchar»: no hay una opción de tipo enlace llamada «${e.escuchar}»`);
  for (const [n, f] of Object.entries(e.fases ?? {})) {
    if (n === 'entrada') err.push('«entrada» es una fase común de la plataforma: no la declares');
    if (f.modelo === undefined) {
      // Fase solo local: sin Claude, con al menos un comando.
      if (f.esfuerzo || f.instrucciones) err.push(`fase ${n}: sin «modelo» es solo local; quita «esfuerzo» e «instrucciones»`);
      if (!f.local?.length && !f.verificar) err.push(`fase ${n}: una fase solo local necesita comandos «local»`);
    } else {
      if (!MODELOS.test(f.modelo)) err.push(`fase ${n}: modelo «${f.modelo}» no válido`);
      if (!ESFUERZOS.includes(f.esfuerzo ?? '')) err.push(`fase ${n}: esfuerzo «${f.esfuerzo}» no válido (${ESFUERZOS.join(', ')})`);
      if (!existe(f.instrucciones)) err.push(`fase ${n}: no existe «${f.instrucciones}»`);
    }
    if (f.imagenes) {
      if (!f.imagenes.lista) err.push(`fase ${n}: imagenes necesita «lista»`);
      if (!f.imagenes.al_subir?.includes('{imagen}') || !f.imagenes.al_subir.includes('{archivo}')) err.push(`fase ${n}: imagenes.al_subir debe contener {imagen} y {archivo}`);
      if (!f.imagenes.resultado?.includes('{imagen}')) err.push(`fase ${n}: imagenes.resultado debe contener {imagen}`);
      if (f.pausa === false) err.push(`fase ${n}: una fase con imágenes no puede llevar «pausa»: false`);
    }
    if (f.recurso && !['gpu', 'cpu'].includes(f.recurso)) err.push(`fase ${n}: recurso debe ser gpu o cpu`);
    for (const c of [...(f.local ?? []), ...(f.entregables ?? [])]) {
      if (!textoDe(c)) err.push(`fase ${n}: comando o entregable vacío`);
      const si = condicionDe(c);
      for (const x of si === undefined ? [] : Array.isArray(si) ? si : [si]) {
        if (!CONDICIONES.test(x)) err.push(`fase ${n}: condición «${x}» no válida (horizontal, vertical, doblaje, extras u opción=valor; ! la niega)`);
        else if (x.includes('=') && !ids.has(x.replace(/^!/, '').split('=')[0])) err.push(`fase ${n}: la condición «${x}» usa una opción que el estilo no declara`);
      }
    }
  }
  return err;
}

/** «categoria»: true = categoría de la biblioteca; sin él, es un grupo de los originales de Umbra (van arriba en la galería). */
export interface Grupo { id: string; nombre: string; descripcion: string; miniatura?: string; categoria?: boolean }
/** Grupos de la galería (estilos/grupos.json). */
export function cargarGrupos(): Grupo[] {
  const f = path.join(ESTILOS_DIR, 'grupos.json');
  if (!fs.existsSync(f)) return [];
  try { return JSON.parse(fs.readFileSync(f, 'utf8')) as Grupo[]; } catch (x) { console.error(`grupos.json no es válido: ${x}`); return []; }
}

export function cargarEstilos(): Estilo[] {
  if (!fs.existsSync(ESTILOS_DIR)) return [];
  return fs.readdirSync(ESTILOS_DIR).filter((d) => fs.existsSync(path.join(ESTILOS_DIR, d, 'estilo.json'))).map(leer);
}
function leer(carpeta: string): Estilo {
  const dir = path.join(ESTILOS_DIR, carpeta);
  try {
    const e = conProceso(JSON.parse(fs.readFileSync(path.join(dir, 'estilo.json'), 'utf8')));
    return { ...e, dir, errores: validarEstilo(e, dir) } as Estilo;
  } catch (x) {
    return { id: carpeta, nombre: carpeta, descripcion: '', skill: '', fases: {}, dir, errores: [x instanceof SyntaxError ? `estilo.json no es JSON válido: ${x}` : x instanceof Error ? x.message : String(x)] };
  }
}

/** Lo que necesitan las opciones de entrega de un estilo (formatos, narrador y campos propios). */
export const infoOpciones = (e?: Estilo): InfoOpciones => ({ formatos: e?.entrega?.formatos, narrador: e?.narrador, campos: e?.opciones, personajes: e?.personajes ?? 'texto' });
/** ¿La fase llama a Claude? */
export const usaIA = (f?: FaseEstilo) => !!f?.modelo;

export function estilo(id: string): Estilo | undefined {
  // Su carpeta se llama igual: se lee solo esa. Leer las cien en cada proyecto de una lista se notaba.
  if (/^[\w-]+$/.test(id) && fs.existsSync(path.join(ESTILOS_DIR, id, 'estilo.json'))) { const e = leer(id); if (e.id === id) return e; }
  return cargarEstilos().find((e) => e.id === id);
}

/** Fases del proyecto: la entrada común y después las del estilo, en el orden de la ficha. */
export function fasesDe(e: Estilo): string[] {
  return ['entrada', ...Object.keys(e.fases)];
}
