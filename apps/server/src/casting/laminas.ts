// Las láminas para Google Flow: qué hay en cada casilla y el texto que se le pide. La web pinta la plantilla y el servidor recorta
// lo que vuelve, los dos con esta misma lista. Aquí no se importa nada más que los rasgos.
import { CARACTERES, COLORES, COMPLEMENTOS, PEINADOS, type Ficha } from './rasgos.js';

/** Nombre corto para la persona y cómo se le explica a Flow. */
export type Casilla = readonly [id: string, nombre: string, pide: string];
export interface Lamina { id: string; nombre: string; para: string; columnas: number; filas: number; que: string; casillas: readonly Casilla[] }
const ENTERO = 'de cuerpo entero, de la cabeza a los pies';
export const LAMINAS: readonly Lamina[] = [
  { id: 'angulos', nombre: 'Ángulos', para: 'La más importante: hazla primero. Enseña cómo es por todos los lados.', columnas: 4, filas: 1, que: ENTERO, casillas: [
    ['frente', 'De frente', 'de frente, de pie y con los brazos relajados'], ['tres', 'Medio lado', 'girado a medias hacia la derecha, en vista de tres cuartos'], ['lado', 'De lado', 'de perfil, mirando a la derecha'], ['espalda', 'De espaldas', 'de espaldas'],
  ] },
  { id: 'gestos', nombre: 'Gestos', para: 'Las caras con las que reacciona a lo que cuenta el guion.', columnas: 4, filas: 2, que: 'solo cabeza y hombros, de frente', casillas: [
    ['normal', 'Normal', 'tranquilo, con una sonrisa muy leve'], ['alegre', 'Alegre', 'muy alegre, con la boca abierta y los ojos sonrientes'], ['serio', 'Serio', 'serio, con la boca recta'], ['sorpresa', 'Sorpresa', 'sorprendido, con los ojos muy abiertos y la boca en O'],
    ['triste', 'Triste', 'triste, con las cejas caídas y la boca hacia abajo'], ['enfado', 'Enfado', 'enfadado, con el ceño fruncido y los dientes apretados'], ['miedo', 'Miedo', 'asustado, con las cejas levantadas y la boca temblorosa'], ['piensa', 'Piensa', 'pensativo, mirando hacia arriba a un lado'],
  ] },
  { id: 'poses', nombre: 'Poses', para: 'Lo que más hace en un vídeo: saludar, caminar, explicar…', columnas: 4, filas: 2, que: ENTERO, casillas: [
    ['saluda', 'Saluda', 'de frente, saludando con una mano en alto'], ['senala', 'Señala', 'de frente, señalando con el brazo estirado hacia la derecha de la imagen'], ['camina', 'Camina', 'de perfil, caminando hacia la derecha'], ['corre', 'Corre', 'de perfil, corriendo hacia la derecha'],
    ['sentado', 'Sentado', 'de perfil hacia la derecha, sentado en el aire, sin silla'], ['explica', 'Explica', 'de frente, explicando con las dos manos abiertas a los lados'], ['celebra', 'Celebra', 'de frente, celebrando con los dos brazos en alto'], ['duda', 'Duda', 'de frente, encogiéndose de hombros con las palmas hacia arriba'],
  ] },
  { id: 'accion', nombre: 'Acción', para: 'Para historias con movimiento.', columnas: 3, filas: 2, que: ENTERO, casillas: [
    ['salta', 'Salta', 'de frente, en pleno salto, con los brazos arriba y las piernas encogidas'], ['cae', 'Se cae', 'de perfil, cayéndose hacia atrás con los brazos abiertos'], ['empuja', 'Empuja', 'de perfil, empujando con las dos manos hacia la derecha, sin ningún objeto'],
    ['carga', 'Carga algo', 'de frente, cargando una caja de cartón con los dos brazos'], ['agachado', 'Agachado', 'de perfil hacia la derecha, en cuclillas'], ['arriba', 'Mira arriba', 'de perfil hacia la derecha, de pie, mirando hacia arriba'],
  ] },
  { id: 'manos', nombre: 'Manos y objetos', para: 'Para vídeos que explican o enseñan cosas.', columnas: 3, filas: 2, que: 'de cintura para arriba, de frente, con las manos bien visibles y cinco dedos en cada una, o las que tenga mi personaje', casillas: [
    ['movil', 'Con el móvil', 'mirando un móvil que sostiene con una mano'], ['libro', 'Con un libro', 'leyendo un libro abierto que sostiene con las dos manos'], ['taza', 'Con una taza', 'sosteniendo una taza'],
    ['dedo', 'Señala arriba', 'señalando hacia arriba con el dedo índice'], ['alto', 'Alto', 'con la palma abierta hacia delante, pidiendo parar'], ['pulgar', 'Pulgar arriba', 'con el pulgar hacia arriba'],
  ] },
  { id: 'bocas', nombre: 'Bocas', para: 'Para que mueva los labios cuando los personajes tengan voz.', columnas: 3, filas: 2, que: 'solo la cabeza, de frente, idéntica en todas las casillas: cambia únicamente la boca', casillas: [
    ['cerrada', 'Cerrada', 'boca cerrada y relajada'], ['a', 'A', 'boca muy abierta, como al decir A'], ['e', 'E', 'boca medio abierta y ancha, enseñando los dientes de arriba, como al decir E'],
    ['o', 'O', 'boca redonda y abierta, como al decir O'], ['u', 'U', 'labios pequeños hacia delante, como al decir U'], ['m', 'M', 'labios apretados, como al decir M'],
  ] },
  { id: 'ropa', nombre: 'Ropa', para: 'Cada prenda por separado, para que no cambie de una escena a otra.', columnas: 3, filas: 2, que: 'la prenda sola, sin nadie dentro y vista de frente', casillas: [
    ['arriba', 'Parte de arriba', 'la prenda de la parte de arriba'], ['abajo', 'Parte de abajo', 'la prenda de la parte de abajo'], ['calzado', 'Calzado', 'el calzado, los dos pies juntos'],
    ['cabeza', 'Cabeza', 'lo que lleva en la cabeza; si no lleva nada, su pelo'], ['complemento', 'Complemento', 'su complemento más reconocible; si no lleva ninguno, deja la casilla vacía'], ['objeto', 'Objeto', 'el objeto que siempre lleva consigo; si no lleva ninguno, deja la casilla vacía'],
  ] },
];
/** Una lámina, o solo una de sus casillas para repetirla. */
export function laminaDe(id: string, casilla?: string): Lamina {
  const l = LAMINAS.find((x) => x.id === id), c = casilla === undefined ? null : l?.casillas.find(([x]) => x === casilla);
  if (!l || c === undefined) throw new Error('Esa plantilla no existe');
  return c ? { ...l, columnas: 1, filas: 1, casillas: [c] } : l;
}
/** Nombre con el que se guarda cada recorte: «gestos-alegre». */
export const poseDe = (lamina: string, casilla: string) => `${lamina}-${casilla}`;

