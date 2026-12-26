// Lo que cambia entre el PC y la web o el celular. Las pantallas de Publisher son las mismas: apps/nube pone su propia
// versión de este archivo, de api.ts y de sonido.ts (ver su vite.config.ts).
export const EN_PC: boolean = true;
/** Cada cuánto se refrescan las listas, en milisegundos. */
export const REFRESCO = 2500;
/** Prepara la imagen elegida antes de mandarla. */
export const prepararImagen = async (f: File): Promise<Blob> => f;
