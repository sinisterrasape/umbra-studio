// Editor del vídeo de prueba: guarda lo que cambia la persona (trabajo/edicion/montaje.json), lo aplica con el motor común
// (motor.py montar, retocar, volver) y manda a la IA los cambios señalados. El formato de montaje.json está en motor/montaje.py.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { ESTILOS_DIR } from '../config.js';
import { estilo as cargarEstilo } from '../estilos/cargador.js';
import { encolar } from '../jobs/cola.js';
import { emitir } from '../eventos.js';
import { rutaDeRed } from '../util.js';
import { recibirImagen } from './imagenes.js';
import { leerOpciones } from './opciones.js';
import * as motor from './motor.js';

export const FORMATOS = ['horizontal', 'vertical'] as const;
export type Formato = (typeof FORMATOS)[number];
export interface EstiloSub { dx?: number; dy?: number; escala?: number; color?: string; fondo?: string }
export interface Subtitulo { i?: number; inicio: number; fin: number; texto: string; destacar?: string[]; tiempos?: number[]; estilo?: EstiloSub }
export interface Elemento {
  id: string; tipo: 'texto' | 'flecha' | 'marco' | 'imagen'; inicio: number; fin: number; x: number; y: number; w?: number; h?: number; x2?: number; y2?: number;
  texto?: string; tam?: number; color?: string; fondo?: string; negrita?: boolean; giro?: number; opacidad?: number; grosor?: number; forma?: 'rectangulo' | 'circulo'; archivo?: string;
}
export type Pieza = [inicio: number, fin: number | null, id: string, volumen: number];
export interface Montaje {
  huella: string; clips?: [number, number][]; subtitulos?: Subtitulo[]; estiloSub?: EstiloSub; voz?: { vol: number; lineas?: Record<string, number> }; musica?: Pieza[];
  efectos?: { cambios?: Record<string, { t?: number; vol?: number; quitar?: boolean }>; nuevos?: { id: string; t: number; sonido: string; vol: number }[] }; encima?: Elemento[];
}
export interface Base {
  formato: Formato; fps: number; n: number; duracion: number; tam: [number, number]; paso: number; separables: boolean; con_subtitulos: boolean; huella: string; narrado: boolean; /** Revisión del montaje que lleva la prueba. */ rev: number;
  musica: Pieza[]; efectos: [number, string, number][]; lineas: { texto: string; inicio: number; fin: number }[]; subtitulos: Subtitulo[];
}
export interface Nota {
  id: string; formato: Formato; desde: number; hasta: number; texto: string; zona?: { x: number; y: number; w: number; h: number }; imagen?: string;
  /** pendiente → enviada → hecha (se ve el antes y el después) → aceptada */
  estado: 'pendiente' | 'enviada' | 'hecha' | 'aceptada'; deshace?: string;
}
interface Tarea { que: string; texto: string }

const tareas = new Map<string, Tarea>();
const fallos = new Map<string, string>();
const leerJson = <T,>(f: string, si: T): T => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return si; } };
/** Se escribe entero o nada: el motor puede estar leyéndolo. */
function escribirJson(f: string, x: unknown) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(`${f}.nuevo`, JSON.stringify(x, null, 1));
  fs.renameSync(`${f}.nuevo`, f);
}
const nuevoId = () => randomBytes(4).toString('hex');

function sitio(id: string) {
  const p = motor.proyecto(id);
  if (!p) throw new Error('No existe el proyecto');
  const t = motor.rutas(p).trabajo, d = path.join(t, 'edicion'), e = cargarEstilo(p.estilo);
  return { p, e, t, d, out: (f: string) => path.join(t, 'out/edicion', f), formatos: FORMATOS.filter((f) => leerOpciones(p.opciones)[f]) };
}
type Sitio = ReturnType<typeof sitio>;
const baseDe = (s: Sitio, f: string) => leerJson<Base | null>(path.join(s.out(f), 'base.json'), null);
const montajes = (s: Sitio) => leerJson<{ rev?: number } & Partial<Record<Formato, Montaje>>>(path.join(s.d, 'montaje.json'), {});
const notasDe = (s: Sitio) => leerJson<Nota[]>(path.join(s.d, 'notas.json'), []).filter((n) => /^[0-9a-f]{8}$/.test(n?.id)); // la IA puede escribir ese archivo
const guardarNotas = (s: Sitio, n: Nota[]) => escribirJson(path.join(s.d, 'notas.json'), n);
const mtime = (f: string) => { try { return Math.round(fs.statSync(f).mtimeMs); } catch { return 0; } };

// ---------- ¿se puede editar? ----------
const PLANTILLA = path.join(ESTILOS_DIR, '_comun/stickman/plantilla/motor');
const version = (dir: string) => { try { return Number(/^VERSION = (\d+)/m.exec(fs.readFileSync(path.join(dir, 'edicion.py'), 'utf8'))?.[1] ?? 0); } catch { return 0; } };
/** Los estilos del motor común (biblioteca y Stickman) se dibujan por piezas; los que tienen «editor» en estilo.json se editan sobre el vídeo ya montado. */
export const conEditor = (estilo: string) => !!cargarEstilo(estilo)?.editor || !!cargarEstilo(estilo)?.plantilla?.replaceAll('\\', '/').endsWith('_comun/stickman/plantilla');

