// Despiece 3D: producto con materiales reales sobre fondo oscuro de estudio.
import { escena3d } from './tres.js';
export * from './base.js';
export { Eng, THREE, engranar } from './tres.js';
const E = escena3d({ modo: 'estudio', fondo: ['#33363c', '#0b0c0e'], texto: '#F3F1EC', suave: '#A3A6AB', acento: '#FF6A3D' });
export const { capa, material, pieza, grupo, tenir, corte, suelo, camara, pantalla, etiqueta, titular, dato, empezar, acabar, desenfoque, forma, objeto, mundo } = E;
/** Materiales listos: pieza(forma…, { ...MAT.aluminio, x, y }). */
export const MAT = { aluminio: { color: '#c9ccd1', metal: 1, rugoso: .32 }, acero: { color: '#9fa4ab', metal: 1, rugoso: .22 }, negro: { color: '#17181a', rugoso: .55 }, plastico: { color: '#e9e5dc', rugoso: .5 }, goma: { color: '#232426', rugoso: .9 }, cobre: { color: '#c77b4a', metal: 1, rugoso: .3 }, laton: { color: '#d2a550', metal: 1, rugoso: .3 }, placa: { color: '#1f6b4a', rugoso: .6 }, cristal: { color: '#dfeaf2', cristal: true }, madera: { color: '#8a5a36', rugoso: .7 }, acento: { color: '#ff5a2c', rugoso: .45 }, luz: { color: '#fff2d0', brillo: '#ffd890', fuerza: 3 } };
