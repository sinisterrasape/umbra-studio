// Lo que se puede elegir en un personaje. Lo usan el servidor y la web, así que aquí no se importa nada.
export const PEINADOS = [['melena', 'Melena'], ['corto', 'Corto'], ['pinchos', 'De punta'], ['calvo', 'Sin pelo'], ['orejas', 'Animal, con orejas']] as const;
export const COMPLEMENTOS = [['bufanda', 'Bufanda'], ['gafas', 'Gafas'], ['bolso', 'Bolso'], ['sombrero', 'Sombrero'], ['nada', 'Ninguno']] as const;
export const CARACTERES = [['curioso', 'Curiosidad'], ['alegre', 'Alegría'], ['serio', 'Seriedad'], ['miedoso', 'Miedo a todo']] as const;
export const COLORES = [['piel', 'Piel o pelaje'], ['pelo', 'Pelo'], ['ropa', 'Ropa'], ['pantalon', 'Parte de abajo'], ['acento', 'Complemento']] as const;
export const GESTOS = [['normal', 'Normal'], ['alegre', 'Alegre'], ['serio', 'Serio'], ['sorpresa', 'Sorpresa']] as const;
export type Color = (typeof COLORES)[number][0];
export type Gesto = (typeof GESTOS)[number][0];
/** La ficha maestra. «siempre»: lo que no puede perder en ningún estilo. */
export interface Ficha {
  nombre: string; oficio: string; peinado: (typeof PEINADOS)[number][0]; complemento: (typeof COMPLEMENTOS)[number][0]; caracter: (typeof CARACTERES)[number][0];
  colores: Record<Color, string>; rasgos: string; siempre: string;
}
/** Oscurece (k negativo) o aclara un color #rrggbb. */
export const tono = (c: string, k: number) => `#${[1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + ((k < 0 ? 0 : 255) - v) * Math.abs(k)).toString(16).padStart(2, '0'); }).join('')}`;
