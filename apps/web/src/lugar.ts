import { marked } from 'marked';
import { postJson } from './api';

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
/** Texto de la IA, listo para pintarlo. */
export const aHtml = (texto: string) => marked.parse(texto, { async: false });
/** Crea el vídeo y devuelve la página donde se sigue. */
export const crearVideo = async (datos: object) => `#/p/${(await postJson<{ id: string }>('/api/proyectos', datos)).id}`;
