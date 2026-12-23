// Mecanismo a color: cada sistema con su color, contorno del mismo tono y fondo crema.
import { escena3d } from './tres.js';
export * from './base.js';
export { Eng, THREE, engranar } from './tres.js';
const E = escena3d({ modo: 'color', fondo: '#F3F0EA', tinta: '#25282D', suave: '#7A756D', acento: '#E8472A' });
export const { capa, material, pieza, grupo, tenir, corte, suelo, camara, pantalla, etiqueta, titular, dato, empezar, acabar, desenfoque, forma, objeto, mundo } = E;
/** Un color por sistema; el gris para el armazón y el rojo solo para la pieza que se explica. */
export const COLOR = { armazon: '#DDD8CF', energia: '#E6B94F', transmision: '#79B09F', control: '#8A97D4', fluido: '#8CC3DC', calor: '#E79A7B', acento: '#E8472A' };
