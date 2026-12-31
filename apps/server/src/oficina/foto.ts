// La Oficina: convierte lo que Umbra ya guarda (fases, eventos, trabajos y tareas) en «quién hace qué». Solo lee, nunca escribe.
import path from 'node:path';
import { db } from '../db.js';
import { bus, type Evento } from '../eventos.js';
import { enOficina } from '../limpieza/dora.js';

export type EstadoAgente = 'trabaja' | 'maquina' | 'vigila' | 'espera' | 'problema' | 'libre';
type EstadoEncargo = 'trabaja' | 'maquina' | 'espera' | 'problema';
export interface Encargo { agente: string; estado: EstadoEncargo; proyecto: string; proyectoId: string; enlace: string; desde: string; novedad?: string; accion: string | null; texto: string }
export interface Espera { clave: string; agente: string; nombre: string; tipo: 'espera' | 'problema'; proyecto: string; enlace: string; texto: string; desde: string }
export interface Paso { id: number; hora: string; agente: string | null; proyecto: string; proyectoId: string; tipo: string; texto: string }
export interface Media { encargos: number; coste: number; conCoste: number; ms: number; conTiempo: number; ia: string }
type Datos = Record<string, any>;

export const EQUIPO = [
  { id: 'director', nombre: 'Bruno', oficio: 'Director', hace: 'Reparte cada proyecto a quien le toca. Hoy es un programa, no una IA: no gasta suscripción.' },
  { id: 'investigador', nombre: 'Leo', oficio: 'Investigador', hace: 'Analiza vídeos de referencia y busca canales e ideas en Tendencias.' },
  { id: 'guionista', nombre: 'Vera', oficio: 'Guionista', hace: 'Escribe el guion y comprueba los datos.' },
  { id: 'animador', nombre: 'Nico', oficio: 'Animador', hace: 'Prepara las escenas y revisa la prueba en baja calidad.' },
  { id: 'editor', nombre: 'Marta', oficio: 'Editora', hace: 'Prepara la entrega: títulos, textos, subtítulos y vídeo final.' },
  { id: 'autor', nombre: 'Teo', oficio: 'Autor', hace: 'Propone ideas, índices y textos para los libros de Productos.' },
  { id: 'limpieza', nombre: 'Dora', oficio: 'Limpieza', hace: 'Quita restos temporales, mide lo que ocupa cada cosa y pregunta antes de tocar lo demás. Es un programa: no gasta suscripción.' },
];
const DE_FASE: Record<string, string> = { entrada: 'director', analisis: 'investigador', guion: 'guionista', prueba: 'animador', preparar: 'editor', entrega: 'editor' };
const agenteDeFase = (f: string | null) => DE_FASE[f ?? ''] ?? 'director';

