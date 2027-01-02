import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { api, postJson } from './api';
import type { Clon } from './tipos';

// Lo que cambia entre el PC y la web o el celular. Las pantallas son las mismas: apps/nube pone su propia
// versión de este archivo, de api.ts y de sonido.ts (ver su vite.config.ts).
export const EN_PC: boolean = true;
/** Cada cuánto se refrescan las listas, en milisegundos. */
export const REFRESCO = 2500;
/** Prepara la imagen elegida antes de mandarla. */
export const prepararImagen = async (f: File): Promise<Blob> => f;
/** Cada cuánto se mira una tarea en marcha. */
export const RITMO = 1500;
/** Lo último que se supo de una consulta, para pintar al instante. En el PC no hace falta: responde enseguida. */
export const copia = <T,>(_ruta: string): T | null => null;
export const urlMini = (tipo: 'estilos' | 'grupos', id: string) => `/api/${tipo}/${encodeURIComponent(id)}/miniatura`;
/** Lo escribe la IA a partir de textos de internet: se limpia antes de mostrarlo. */
export const aHtml = (texto: string) => DOMPurify.sanitize(marked.parse(texto, { async: false }), { FORBID_TAGS: ['img', 'style', 'form', 'input', 'video', 'audio'], FORBID_ATTR: ['style', 'class', 'id'] });
/** Crea el vídeo y devuelve la página donde se sigue. */
export const crearVideo = async (datos: object) => `#/p/${(await postJson<{ id: string }>('/api/proyectos', datos)).id}`;

/** Guarda un archivo de Umbra en este aparato. */
export const descargar = async (ruta: string) => { const a = document.createElement('a'); a.href = ruta; a.download = ''; document.body.append(a); a.click(); a.remove(); };
/** La Oficina en directo. Devuelve cómo dejar de mirar. */
export function seguirOficina(oir: (texto: string) => void, corte: () => void) {
  const sse = new EventSource('/api/oficina/directo');
  sse.onmessage = (m) => oir(m.data as string); sse.onerror = corte;
  return () => sse.close();
}

// ---- Voces clonadas
export const clonarVoz = (b: Blob) => api<Clon>('/api/clones/grabacion', { method: 'POST', body: b });
export const decirVoz = (id: string, d: { texto: string; idioma: string }) => postJson<{ archivo: string }>(`/api/clones/${id}/decir`, d);
/** Dirección de un audio (vacía mientras llega). */
export const useAudio = (ruta: string) => ({ url: ruta, error: '' });

// ---- Editor
const deProyecto = (id: string) => `/api/proyectos/${encodeURIComponent(id)}`;
/** Cada cuánto se mira un trabajo del editor. */
export const RITMO_EDITOR = 1000;
/** Dirección de un archivo que usa el editor (vacía mientras llega). «v»: su versión. «entero»: se descarga antes de usarlo. */
export const useMedio = (id: string, ruta: string | null, v: number, _entero = true) => (ruta ? `${deProyecto(id)}/archivo?ruta=${encodeURIComponent(ruta)}&v=${v}` : '');
/** Las imágenes que se han puesto encima del vídeo. */
export const useImagenes = (id: string, _archivos: string[]) => (a: string) => `${deProyecto(id)}/archivo?ruta=edicion/imagenes/${a}`;
/** Avisa cuando el proyecto cambia. Devuelve cómo dejar de escuchar. */
export function escucharProyecto(id: string, f: () => void) {
  const es = new EventSource(`${deProyecto(id)}/eventos`);
  es.addEventListener('evento', (e) => { if (['edicion', 'fase'].includes((JSON.parse((e as MessageEvent).data) as { tipo: string }).tipo)) f(); });
  return () => es.close();
}
const subir = <T,>(ruta: string, f: File) => api<T>(ruta, { method: 'PUT', body: f, headers: { 'x-nombre': encodeURIComponent(f.name) } });
export const subirSonido = (id: string, f: File) => subir<{ id: string }>(`${deProyecto(id)}/edicion/sonidos`, f);
export async function subirImagen(id: string, f: File): Promise<{ archivo: string; w: number; h: number }> {
  const { archivo } = await subir<{ archivo: string }>(`${deProyecto(id)}/edicion/imagenes`, f), i = new Image();
  i.src = `${deProyecto(id)}/archivo?ruta=edicion/imagenes/${archivo}`; await i.decode();
  return { archivo, w: i.naturalWidth, h: i.naturalHeight };
}
/** Dirección para escuchar un sonido del catálogo. */
export const muestraSonido = async (id: string, sonido: string) => `${deProyecto(id)}/edicion/sonido?id=${encodeURIComponent(sonido)}`;
