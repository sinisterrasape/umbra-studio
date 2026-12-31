// El equipo de la Oficina. Cada persona puede cambiar los nombres (datos/oficina.json); el oficio y lo que hace cada uno, no.
import fs from 'node:fs';
import path from 'node:path';
import { DATOS_DIR } from '../config.js';

export const EQUIPO = [
  { id: 'director', nombre: 'Bruno', oficio: 'Director', hace: 'Reparte cada proyecto a quien le toca. Hoy es un programa, no una IA: no gasta suscripción.' },
  { id: 'investigador', nombre: 'Leo', oficio: 'Investigador', hace: 'Analiza vídeos de referencia y busca canales e ideas en Tendencias.' },
  { id: 'guionista', nombre: 'Vera', oficio: 'Guionista', hace: 'Escribe el guion y comprueba los datos.' },
  { id: 'animador', nombre: 'Nico', oficio: 'Animador', hace: 'Prepara las escenas y revisa la prueba en baja calidad.' },
  { id: 'editor', nombre: 'Marta', oficio: 'Editora', hace: 'Prepara la entrega: títulos, textos, subtítulos y vídeo final.' },
  { id: 'autor', nombre: 'Teo', oficio: 'Autor', hace: 'Propone ideas, índices y textos para los libros de Productos.' },
  { id: 'limpieza', nombre: 'Dora', oficio: 'Limpieza', hace: 'Quita restos temporales, mide lo que ocupa cada cosa y pregunta antes de tocar lo demás. Es un programa: no gasta suscripción.' },
];
export const LARGO = 20;
const ARCHIVO = path.join(DATOS_DIR, 'oficina.json');
const clave = (t: string) => t.normalize('NFC').toLocaleLowerCase('es');
const RESERVADOS = ['tú', 'tu', 'máquinas', 'maquinas']; // así se llaman ya la persona y los programas en la lista de actividad
/** Un nombre en una línea, sin caracteres invisibles. */
const limpio = (t: string) => t.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
const vale = (t: string) => [...t].length <= LARGO && /[\p{L}\p{N}]/u.test(t);

function leer(): Record<string, string> {
  try {
    const x = (JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')) as { nombres?: Record<string, unknown> }).nombres ?? {};
    return Object.fromEntries(EQUIPO.flatMap((a) => { const n = x[a.id]; return typeof n === 'string' && vale(limpio(n)) ? [[a.id, limpio(n)]] : []; }));
  } catch { return {}; } // sin archivo o estropeado: los nombres de siempre
}
let puestos = leer();
export const nombreDe = (id: string) => puestos[id] ?? EQUIPO.find((a) => a.id === id)!.nombre;

/** Cambia el nombre de un agente. Vacío o el de siempre: vuelve al original. */
export function llamar(id: unknown, nombre: unknown) {
  const a = EQUIPO.find((x) => x.id === id);
  if (!a) throw new Error('Ese agente no existe');
  if (typeof nombre !== 'string') throw new Error('Escribe un nombre');
  const n = limpio(nombre) || a.nombre;
  if (!vale(n)) throw new Error(`El nombre necesita alguna letra o número y ${LARGO} caracteres como máximo`);
  if (RESERVADOS.includes(clave(n))) throw new Error('Ese nombre ya lo usa la Oficina. Elige otro');
  if (EQUIPO.some((x) => x.id !== a.id && clave(nombreDe(x.id)) === clave(n))) throw new Error(`Ya hay un agente que se llama ${n}`);
  const { [a.id]: _, ...otros } = puestos, nuevos = n === a.nombre ? otros : { ...otros, [a.id]: n };
  fs.mkdirSync(DATOS_DIR, { recursive: true });
  fs.writeFileSync(`${ARCHIVO}.nuevo`, JSON.stringify({ nombres: nuevos }, null, 1)); fs.renameSync(`${ARCHIVO}.nuevo`, ARCHIVO);
  puestos = nuevos;
}