export type Situacion = 'listo' | 'viejo' | 'sin_prueba' | 'cerrado' | 'no';
/** Hay cambios guardados que el vídeo de prueba todavía no enseña. */
export function porAplicar(id: string): boolean {
  if (situacion(id) !== 'listo') return false;
  const s = sitio(id), m = montajes(s);
  return s.formatos.some((f) => !!m[f] && baseDe(s, f)?.rev !== (m.rev ?? 0));
}
export function situacion(id: string): Situacion {
  const s = sitio(id), fases = motor.fases(id), i = fases.findIndex((f) => f.nombre === 'prueba');
  if (i < 0 || !conEditor(s.p.estilo)) return 'no';
  const prueba = (f: Formato) => path.join(s.t, s.e!.editor?.prueba[f] ?? `out/${f === 'horizontal' ? 'video' : 'short'}_baja.mp4`), hay = s.formatos.some((f) => fs.existsSync(prueba(f)) || (s.e!.editor && baseDe(s, f)));
  if (!hay) return 'sin_prueba';
  if (fases[i].estado === 'hecha') return 'cerrado';
  return version(path.join(s.t, 'motor')) < version(PLANTILLA) || s.formatos.some((f) => !baseDe(s, f) || !fs.existsSync(prueba(f))) ? 'viejo' : 'listo';
}

export function leer(id: string) {
  const s = sitio(id), que = situacion(id), fase = motor.fases(id).find((f) => f.nombre === 'prueba'), m = montajes(s), notas = notasDe(s);
  if (fase?.estado === 'esperando' && !motor.trabajando(id) && notas.some((n) => n.estado === 'enviada')) { for (const n of notas) if (n.estado === 'enviada') n.estado = 'hecha'; guardarNotas(s, notas); }
  const avisos: string[] = [];
  const formatos = que === 'no' || que === 'sin_prueba' ? [] : s.formatos.flatMap((f) => {
    const base = baseDe(s, f), d = s.out(f);
    if (!base) return [];
    if (m[f] && m[f]!.huella !== base.huella) avisos.push(`La voz del ${f === 'horizontal' ? 'vídeo' : 'Short'} ha cambiado desde tu última edición: sus cortes, subtítulos y añadidos no encajan y no se aplican.`);
    const cambios = leerJson<{ fuera: number[] }>(path.join(d, 'cambios.json'), { fuera: [] });
    return [{ formato: f, base, montaje: m[f]?.huella === base.huella ? m[f]! : { huella: base.huella }, porAplicar: base.rev !== (m.rev ?? 0), fuera: cambios.fuera, hayAntes: fs.existsSync(path.join(d, 'antes.mp4')),
      version: { imagen: mtime(path.join(d, 'imagen.mp4')), sonido: mtime(path.join(d, 'sonido.m4a')), voz: mtime(path.join(d, 'voz.m4a')), antes: mtime(path.join(d, 'antes.mp4')) } }];
  });
  return { id, titulo: s.p.titulo, situacion: que, fase: fase && { estado: fase.estado, mensaje: fase.mensaje }, ia: motor.nombreIA(s.p), trabajando: motor.trabajando(id), tarea: tareas.get(id) ?? null, fallo: fallos.get(id) ?? null,
    avisos, rev: m.rev ?? 0, formatos, notas: notas.filter((n) => n.estado !== 'aceptada') };
}

function abierto(id: string): Sitio {
  const que = situacion(id);
  if (que === 'cerrado') throw new Error('La prueba ya está aprobada: pulsa «Volver a editar»');
  if (que !== 'listo') throw new Error('Este vídeo todavía no se puede editar');
  return sitio(id);
}

// ---------- validación: también valdrá para lo que llegue del celular ----------
const num = (x: unknown, a: number, b: number, que: string) => { if (typeof x !== 'number' || !Number.isFinite(x) || x < a - 1e-3 || x > b + 1e-3) throw new Error(`${que}: valor fuera de lugar`); return Math.min(b, Math.max(a, x)); };
const color = (x: unknown) => { if (typeof x !== 'string' || !/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(x)) throw new Error('Un color no es válido'); return x; };
const texto = (x: unknown, max: number) => { if (typeof x !== 'string' || x.length > max) throw new Error('Un texto es demasiado largo'); return x; };
const lista = (x: unknown, max: number): any[] => { if (!Array.isArray(x) || x.length > max) throw new Error('El montaje no es válido'); return x; };
const siHay = <T,>(o: any, k: string, f: (x: any) => T) => (o?.[k] === undefined || o[k] === null ? {} : { [k]: f(o[k]) });

