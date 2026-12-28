// Datos del editor. Los tiempos son segundos del original (cada clip se lleva los suyos); los de la música, del vídeo ya montado.
// El formato lo valida apps/server/src/proyectos/edicion.ts y lo aplica motor/montaje.py.
export type Formato = 'horizontal' | 'vertical';
export interface EstiloSub { dx?: number; dy?: number; escala?: number; color?: string; fondo?: string }
export interface Subtitulo { i?: number; inicio: number; fin: number; texto: string; destacar?: string[]; tiempos?: number[]; estilo?: EstiloSub }
export interface Elemento {
  id: string; tipo: 'texto' | 'flecha' | 'marco' | 'imagen'; inicio: number; fin: number; x: number; y: number; w?: number; h?: number; x2?: number; y2?: number;
  texto?: string; tam?: number; color?: string; fondo?: string; negrita?: boolean; giro?: number; opacidad?: number; grosor?: number; forma?: 'rectangulo' | 'circulo'; archivo?: string;
}
export type Pieza = [inicio: number, fin: number | null, id: string, volumen: number];
export interface CambioEfecto { t?: number; vol?: number; quitar?: boolean }
export interface Montaje {
  huella: string; clips?: Clip[]; subtitulos?: Subtitulo[]; estiloSub?: EstiloSub; voz?: { vol: number; lineas?: Record<string, number> }; musica?: Pieza[];
  efectos?: { cambios?: Record<string, CambioEfecto>; nuevos?: { id: string; t: number; sonido: string; vol: number }[] }; encima?: Elemento[];
}
export type Clip = [de: number, a: number];
export interface Linea { texto: string; inicio: number; fin: number }
export interface Base {
  formato: Formato; fps: number; n: number; duracion: number; tam: [number, number]; paso: number; separables: boolean; con_subtitulos: boolean; huella: string; narrado: boolean;
  musica: Pieza[]; efectos: [number, string, number][]; lineas: Linea[]; subtitulos: Subtitulo[];
  /** El vídeo llega ya montado: su voz y su música son un solo sonido. «cortes» e «ia» en false: este estilo no los admite. */
  externo?: boolean; cortes?: false; ia?: false;
}
export interface Zona { x: number; y: number; w: number; h: number }
export interface Nota { id: string; formato: Formato; desde: number; hasta: number; texto: string; zona?: Zona; imagen?: string; estado: 'pendiente' | 'enviada' | 'hecha'; deshace?: string }
export interface DatosFormato { formato: Formato; base: Base; montaje: Montaje; /** La prueba todavía no lleva lo último que se guardó. */ porAplicar: boolean; fuera: number[]; hayAntes: boolean; version: { imagen: number; sonido: number; voz: number; antes: number } }
export interface Edicion {
  id: string; titulo: string; situacion: 'listo' | 'viejo' | 'sin_prueba' | 'cerrado' | 'no'; fase?: { estado: string; mensaje: string | null }; ia: string; trabajando: boolean;
  tarea: { que: string; texto: string } | null; fallo: string | null; avisos: string[]; rev: number; formatos: DatosFormato[]; notas: Nota[];
}
export interface Sonido { id: string; titulo: string; dura: number; tipo: 'musica' | 'efecto'; grupo: string }

/** Lo que está elegido en las pistas. */
export type Eleccion = { que: 'sub' | 'clip' | 'voz' | 'musica'; n: number } | { que: 'efecto' | 'encima'; id: string } | null;
export const misma = (a: Eleccion, b: Eleccion) => JSON.stringify(a) === JSON.stringify(b);