const FASES: Record<string, string> = { entrada: 'la entrada', analisis: 'el análisis', guion: 'el guion', prueba: 'la prueba', preparar: 'la preparación', entrega: 'la entrega' };
const nombreFase = (f: string | null) => FASES[f ?? ''] ?? f ?? 'el proyecto';
const corto = (t: unknown, n = 150) => { const s = String(t ?? '').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const json = (t: string): Datos => { try { return JSON.parse(t); } catch { return {}; } };

/** Una herramienta de la IA, en palabras normales. */
function accionDe(nombre: string, detalle: unknown): { accion: string; texto: string } {
  const archivo = path.win32.basename(String(detalle ?? '').split('\n')[0]);
  if (/^(Read|read_file)$/i.test(nombre)) return { accion: 'lee', texto: `Lee ${corto(archivo, 60)}` };
  if (/^(Write|Edit|MultiEdit|write_file|replace)$/i.test(nombre)) return { accion: 'escribe', texto: `Escribe ${corto(archivo, 60)}` };
  if (/^(Grep|Glob)$/i.test(nombre)) return { accion: 'lee', texto: 'Busca en los archivos' };
  if (/^Web|search/i.test(nombre)) return { accion: 'busca', texto: `Busca en internet: ${corto(detalle, 70)}` };
  if (/^(Bash|PowerShell|shell|run_shell_command)$/i.test(nombre)) return { accion: 'consola', texto: 'Ejecuta una orden' };
  if (/^(Agent|Task)$/i.test(nombre)) return { accion: 'ayuda', texto: 'Pide ayuda a otra IA' };
  return { accion: 'escribe', texto: `Usa ${corto(nombre, 40)}` };
}

/** Estado de una fase → lo que le pasa al personaje. null = nada en marcha. */
export function estadoDe(f: { nombre: string | null; estado: string; etapa?: string | null }): EstadoEncargo | null {
  if (f.estado === 'en_curso') return f.nombre === 'entrada' || String(f.etapa ?? '').startsWith('local') ? 'maquina' : 'trabaja';
  if (f.estado === 'esperando') return 'espera';
  if (['error', 'limite', 'sin_sesion', 'interrumpida'].includes(f.estado)) return 'problema';
  return null;
}

function pasoDe(e: { id: number; ts: string; fase: string | null; tipo: string; datos: string; titulo: string; proyecto_id: string }): Paso | null {
  const d = json(e.datos), base = { id: e.id, hora: e.ts, agente: agenteDeFase(e.fase), proyecto: e.titulo, proyectoId: e.proyecto_id };
  if (e.tipo === 'claude') {
    if (d.tipo === 'herramienta') return { ...base, tipo: 'accion', texto: accionDe(d.nombre, d.detalle).texto };
    if (d.tipo === 'texto') return { ...base, tipo: 'dice', texto: corto(d.texto) };
    if (d.tipo === 'inicio') return { ...base, tipo: 'accion', texto: `Empieza con ${d.ia ?? 'la IA'}` };
    return { ...base, tipo: 'aviso', texto: corto(d.texto) };
  }
  if (e.tipo === 'fase') {
    const s = estadoDe({ estado: String(d.estado), etapa: d.etapa, nombre: e.fase });
    if (s === 'espera') return { ...base, tipo: 'espera', texto: `Te espera en ${nombreFase(e.fase)}` };
    if (s === 'problema') return { ...base, tipo: 'problema', texto: corto(d.mensaje) };
    if (d.estado === 'hecha') return { ...base, tipo: 'hecho', texto: `Termina ${nombreFase(e.fase)}` };
    return null;
  }
  if (e.tipo === 'trabajo') return d.estado === 'cola' ? null : { ...base, agente: null, tipo: d.estado === 'ok' ? 'maquina' : 'problema', texto: d.estado === 'ok' ? 'Un programa ha terminado su trabajo' : 'Un programa ha fallado o se ha cancelado' };
  if (e.tipo === 'resultado') return d.ok ? { ...base, tipo: 'hecho', texto: `Acaba su encargo${d.duracionMs ? ` en ${Math.max(1, Math.round(d.duracionMs / 60000))} min` : ''}` } : null;
  if (e.tipo === 'usuario') return { ...base, agente: 'tu', tipo: 'tu', texto: corto(d.texto) };
  if (e.tipo === 'terminado') return { ...base, tipo: 'hecho', texto: 'Proyecto terminado' };
  if (e.tipo === 'aviso') return { ...base, tipo: 'aviso', texto: corto(d.texto) };
  return null;
}


interface FilaFase { proyecto_id: string; nombre: string; estado: string; etapa: string | null; actualizado: string; titulo: string }
const activas = db.prepare(`SELECT f.proyecto_id, f.nombre, f.estado, f.etapa, f.actualizado, p.titulo
  FROM fases f JOIN proyectos p ON p.id = f.proyecto_id WHERE f.estado NOT IN ('pendiente', 'hecha') ORDER BY f.actualizado DESC`);
const textoEspera = (f: FilaFase, e: EstadoEncargo) => (e === 'espera' ? `Te espera: ${nombreFase(f.nombre).replace(/^(el|la) /, '')}`
  : f.estado === 'limite' ? 'La IA ha llegado a su límite' : f.estado === 'sin_sesion' ? 'La IA no está conectada' : f.estado === 'interrumpida' ? 'Se quedó a medias' : 'Ha fallado algo');

/** Quién necesita a la persona. Es lo que se pregunta cada pocos segundos para el número de la barra y los avisos. */
export function esperan(filas = activas.all() as FilaFase[]): Espera[] {
  const poco: Espera[] = enOficina().poco ? [{ clave: `disco|${new Date().toDateString()}`, agente: 'limpieza', nombre: 'Dora', tipo: 'problema', proyecto: 'Limpieza', enlace: '#/dora', texto: 'Queda poco sitio en el disco', desde: new Date(new Date().toDateString()).toISOString() }] : [];
  return [...poco, ...filas.flatMap((f): Espera[] => {
    const e = estadoDe(f);
    if (e !== 'espera' && e !== 'problema') return [];
    const a = EQUIPO.find((x) => x.id === agenteDeFase(f.nombre))!;
    return [{ clave: `${f.proyecto_id}|${f.nombre}|${f.actualizado}`, agente: a.id, nombre: a.nombre, tipo: e, proyecto: f.titulo, enlace: `#/p/${f.proyecto_id}`, texto: textoEspera(f, e), desde: f.actualizado }];
  })];
}

// Tendencias y Productos solo guardan «en curso» y el nombre del paso. Cada módulo crea su tabla: se pregunta por las que hay.
const TAREAS: Record<string, [agente: string, enlace: string, nombre: string]> = {
  tendencias_estudios: ['investigador', '#/tendencias', 'Estudiar un canal'], tendencias_desmontajes: ['investigador', '#/tendencias', 'Desmontar un vídeo'],
  productos_tareas: ['autor', '#/productos', 'Libro'], productos_escritura: ['autor', '#/productos', 'Escribir un libro'], productos_parrafos: ['autor', '#/productos', 'Cambiar un texto del libro'], productos_plantillas: ['autor', '#/productos', 'Adaptar una plantilla'],
};
function tareas(): Encargo[] {
  const hay = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all() as string[]);
  const tarea = (agente: string, enlace: string, proyecto: string, r: { id: string; paso: string | null; creado: string }): Encargo =>
    ({ agente, estado: 'trabaja', proyecto: corto(proyecto, 80), proyectoId: r.id, enlace, desde: r.creado, accion: agente === 'autor' ? 'escribe' : 'busca', texto: corto(r.paso ?? 'Trabajando', 80) });
  const xs: Encargo[] = [];
  if (hay.has('tendencias_busquedas')) for (const r of db.prepare("SELECT id, tema, paso, creado FROM tendencias_busquedas WHERE estado = 'en_curso'").all() as { id: string; tema: string; paso: string; creado: string }[]) xs.push(tarea('investigador', '#/tendencias', `Buscar canales: ${r.tema}`, r));
  for (const [tabla, [agente, enlace, nombre]] of Object.entries(TAREAS)) if (hay.has(tabla))
    for (const r of db.prepare(`SELECT id, creado, json_extract(datos, '$.paso') paso FROM ${tabla} WHERE json_extract(datos, '$.estado') = 'en_curso'`).all() as { id: string; paso: string; creado: string }[]) xs.push(tarea(agente, enlace, nombre, r));
  return xs;
}