function sonidoValido(s: Sitio, id: unknown): string {
  if (typeof id !== 'string' || !rutaSonido(s, id)) throw new Error('Ese sonido no existe');
  return id;
}
export function validar(s: Sitio, b: Base, x: any): Montaje {
  const [W, H] = b.formato === 'horizontal' ? [1920, 1080] : [1080, 1920], D = b.duracion;
  const estilo = (e: any): EstiloSub => ({ ...siHay(e, 'dx', (v) => num(v, -W, W, 'Sitio')), ...siHay(e, 'dy', (v) => num(v, -H, H, 'Sitio')), ...siHay(e, 'escala', (v) => num(v, 0.3, 4, 'Tamaño')), ...siHay(e, 'color', color), ...siHay(e, 'fondo', (v) => (v === 'no' ? 'no' : color(v))) });
  const tramo = (e: any) => { const inicio = num(e.inicio, 0, D, 'Tiempo'), fin = num(e.fin, 0, D + 1, 'Tiempo'); if (fin - inicio < 0.03) throw new Error('Algo dura menos de un fotograma'); return { inicio, fin }; };
  const r: Montaje = { huella: b.huella };
  if (x.clips) {
    r.clips = lista(x.clips, 500).map((c) => { const [a, z] = lista(c, 2); const v: [number, number] = [num(a, 0, D, 'Corte'), num(z, 0, D, 'Corte')]; if (v[1] - v[0] < 0.03) throw new Error('Un clip es demasiado corto'); return v; });
    const o = [...r.clips].sort((a, z) => a[0] - z[0]);
    if (!o.length || o.some((c, i) => i && c[0] < o[i - 1][1] - 1e-3)) throw new Error('Los clips no pueden repetir un trozo del vídeo ni faltar todos');
  }
  if (x.subtitulos) r.subtitulos = lista(x.subtitulos, 3000).map((c) => ({ ...tramo(c), texto: texto(c.texto, 400), ...siHay(c, 'i', (v) => num(v, 0, 5000, 'Subtítulo')), ...siHay(c, 'destacar', (v) => lista(v, 40).map((w) => texto(w, 60))), ...siHay(c, 'tiempos', (v) => lista(v, 200).map((w) => num(w, -1, D + 5, 'Tiempo'))), ...siHay(c, 'estilo', estilo) }))
    .filter((c) => c.texto.trim()).sort((a, z) => a.inicio - z.inicio);
  if (x.estiloSub) r.estiloSub = estilo(x.estiloSub);
  if (x.voz) r.voz = { vol: num(x.voz.vol ?? 1, 0, 2, 'Volumen'), lineas: Object.fromEntries(Object.entries(x.voz.lineas ?? {}).map(([k, v]) => [String(num(Number(k), 0, b.lineas.length - 1, 'Frase')), num(v, 0, 2, 'Volumen')])) };
  if (x.musica) r.musica = lista(x.musica, 60).map((m): Pieza => { const [a, z, id, v] = lista(m, 4); const ini = num(a, 0, D, 'Música'), fin = z === null ? null : num(z, 0, D, 'Música'); if (fin !== null && fin - ini < 0.3) throw new Error('Una música es demasiado corta'); return [ini, fin, sonidoValido(s, id), num(v, 0, 2, 'Volumen')]; }).sort((a, z) => a[0] - z[0]);
  if (x.efectos) {
    const suyos = new Set(b.efectos.map(([t, i]) => `${t.toFixed(3)}|${i}`));
    r.efectos = {
      cambios: Object.fromEntries(Object.entries<any>(x.efectos.cambios ?? {}).filter(([k]) => suyos.has(k)).map(([k, v]) => [k, { ...siHay(v, 't', (t) => num(t, 0, D - 0.02, 'Efecto')), ...siHay(v, 'vol', (t) => num(t, 0, 1, 'Volumen')), ...(v.quitar === true && { quitar: true }) }])),
      nuevos: lista(x.efectos.nuevos ?? [], 300).map((n) => ({ id: texto(n.id, 40), t: num(n.t, 0, D - 0.02, 'Efecto'), sonido: sonidoValido(s, n.sonido), vol: num(n.vol, 0, 1, 'Volumen') })),
    };
  }
  if (x.encima) r.encima = lista(x.encima, 200).map((e): Elemento => {
    const c = { id: texto(e.id, 40), ...tramo(e), x: num(e.x, -W, 2 * W, 'Sitio'), y: num(e.y, -H, 2 * H, 'Sitio') }, giro = siHay(e, 'giro', (v) => num(v, -360, 360, 'Giro'));
    const caja = () => ({ w: num(e.w, 10, 3 * W, 'Tamaño'), h: num(e.h, 10, 3 * H, 'Tamaño') }), trazo = () => ({ color: color(e.color), grosor: num(e.grosor, 1, 80, 'Grosor') });
    if (e.tipo === 'texto') return { ...c, ...giro, tipo: 'texto', texto: texto(e.texto, 600), tam: num(e.tam, 10, 500, 'Tamaño'), w: num(e.w, 40, 2 * W, 'Tamaño'), color: color(e.color), negrita: e.negrita === true, ...siHay(e, 'fondo', color) };
    if (e.tipo === 'flecha') return { ...c, tipo: 'flecha', x2: num(e.x2, -W, 2 * W, 'Sitio'), y2: num(e.y2, -H, 2 * H, 'Sitio'), ...trazo() };
    if (e.tipo === 'marco') return { ...c, tipo: 'marco', forma: e.forma === 'circulo' ? 'circulo' : 'rectangulo', ...caja(), ...trazo() };
    if (e.tipo === 'imagen' && typeof e.archivo === 'string' && /^[\w-]+\.(png|jpe?g|webp)$/i.test(e.archivo) && fs.existsSync(path.join(s.d, 'imagenes', e.archivo))) return { ...c, ...giro, tipo: 'imagen', archivo: e.archivo, ...caja(), ...siHay(e, 'opacidad', (v) => num(v, 0.05, 1, 'Opacidad')) };
    throw new Error('Un elemento añadido no es válido');
  });
  return r;
}

