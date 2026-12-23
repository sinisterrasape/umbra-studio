// Corte lineal: objeto blanco de línea negra que se abre por capas; un único naranja.
import { escena3d } from './tres.js';
export * from './base.js';
export { Eng, THREE, engranar } from './tres.js';
const E = escena3d({ modo: 'linea', fondo: '#F6F5F0', tinta: '#141414', texto: '#141414', suave: '#5A5955', acento: '#FF4D1A', fuente: '"IBM Plex Sans", "Segoe UI", sans-serif' });
export const { capa, material, pieza, grupo, tenir, corte, suelo, camara, pantalla, etiqueta, titular, dato, empezar, acabar, desenfoque, forma, objeto, mundo } = E;
export const COLOR = { blanco: '#FBFAF6', claro: '#E9E7E0', medio: '#CFCDC5', oscuro: '#4A4A48', acento: '#FF4D1A' };