// Los totales recorren todo el historial: solo se rehacen cuando termina un encargo.
let medias: Record<string, Media> | null = null;
bus.on('global', (e: Evento) => { if (e.tipo === 'resultado') medias = null; });
function calcularMedias() {
  const t: Record<string, Media> = {};
  for (const r of db.prepare("SELECT fase, datos FROM eventos WHERE tipo = 'resultado' ORDER BY id").all() as { fase: string; datos: string }[]) {
    const d = json(r.datos), m = t[agenteDeFase(r.fase)] ??= { encargos: 0, coste: 0, conCoste: 0, ms: 0, conTiempo: 0, ia: '' };
    m.encargos++; m.ia = d.ia ?? m.ia;
    if (d.costeUsd) { m.coste += d.costeUsd; m.conCoste++; }
    if (d.duracionMs) { m.ms += d.duracionMs; m.conTiempo++; }
  }
  return t;
}

const ultimas = db.prepare("SELECT datos, ts FROM eventos WHERE proyecto_id = ? AND fase = ? AND tipo = 'claude' AND ts >= ? ORDER BY id DESC LIMIT 12");
const trabajos = db.prepare("SELECT t.recurso, t.estado, t.inicio, t.fase, t.proyecto_id, p.titulo FROM trabajos t LEFT JOIN proyectos p ON p.id = t.proyecto_id WHERE t.estado IN ('corriendo', 'cola') ORDER BY t.id");
const progreso = db.prepare("SELECT datos FROM eventos WHERE proyecto_id = ? AND fase = ? AND tipo = 'progreso' AND ts >= ? ORDER BY id DESC LIMIT 1").pluck();
const historial = db.prepare("SELECT e.*, p.titulo FROM eventos e JOIN proyectos p ON p.id = e.proyecto_id WHERE e.tipo NOT IN ('progreso', 'documento', 'edicion', 'opciones') ORDER BY e.id DESC LIMIT 160");
const cambioFase = db.prepare("SELECT ts FROM eventos WHERE tipo = 'fase' ORDER BY id DESC LIMIT 1").pluck();
const ORDEN: EstadoEncargo[] = ['trabaja', 'maquina', 'problema', 'espera'];