/** Guarda el montaje de un formato. «rev» es la que se leyó: si otra ventana guardó antes, no se pisa. */
export function guardar(id: string, x: { rev: number; formato: Formato; montaje: unknown }): { rev: number } {
  const s = abierto(id), b = s.formatos.includes(x.formato) ? baseDe(s, x.formato) : null, m = montajes(s);
  if (!b) throw new Error('Ese formato no se puede editar');
  if ((m.rev ?? 0) !== x.rev) throw new Error('Este vídeo se ha editado en otra ventana. Recarga la página para ver esos cambios.');
  const rev = x.rev + 1;
  escribirJson(path.join(s.d, 'montaje.json'), { ...m, [x.formato]: validar(s, b, x.montaje ?? {}), rev });
  return { rev };
}

// ---------- trabajos del motor ----------
/** Órdenes del motor una detrás de otra, con el proyecto reservado. No espera: la interfaz mira «tarea» y «fallo». */
function trabajar(id: string, que: string, ordenes: string[], fin?: { mal?: () => void; bien?: () => void }) {
  const s = sitio(id);
  const soltar = motor.reservar(id);
  fallos.delete(id);
  tareas.set(id, { que, texto: '' });
  void (async () => {
    try {
      for (const o of ordenes) {
        const r = await encolar({ nombre: `editor ${que}`, comando: o.startsWith('node ') ? o : `python motor/motor.py ${o}`, cwd: s.t, recurso: /^(render|retocar)/.test(o) ? 'gpu' : 'cpu', proyectoId: id, fase: 'prueba', carpetaLogs: motor.rutas(s.p).logs,
          onLinea: (l) => { const t = tareas.get(id); if (t && /fotogramas/.test(l)) t.texto = l.slice(0, 100); } });
        if (!r.ok) throw new Error(r.cancelado ? 'Cancelado' : r.resumen.replace(/^[\s\S]*?ERROR: /, ''));
      }
      fin?.bien?.();
    } catch (e) {
      try { fin?.mal?.(); } finally { fallos.set(id, e instanceof Error ? e.message : String(e)); }
    } finally { tareas.delete(id); soltar(); emitir(id, 'prueba', 'edicion', {}); }
  })();
}
const formatoDe = (s: Sitio, f: unknown): Formato => { if (!s.formatos.includes(f as Formato)) throw new Error('Ese formato no está en este vídeo'); return f as Formato; };

/** Aplica el montaje a la prueba (o solo a su sonido, para oírlo en el editor). */
export function montar(id: string, x: { formato: Formato; soloSonido?: boolean }) {
  const s = abierto(id), f = formatoDe(s, x.formato);
  trabajar(id, x.soloSonido ? 'sonido' : 'montar', [`montar --formato ${f}${x.soloSonido ? ' --solo-sonido' : ''}`]);
}

/** Proyectos de antes del editor: copia el motor nuevo y repite la prueba en baja, sin IA. */
export function actualizar(id: string) {
  if (situacion(id) === 'cerrado') motor.reabrirPrueba(id);
  if (situacion(id) !== 'viejo') return;
  const s = sitio(id);
  if (motor.trabajando(id)) throw new Error('El proyecto está trabajando: espera a que termine');
  // Sobre un vídeo ya montado no hay nada que repetir: se parte el que hay.
  if (s.e!.editor) return trabajar(id, 'preparar', [`${motor.comandosDe(s.e!.fases.prueba, leerOpciones(s.p.opciones)).find((c) => c.includes('editor.mjs incorporar'))!.replaceAll('{estilo}', `"${s.e!.dir}"`)} --obligatorio`]);
  fs.cpSync(PLANTILLA, path.join(s.t, 'motor'), { recursive: true });
  motor.lanzarEdicion(id, [...(s.e!.preparar ?? []), ...motor.comandosDe(s.e!.fases.prueba, leerOpciones(s.p.opciones))]);
}

// ---------- página de la capa: el mismo código que pinta el vídeo final ----------
/** «remota»: para la web, que tiene sus propias copias de las fuentes y del código (apps/nube, /capa/) y no ejecuta nada que llegue de aquí. */
export async function paginaDeCapa(id: string, f: string, remota = false): Promise<string> {
  const s = sitio(id), web = `/api/proyectos/${encodeURIComponent(id)}/edicion/web`;
  const { paginaCapa } = await import('file://' + path.join(ESTILOS_DIR, '_comun/biblioteca/web/pagina.mjs').replaceAll('\\', '/')) as { paginaCapa: (f: string, fuentes: string, web: string) => string };
  if (remota) {
    const css = path.join(s.t, 'motor/web/estilo.css'), suyo = fs.existsSync(css) ? fs.readFileSync(css, 'utf8').replaceAll('<', '') : '';
    return `${paginaCapa(formatoDe(s, f), path.join(s.t, 'motor/web/fuentes'), '/capa').replace('<link rel="stylesheet" href="/capa/estilo.css">', () => `<style>${suyo}</style>`)}<meta name="color-scheme" content="light"><script type="module" src="/capa/editor.js"></script>`;
  }
  return `${paginaCapa(formatoDe(s, f), path.join(s.t, 'motor/web/fuentes'), web)}<meta name="color-scheme" content="light"><script type="module" src="${web}/editor.js"></script>`;
}
/** El código sale de la biblioteca de Umbra, nunca del proyecto: ahí escribe la IA. Del proyecto, solo su aspecto y sus fuentes. */
export function archivoWeb(id: string, rel: string): string | null {
  if (rel === 'capa.js' || rel === 'editor.js') return path.join(ESTILOS_DIR, '_comun/biblioteca/web', rel);
  const base = path.join(sitio(id).t, 'motor/web'), f = path.resolve(base, rel);
  return f.startsWith(base + path.sep) && /\.(css|woff2)$/.test(f) && fs.existsSync(f) ? f : null;
}