export const LIENZO: Record<Formato, [number, number]> = { horizontal: [1920, 1080], vertical: [1080, 1920] };
export const nuevoId = () => Math.random().toString(36).slice(2, 10);
export const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Al fotograma más cercano. */
export const cuadro = (t: number, fps: number) => Math.round(t * fps) / fps;
export function reloj(t: number, decimas = true) {
  const s = Math.max(0, t), m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${decimas ? r.toFixed(1).padStart(4, '0') : String(Math.floor(r)).padStart(2, '0')}`;
}

// ---------- clips ----------
export const clipsDe = (m: Montaje, b: Base): Clip[] => (m.clips?.length ? m.clips : [[0, b.duracion]]);
export const duracionDe = (c: Clip[]) => c.reduce((s, [a, z]) => s + z - a, 0);
/** Dónde cae un trozo del original en el vídeo montado: uno por cada clip que lo enseña. */
export function salida(clips: Clip[], ini: number, fin: number): { a: number; b: number; de: number }[] {
  const r = []; let o = 0;
  for (const [a, z] of clips) {
    const x = Math.max(ini, a), y = Math.min(fin, z);
    if (y > x + 1e-6) r.push({ a: o + x - a, b: o + y - a, de: x });
    o += z - a;
  }
  return r;
}
/** Segundo del original que se ve en un segundo del vídeo montado, y en qué clip. */
export function enOriginal(clips: Clip[], t: number): { s: number; n: number; inicio: number } {
  let o = 0;
  for (let n = 0; n < clips.length; n++) {
    const [a, z] = clips[n], d = z - a;
    if (t < o + d - 1e-6 || n === clips.length - 1) return { s: Math.min(z - 1e-3, a + Math.max(0, t - o)), n, inicio: o };
    o += d;
  }
  return { s: 0, n: 0, inicio: 0 };
}
/** Segundo del vídeo montado donde se ve uno del original (o null si está cortado). */
export const enMontado = (clips: Clip[], s: number) => salida(clips, s, s + 0.02)[0]?.a ?? null;

// ---------- subtítulos ----------
export const subsDe = (m: Montaje, b: Base): Subtitulo[] => m.subtitulos ?? b.subtitulos.map((s, i) => ({ ...s, i }));
export const conAspecto = (m: Montaje, s: Subtitulo): Subtitulo => ({ ...s, estilo: { ...m.estiloSub, ...s.estilo } });
export const cambiarSub = (m: Montaje, b: Base, n: number, x: Partial<Subtitulo>): Montaje =>
  ({ ...m, subtitulos: subsDe(m, b).map((s, i) => (i !== n ? s : { ...s, ...x, ...(x.texto !== undefined && x.texto !== s.texto && { tiempos: undefined }) })) });
/** Aspecto de uno o de todos. En «todos», lo que cada uno tuviera propio en eso mismo se quita. */
export function aspecto(m: Montaje, b: Base, n: number, x: EstiloSub, todos: boolean): Montaje {
  if (!todos) return cambiarSub(m, b, n, { estilo: { ...subsDe(m, b)[n].estilo, ...x } });
  const quitar = Object.keys(x) as (keyof EstiloSub)[];
  return { ...m, estiloSub: { ...m.estiloSub, ...x }, ...(m.subtitulos && { subtitulos: m.subtitulos.map((s) => (s.estilo ? { ...s, estilo: Object.fromEntries(Object.entries(s.estilo).filter(([k]) => !quitar.includes(k as keyof EstiloSub))) } : s)) }) };
}

// ---------- sonidos ----------
export interface Efecto { id: string; t: number; sonido: string; vol: number; suyo: boolean }
/** Los de la escena, con lo que la persona les cambió, y los añadidos. */
export function efectosDe(m: Montaje, b: Base): Efecto[] {
  const c = m.efectos?.cambios ?? {};
  return [
    ...b.efectos.flatMap(([t, sonido, vol]) => { const id = `${t.toFixed(3)}|${sonido}`, x = c[id]; return x?.quitar ? [] : [{ id, t: x?.t ?? t, sonido, vol: x?.vol ?? vol, suyo: false }]; }),
    ...(m.efectos?.nuevos ?? []).map((n) => ({ ...n, suyo: true })),
  ];
}
export const musicaDe = (m: Montaje, b: Base): Pieza[] => m.musica ?? b.musica.map(([a, z, id, v]) => [a, z !== null && z < b.duracion - 0.1 ? z : null, id, v]);
/** Lo que se oye: si cambia, hay que volver a mezclar. */
export const firmaSonido = (m: Montaje) => JSON.stringify([m.clips, m.voz, m.musica, m.efectos]);
export const nombreSonido = (id: string, lista: Sonido[]) => lista.find((x) => x.id === id)?.titulo ?? id.replace(/^propio:[0-9a-f]{8}-/, '').replace(/^bgm-/, '');