/** Todo lo que enseña la oficina en este momento. */
export function foto(ahora = Date.now()) {
  const filas = activas.all() as FilaFase[], encargos: Encargo[] = [];
  for (const f of filas) {
    const estado = estadoDe(f);
    if (!estado) continue;
    const e: Encargo = { agente: agenteDeFase(f.nombre), estado, proyecto: f.titulo, proyectoId: f.proyecto_id, enlace: `#/p/${f.proyecto_id}`, desde: f.actualizado, accion: null, texto: '' };
    if (estado === 'trabaja') {
      e.texto = `Trabaja en ${nombreFase(f.nombre)}`;
      for (const x of ultimas.all(f.proyecto_id, f.nombre, f.actualizado) as { datos: string; ts: string }[]) {
        const d = json(x.datos);
        e.novedad ??= x.ts;
        if (d.tipo === 'herramienta') { Object.assign(e, accionDe(String(d.nombre), d.detalle)); break; }
      }
    } else if (estado === 'maquina') e.texto = f.nombre === 'entrada' ? 'Recibe el proyecto' : 'Espera a la sala de máquinas';
    else e.texto = textoEspera(f, estado);
    encargos.push(e);
  }
  encargos.push(...tareas());
  const dora = enOficina();
  if (dora.haciendo) encargos.push({ agente: 'limpieza', estado: 'trabaja', proyecto: 'Limpieza de Umbra', proyectoId: 'dora', enlace: '#/dora', desde: dora.haciendo.desde, accion: null, texto: dora.haciendo.texto });

  const ts = trabajos.all() as { recurso: string; estado: string; inicio: string; fase: string; proyecto_id: string; titulo: string | null }[];
  const corriendo = ts.filter((t) => t.estado === 'corriendo').map((t) => {
    const texto = corto(json((progreso.get(t.proyecto_id, t.fase, t.inicio) as string | undefined) ?? '{}').texto, 90), m = /(\d+)\s*\/\s*(\d+)/.exec(texto);
    return { recurso: t.recurso, proyecto: t.titulo ?? 'Umbra', desde: t.inicio, texto, avance: m && Number(m[2]) > 0 ? Math.min(1, Number(m[1]) / Number(m[2])) : null };
  });
  const actividad = (historial.all() as Parameters<typeof pasoDe>[0][]).map(pasoDe).filter((x) => x !== null)
    .filter((a, i, t) => !i || a.texto !== t[i - 1].texto || a.proyectoId !== t[i - 1].proyectoId).slice(0, 80);

  const enMarcha = encargos.filter((e) => e.agente !== 'limpieza' && (e.estado === 'trabaja' || e.estado === 'maquina')).length, ultimoCambio = cambioFase.get() as string | undefined;
  medias ??= calcularMedias();
  const agentes = EQUIPO.map((a) => {
    const suyos = encargos.filter((e) => e.agente === a.id).sort((x, y) => ORDEN.indexOf(x.estado) - ORDEN.indexOf(y.estado));
    let estado: EstadoAgente = suyos[0]?.estado ?? 'libre', texto = suyos[0]?.texto ?? 'Libre';
    if (a.id === 'director' && !suyos.length && enMarcha) {
      const reciente = !!ultimoCambio && ahora - Date.parse(ultimoCambio) < 12_000;
      estado = reciente ? 'trabaja' : 'vigila';
      texto = reciente ? 'Reparte el siguiente paso' : `Vigila ${enMarcha === 1 ? 'un encargo' : `${enMarcha} encargos`}`;
    }
    if (a.id === 'limpieza' && !suyos.length) { if (dora.poco) estado = 'problema'; texto = dora.poco ? 'Queda poco sitio en el disco' : 'Reparte café'; }
    return { ...a, estado, texto, accion: suyos[0]?.accion ?? null, encargos: suyos, media: medias![a.id] ?? null };
  });
  return { agentes, esperan: esperan(filas), actividad, maquina: { corriendo, cola: ts.length - corriendo.length, gpu: corriendo.some((t) => t.recurso === 'gpu') }, enMarcha };
}
export type Foto = ReturnType<typeof foto>;

// --- en directo: una sola cuenta para todas las páginas abiertas, y ninguna si nadie mira ---
const oyentes = new Set<(texto: string) => void>();
let ultimo = '', reloj: NodeJS.Timeout | null = null, pronto: NodeJS.Timeout | null = null;
function mirar() {
  pronto = null;
  if (!oyentes.size) return;
  let texto: string;
  try { texto = JSON.stringify(foto()); } catch (e) { console.error('Oficina:', e); return; } // la oficina nunca puede parar un vídeo
  if (texto !== ultimo) { ultimo = texto; for (const f of oyentes) f(texto); }
}
const avisar = () => { pronto ??= setTimeout(mirar, 250); };
/** Llama a `oir` con cada foto nueva. Devuelve cómo dejar de mirar. */
export function seguir(oir: (texto: string) => void) {
  oyentes.add(oir);
  // Los eventos avisan al momento; el reloj cubre lo que no emite eventos (Tendencias, Productos y la cola).
  if (!reloj) { medias = null; bus.on('global', avisar); reloj = setInterval(mirar, 2000); }
  ultimo = JSON.stringify(foto()); oir(ultimo);
  return () => {
    oyentes.delete(oir);
    if (!oyentes.size && reloj) { clearInterval(reloj); reloj = null; bus.off('global', avisar); }
  };
}