// ---------- sonidos e imágenes ----------
export interface Sonido { id: string; titulo: string; dura: number; tipo: 'musica' | 'efecto'; grupo: string; ruta?: string }
const EXT_SONIDO = /^\.(mp3|wav|ogg|m4a|flac|aac)$/i;
const catalogo = (s: Sitio) => leerJson<Sonido[]>(path.join(s.t, 'motor/catalogo.json'), []);
export function sonidos(id: string): Omit<Sonido, 'ruta'>[] {
  const s = sitio(id), dir = path.join(s.d, 'sonidos');
  const suyos = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => EXT_SONIDO.test(path.extname(f))).map((f) => ({ id: `propio:${f}`, titulo: f.replace(/^[0-9a-f]{8}-/, '').replace(/\.\w+$/, ''), dura: 0, tipo: 'efecto' as const, grupo: 'Subidos por ti' })) : [];
  return [...suyos, ...catalogo(s).map(({ ruta: _, ...x }) => x)];
}
function rutaSonido(s: Sitio, id: string): string | null {
  if (id.startsWith('propio:')) { const f = path.join(s.d, 'sonidos', path.basename(id.slice(7))); return EXT_SONIDO.test(path.extname(f)) && fs.existsSync(f) ? f : null; }
  // El catálogo está en la carpeta de la IA: solo sonidos, y de este PC.
  const c = catalogo(s).find((x) => x.id === id)?.ruta;
  if (typeof c !== 'string' || !EXT_SONIDO.test(path.extname(c)) || rutaDeRed(c)) return null;
  const f = path.resolve(s.t, c);
  return fs.existsSync(f) ? f : null;
}
export const archivoSonido = (id: string, sonido: string) => rutaSonido(sitio(id), sonido);