/** Colores de fondo, para poder quitarlo después. */
export const FONDOS = [['verde', 'Verde', '#00b140'], ['magenta', 'Rosa fuerte', '#ff00b8'], ['azul', 'Azul', '#0a3cff']] as const;
export type Fondo = (typeof FONDOS)[number][0];
/** El que menos se parece a los colores del personaje. */
export function fondoPara(colores: Ficha['colores']): Fondo {
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const lejos = (f: string) => Math.min(...Object.values(colores).map((c) => Math.hypot(...rgb(c).map((v, i) => v - rgb(f)[i]))));
  return [...FONDOS].sort((a, b) => lejos(b[2]) - lejos(a[2]))[0][0];
}

const nombre = (xs: readonly (readonly [string, string])[], id: string) => xs.find(([x]) => x === id)![1].toLowerCase();
function descripcion(f: Ficha): string[] {
  const color = (k: string) => `${nombre(COLORES, k)} ${f.colores[k as 'piel']}`;
  return [
    `Mi personaje${f.nombre.trim() ? ` se llama ${f.nombre.trim()}` : ''}${f.oficio.trim() ? ` y es: ${f.oficio.trim()}` : ''}. Carácter: ${nombre(CARACTERES, f.caracter)}.`,
    `Pelo: ${nombre(PEINADOS, f.peinado)}. Complemento: ${nombre(COMPLEMENTOS, f.complemento)}. Colores: ${COLORES.filter(([k]) => (k !== 'pelo' || !['calvo', 'orejas'].includes(f.peinado)) && (k !== 'acento' || f.complemento !== 'nada')).map(([k]) => color(k)).join(', ')}.`,
    ...(f.rasgos.trim() ? [f.rasgos.trim()] : []),
    'Dibujo de animación limpio, con contorno definido y colores lisos.',
  ];
}
/** «nuevo»: la persona aún no tiene ninguna imagen y Flow se lo inventa con la ficha. Solo en la primera lámina: las demás ya usan esa. */
export function peticion(l: Lamina, f: Ficha, { nuevo, fondo }: { nuevo: boolean; fondo: Fondo }): string {
  const inventa = nuevo && l.id === 'angulos', [, color, hex] = FONDOS.find(([x]) => x === fondo)!, una = l.casillas.length === 1, prenda = l.id === 'ropa';
  const sitio = una ? 'una sola figura' : `${l.casillas.length} casillas (${l.columnas} columnas y ${l.filas} ${l.filas === 1 ? 'fila' : 'filas'})`;
  return [
    inventa ? `Te adjunto una plantilla con ${sitio}.` : `Te adjunto dos imágenes. La primera es mi personaje${nuevo ? ', visto desde varios ángulos' : ''}. La segunda es una plantilla con ${sitio}.`,
    ...(inventa ? ['', ...descripcion(f)] : []), '',
    prenda ? `Crea una sola imagen horizontal 16:9 con la misma distribución que la plantilla, cambiando cada silueta gris por la ropa que lleva mi personaje: ${l.que}.`
      : `Crea una sola imagen horizontal 16:9 con la misma distribución que la plantilla, cambiando el maniquí gris por mi personaje: ${l.que}.`,
    '', una ? 'Qué se ve:' : 'Qué va en cada casilla, de izquierda a derecha y de arriba abajo:',
    ...l.casillas.map(([, , pide], i) => `${una ? '-' : `${i + 1}.`} ${pide[0].toUpperCase()}${pide.slice(1)}.`), '', 'Normas:',
    inventa ? '- Es el mismo personaje en todas las casillas: misma cara, pelo, proporciones, ropa y colores.' : '- Es exactamente el personaje de la primera imagen: misma cara, pelo, proporciones, ropa, colores y estilo de dibujo. No lo rediseñes.',
    ...(f.siempre.trim() ? [`- No puede faltar: ${f.siempre.trim()}.`] : []),
    ...(prenda ? [] : ['- De la plantilla copia solo la postura, el ángulo, el tamaño y el sitio. No copies el cuerpo gris del maniquí.']),
    una ? '- Entero y centrado, sin tocar los bordes.' : '- Una sola figura por casilla, entera y centrada, con aire alrededor. Ninguna toca los bordes ni a la de al lado.',
    `- Fondo liso ${color.toLowerCase()} ${hex} en toda la imagen, sin degradados. Ese color no aparece en el personaje.`,
    '- Sin líneas de división, marcos, suelo, sombras en el suelo, letras ni números.',
  ].join('\n');
}