const limpio = (n: string) => path.parse(n).name.normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 50) || 'sonido';
export async function subirSonido(id: string, nombre: string, cuerpo: ReadableStream<Uint8Array>): Promise<{ id: string }> {
  const s = abierto(id), ext = path.extname(nombre).toLowerCase();
  if (!EXT_SONIDO.test(ext)) throw new Error('Usa un sonido MP3, WAV, OGG, M4A, AAC o FLAC');
  const dir = path.join(s.d, 'sonidos'), archivo = `${nuevoId()}-${limpio(nombre)}${ext}`, destino = path.join(dir, archivo);
  fs.mkdirSync(dir, { recursive: true });
  const { Readable, Transform } = await import('node:stream'), { pipeline } = await import('node:stream/promises');
  let total = 0;
  const tope = new Transform({ transform(t, _c, sigue) { total += t.length; sigue(total > 60e6 ? new Error('El sonido pesa más de 60 MB') : null, t); } });
  try {
    await pipeline(Readable.fromWeb(cuerpo as any), tope, fs.createWriteStream(destino));
    const r = await encolar({ nombre: 'editor sonido', comando: ['ffmpeg', '-v', 'error', '-nostdin', '-i', destino, '-map', '0:a:0', '-t', '30', '-f', 'null', '-'], cwd: s.t, proyectoId: id, fase: 'prueba', carpetaLogs: motor.rutas(s.p).logs });
    if (!r.ok) throw new Error('No se puede leer ese sonido');
  } catch (e) { fs.rmSync(destino, { force: true }); throw e; }
  return { id: `propio:${archivo}` };
}
export async function subirImagen(id: string, nombre: string, cuerpo: ReadableStream<Uint8Array>): Promise<{ archivo: string }> {
  const s = abierto(id), dir = path.join(s.d, 'imagenes'), tmp = path.join(s.d, `sube-${nuevoId()}`);
  try {
    const f = await recibirImagen(nombre, cuerpo, tmp), archivo = `${nuevoId()}${path.extname(f)}`;
    const r = await encolar({ nombre: 'editor imagen', comando: ['ffmpeg', '-v', 'error', '-nostdin', '-xerror', '-i', f, '-frames:v', '1', '-f', 'null', '-'], cwd: s.t, proyectoId: id, fase: 'prueba', carpetaLogs: motor.rutas(s.p).logs });
    if (!r.ok) throw new Error('No se puede leer esa imagen');
    fs.mkdirSync(dir, { recursive: true });
    fs.renameSync(f, path.join(dir, archivo));
    return { archivo };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---------- pedir cambios a la IA ----------
export function anotar(id: string, x: { formato: Formato; desde: number; hasta: number; texto: string; zona?: Nota['zona']; imagen?: string; reemplaza?: string }): Nota {
  const s = abierto(id), f = formatoDe(s, x.formato), b = baseDe(s, f)!, notas = notasDe(s), [W, H] = f === 'horizontal' ? [1920, 1080] : [1080, 1920];
  const t = texto(x.texto, 2000).trim();
  if (!t) throw new Error('Escribe qué quieres cambiar');
  if (!puedeIA(s)) throw new Error('En este estilo no hay escenas que la IA pueda redibujar');
  const n: Nota = { id: nuevoId(), formato: f, desde: num(x.desde, 0, b.duracion, 'Tiempo'), hasta: num(x.hasta, 0, b.duracion, 'Tiempo'), texto: t, estado: 'pendiente' };
  if (n.hasta - n.desde < 0.03) throw new Error('Elige un trozo del vídeo');
  if (x.zona) n.zona = { x: Math.round(num(x.zona.x, 0, W, 'Zona')), y: Math.round(num(x.zona.y, 0, H, 'Zona')), w: Math.round(num(x.zona.w, 0, W, 'Zona')), h: Math.round(num(x.zona.h, 0, H, 'Zona')) };
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(x.imagen ?? '');
  if (m) {
    if (m[1].length > 6e6) throw new Error('La imagen de la nota pesa demasiado');
    n.imagen = `edicion/notas/${n.id}.jpg`;
    fs.mkdirSync(path.join(s.d, 'notas'), { recursive: true });
    fs.writeFileSync(path.join(s.t, n.imagen), Buffer.from(m[1], 'base64'));
  }
  guardarNotas(s, [...notas, n]);
  return n;
}
export function borrarNota(id: string, nota: string) {
  const s = abierto(id), notas = notasDe(s), n = notas.find((x) => x.id === nota);
  if (n?.estado !== 'pendiente') throw new Error('Esa nota ya no se puede borrar');
  if (n.imagen) fs.rmSync(path.join(s.t, n.imagen), { force: true });
  guardarNotas(s, notas.filter((x) => x !== n));
}

const puedeIA = (s: Sitio) => !s.e!.editor || !!s.e!.editor.remotion;
const CODIGO = /\.(js|py|json|md)$/;
/** Lo que la IA puede cambiar de un vídeo: el código, los datos sueltos y los tiempos de la voz. */
const copiaCodigo = (de: string, a: string, dirs: string[] = []) => {
  for (const d of dirs) if (fs.existsSync(path.join(de, d))) fs.cpSync(path.join(de, d), path.join(a, d), { recursive: true, filter: (f) => !/node_modules|__pycache__/.test(f) && (fs.statSync(f).isDirectory() || /\.([cm]?[jt]sx?|py|json|css|md)$/.test(f)) });
  for (const f of ['voz/tiempos_horizontal.json', 'voz/tiempos_vertical.json', 'voz/voz_horizontal.wav', 'voz/voz_vertical.wav', 'material/fuentes.json']) if (fs.existsSync(path.join(de, f))) { fs.mkdirSync(path.dirname(path.join(a, f)), { recursive: true }); fs.copyFileSync(path.join(de, f), path.join(a, f)); }
  fs.mkdirSync(a, { recursive: true }); for (const f of fs.readdirSync(de)) if (CODIGO.test(f) && f !== 'umbra_opciones.json' && fs.statSync(path.join(de, f)).isFile()) fs.copyFileSync(path.join(de, f), path.join(a, f)); };
const seg = (t: number) => t.toFixed(2);

function peticion(s: Sitio, notas: Nota[]): string {
  const una = (n: Nota, i: number) => {
    const b = baseDe(s, n.formato)!, dicho = b.lineas.flatMap((l, k) => (l.inicio < n.hasta && l.fin > n.desde ? [`${k} «${l.texto}»`] : []));
    return `### Cambio ${i + 1} · ${n.formato} · segundos ${seg(n.desde)}–${seg(n.hasta)}
${n.imagen ? `- Fotograma con la marca de la persona (en rojo; no es parte del vídeo): \`${n.imagen}\`. Míralo primero.\n` : ''}${n.zona ? `- Zona señalada, en un lienzo de ${n.formato === 'horizontal' ? '1920×1080' : '1080×1920'}: x ${n.zona.x}–${n.zona.x + n.zona.w}, y ${n.zona.y}–${n.zona.y + n.zona.h}.\n` : ''}${dicho.length ? `- Suena la línea ${dicho.join(', ')}.\n` : ''}${n.deshace ? '- Es para deshacer un cambio anterior: el código de antes está en `edicion/antes/`. Copia de ahí solo lo que afecta a estos segundos.\n' : ''}- Lo que pide: ${n.texto}`;
  };
  return `La persona ha señalado estos cambios en el editor, sobre el vídeo de prueba.

${notas.map(una).join('\n\n')}

### Cómo hacerlo
- Cambia solo el código de las escenas y solo lo que se ve en esos segundos. Todo lo demás tiene que salir idéntico: la plataforma compara el resto del vídeo con el de antes.
- Si algo compartido con otros segundos (una función, un color, un tamaño) tiene que cambiar, hazlo depender del tiempo o usa una variante nueva.
- No toques ${s.e!.editor ? 'el guion ni su duración' : '\`guion.json\`'}, la voz ni ${s.e!.editor ? 'las carpetas \`motor/\` y' : 'la carpeta'} \`edicion/\`, salvo para leer las imágenes. ${s.e!.editor ? 'La música, los cortes' : 'Los subtítulos, la música'} y lo añadido encima los lleva el editor.
- Compruébalo con ${s.e!.editor ? `la orden de fotogramas que dan las instrucciones de esta fase (fotograma = segundo × ${baseDe(s, notas[0].formato)!.fps})` : '\`python motor/motor.py hoja --formato … --t …\`'} en esos segundos. No renderices: la plataforma rehace solo esos trozos.
- Si un cambio no se puede hacer, dilo en la respuesta final y haz los demás.`;
}

/** Manda juntos los cambios pendientes. Antes guarda el código y la imagen de ahora, para poder comparar y volver. */
export function aplicar(id: string) {
  const s = abierto(id), notas = notasDe(s), van = notas.filter((n) => n.estado === 'pendiente' && s.formatos.includes(n.formato));
  if (!van.length) throw new Error('No hay cambios que aplicar');
  if (motor.trabajando(id)) throw new Error('El proyecto está trabajando: espera un momento');
  if (!puedeIA(s)) throw new Error('En este estilo no hay escenas que la IA pueda redibujar');
  const texto = peticion(s, van);
  fs.rmSync(path.join(s.d, 'antes'), { recursive: true, force: true });
  copiaCodigo(s.t, path.join(s.d, 'antes'), s.e!.editor?.codigo);
  for (const f of s.formatos) for (const x of ['antes', 'antes.mp4', 'cambios.json']) fs.rmSync(path.join(s.out(f), x), { recursive: true, force: true });
  const ordenes = s.formatos.map((f) => `python motor/motor.py retocar --formato ${f} --comparar --rangos ${van.filter((n) => n.formato === f).map((n) => `${seg(n.desde)}-${seg(n.hasta)}`).join(',') || 'nada'}`);
  fallos.delete(id);
  motor.lanzarEdicion(id, ordenes, texto);
  escribirJson(path.join(s.d, 'tanda.json'), van.map((n) => n.id));
  guardarNotas(s, notas.map((n) => (n.estado === 'hecha' ? { ...n, estado: 'aceptada' } : van.includes(n) ? { ...n, estado: 'enviada' } : n)));
}

/** Tras ver el antes y el después: quedarse con el cambio o volver. */
export function resolver(id: string, nota: string, que: 'aceptar' | 'volver'): { pendiente: boolean } {
  const s = abierto(id), notas = notasDe(s), n = notas.find((x) => x.id === nota);
  if (n?.estado !== 'hecha') throw new Error('Ese cambio todavía no está hecho');
  if (que === 'aceptar') { n.estado = 'aceptada'; guardarNotas(s, notas); return { pendiente: false }; }
  // Si fue el único cambio de la tanda, se vuelve exactamente a lo de antes. Si había más, comparten código: lo separa la IA en la siguiente tanda.
  const tanda = leerJson<string[]>(path.join(s.d, 'tanda.json'), []);
  if (tanda.length === 1 && tanda[0] === n.id) { volverAntes(id); return { pendiente: false }; }
  n.estado = 'aceptada';
  guardarNotas(s, [...notas, { id: nuevoId(), formato: n.formato, desde: n.desde, hasta: n.hasta, zona: n.zona, texto: `Deshaz este cambio y deja esos segundos como estaban: «${n.texto}»`, estado: 'pendiente', deshace: n.id }]);
  return { pendiente: true };
}

/** Deshace la última tanda entera: código e imagen, sin IA. */
export function volverAntes(id: string) {
  const s = abierto(id), antes = path.join(s.d, 'antes');
  if (!fs.existsSync(antes)) throw new Error('No hay nada que deshacer');
  const ahora = path.join(s.d, 'ahora');
  if (motor.trabajando(id)) throw new Error('El proyecto está trabajando: espera un momento');
  fs.rmSync(ahora, { recursive: true, force: true });
  const dirs = s.e!.editor?.codigo;
  copiaCodigo(s.t, ahora, dirs);
  copiaCodigo(antes, s.t, dirs);
  trabajar(id, 'volver', s.formatos.map((f) => `volver --formato ${f}`), {
    mal: () => copiaCodigo(ahora, s.t, dirs),
    bien: () => {
      motor.darPorBuena(id); // si la IA falló a medias, la prueba vuelve a esperar la aprobación
      guardarNotas(s, notasDe(s).map((n) => (n.estado === 'hecha' ? { ...n, estado: 'aceptada' } : n.estado === 'enviada' ? { ...n, estado: 'pendiente' } : n))); 
      fs.rmSync(antes, { recursive: true, force: true });
      fs.rmSync(ahora, { recursive: true, force: true });
    },
  });
}
/** La IA cambió también otros segundos y la persona lo acepta: se rehacen. */
export function aceptarFuera(id: string) {
  const s = abierto(id), ordenes = s.formatos.flatMap((f) => { const k = leerJson<{ fuera: number[] }>(path.join(s.out(f), 'cambios.json'), { fuera: [] }).fuera, b = baseDe(s, f)!; return k.length ? [`retocar --formato ${f} --comparar --rangos ${k.map((x) => `${x * b.paso}-${Math.min(b.duracion, (x + 1) * b.paso).toFixed(3)}`).join(',')}`] : []; });
  if (!ordenes.length) throw new Error('No hay nada más que rehacer');
  trabajar(id, 'fuera', ordenes);
}

// ---------- cambiar lo que dice una frase ----------
/** Lleva los segundos del montaje a los tiempos nuevos de la voz: cada frase estira o encoge lo suyo. */
export function remapear(m: Montaje, a: Base, b: Base, cambiada: number): Montaje {
  const p = [[0, 0], ...a.lineas.flatMap((l, i) => [[l.inicio, b.lineas[i].inicio], [l.fin, b.lineas[i].fin]]), [a.duracion, b.duracion]];
  const t = (x: number) => { const i = Math.max(1, p.findIndex((q) => q[0] >= x)), [x0, y0] = p[i - 1], [x1, y1] = p[i] ?? p.at(-1)!; return Math.min(b.duracion, Math.max(0, x1 > x0 ? y0 + ((x - x0) / (x1 - x0)) * (y1 - y0) : y1)); };
  const linea = (base: Base, i: number) => { const x = base.subtitulos[i], k = base.lineas.findIndex((l, j) => x.inicio >= l.inicio - 0.01 && x.inicio < (base.lineas[j + 1]?.inicio ?? Infinity)); return { k, n: i - base.subtitulos.findIndex((y) => y.inicio >= base.lineas[k].inicio - 0.01) }; };
  const r: Montaje = { ...m, huella: b.huella };
  if (m.clips) r.clips = m.clips.map(([x, y]) => [t(x), t(y)]);
  if (m.encima) r.encima = m.encima.map((e) => ({ ...e, inicio: t(e.inicio), fin: Math.max(t(e.inicio) + 0.1, t(e.fin)) }));
  if (m.efectos) {
    // Los efectos de la escena siguen a la voz solos: su cambio se busca por orden.
    const c: NonNullable<Montaje['efectos']>['cambios'] = {};
    a.efectos.forEach(([x, id], i) => { const v = m.efectos!.cambios?.[`${x.toFixed(3)}|${id}`], y = b.efectos[i]; if (v && y?.[1] === id) c[`${y[0].toFixed(3)}|${id}`] = v.t === undefined ? v : { ...v, t: t(v.t) }; });
    r.efectos = { cambios: c, nuevos: m.efectos.nuevos?.map((e) => ({ ...e, t: t(e.t) })) };
  }
  if (m.subtitulos) {
    const suyos = new Map(m.subtitulos.filter((x) => x.i !== undefined).map((x) => [x.i!, x])), viejos = a.subtitulos.map((x, i) => ({ x, i, ...linea(a, i) }));
    r.subtitulos = [...b.subtitulos.flatMap((x, i) => {
      const { k, n } = linea(b, i), v = viejos.find((y) => y.k === k && y.n === n);
      if (k === cambiada || !v || v.x.texto !== x.texto) return [{ ...x, i }];
      const s = suyos.get(v.i);
      if (!s) return [];
      const movido = Math.abs(s.inicio - v.x.inicio) > 0.001 || Math.abs(s.fin - v.x.fin) > 0.001;
      return [{ ...x, i, ...(s.texto !== v.x.texto && { texto: s.texto, tiempos: undefined }), ...(s.estilo && { estilo: s.estilo }), ...(movido && { inicio: t(s.inicio), fin: t(s.fin) }) }];
    }), ...m.subtitulos.filter((x) => x.i === undefined).map((x) => ({ ...x, inicio: t(x.inicio), fin: t(x.fin) }))].sort((x, y) => x.inicio - y.inicio);
  }
  return r;
}

/** Cambia el texto que dice una frase: voz nueva y prueba entera otra vez, porque los tiempos se mueven. Sin IA. */
export function decir(id: string, x: { formato: Formato; linea: number; texto: string }) {
  const s = abierto(id), f = formatoDe(s, x.formato), b = baseDe(s, f)!, t = texto(x.texto, 600).trim(), g = leerJson<any>(path.join(s.t, 'guion.json'), null);
  if (!t) throw new Error('Escribe lo que tiene que decir');
  if (!g?.[f]?.lineas?.[x.linea]) throw new Error('Esa frase no existe');
  if (motor.trabajando(id)) throw new Error('El proyecto está trabajando: espera un momento');
  const copia = path.join(s.d, 'voz-antes');
  fs.rmSync(copia, { recursive: true, force: true });
  fs.mkdirSync(copia, { recursive: true });
  for (const o of fs.readdirSync(path.join(s.t, 'voz'))) if (/^(tiempos|voz)_/.test(o)) fs.copyFileSync(path.join(s.t, 'voz', o), path.join(copia, o));
  for (const o of ['guion.json', 'guion_para_aprobar.md']) if (fs.existsSync(path.join(s.t, o))) fs.copyFileSync(path.join(s.t, o), path.join(copia, o));
  g[f].lineas[x.linea].texto = t;
  fs.writeFileSync(path.join(s.t, 'guion.json'), JSON.stringify(g, null, 2));
  trabajar(id, 'voz', ['voz', `render --formato ${f} --calidad baja`], {
    mal: () => { for (const o of fs.readdirSync(copia)) fs.copyFileSync(path.join(copia, o), path.join(s.t, /^(tiempos|voz)_/.test(o) ? 'voz' : '.', o)); },
    bien: () => {
      const m = montajes(s), nueva = baseDe(s, f)!;
      if (m[f]?.huella === b.huella) escribirJson(path.join(s.d, 'montaje.json'), { ...m, [f]: remapear(m[f]!, b, nueva, x.linea), rev: (m.rev ?? 0) + 1 });
      fs.rmSync(copia, { recursive: true, force: true });
    },
  });
}
