// Guion de la prueba de 30 s: gancho + un paso con rayos X.
// Texto propio (no copiado de las referencias). Un beat = un plano (≈ 4-5 s, como en las referencias).
// scripts/gen_voz.py lee este archivo (vía scripts/guion.json, que se exporta con `npm run voz`).

export type V3 = [number, number, number];

/** Punto del cuerpo al que apuntan las etiquetas (espacio del modelo normalizado: cabeza en +X). */
export type Ancla = "cabeza" | "ojo" | "pata" | "torax" | "abdomen" | "gusano" | "intestino" | "ala";

export type Camara = {
  /** posición al empezar y al acabar el plano (push-in / órbita lenta) */
  desde: V3;
  hasta: V3;
  /** punto al que mira (al empezar y al acabar) */
  mira: V3;
  mira2?: V3;
  fov?: number;
  /** órbita alrededor del punto al que mira, en radianes a lo largo del plano (la cámara nunca está quieta) */
  orbita?: number;
};

/** Animación del animal en el plano (además del reposo: respiración, antenas, vaivén). */
export type Anim = {
  /** camina hacia +X (pasos alternos y avance lento) */
  caminar?: boolean;
  /** segundo del plano en que da el golpe de caza con las patas raptoras */
  ataque?: number;
  /** giro de la cabeza en radianes (+ = hacia la cámara si está a la derecha) */
  cabeza?: number;
};

export type Etiqueta = {
  texto: string;
  sub?: string;
  ancla: Ancla;
  /** posición de la caja en pantalla, en fracción de 1920×1080 */
  caja: [number, number];
  /** segundos desde que empieza el plano */
  en: number;
  color?: string;
  /** tamaño de letra del título (por defecto 64) */
  tam?: number;
};

export type Beat = {
  id: string;
  texto: string;
  camara: Camara;
  rayosX?: boolean;
  anim?: Anim;
  /** decorado extra del plano: agua delante de la mantis */
  agua?: boolean;
  /** rótulo grande centrado («¿POR QUÉ?»): texto suelto con brillo, sin caja */
  rotulo?: { texto: string; en: number };
  etiquetas?: Etiqueta[];
  tarjeta?: { titulo: string; cifra: string; detalle: string; en: number; pantalla?: boolean };
  /** ventana «● IMAGEN REAL»: archivo en public/real/ (si falta, se ve un marcador de posición) */
  imagenReal?: { archivo: string; en: number; zoom?: number; credito?: string };
};

export const ESTILO = {
  /** degradado radial medido en las referencias */
  fondoCentro: "#133942",
  fondoBorde: "#000C14",
  bokeh: "#7FE3FF",
  /** color de la carcasa en rayos X (cambia por vídeo en las referencias: cian, verde, ámbar…) */
  rayosX: "#7DFF9A",
  acento: "#4FE3FF",
  tarjetaDe: "#08192B",
  tarjetaA: "#102F48",
  tarjetaTitulo: "#80E7FE",
  tarjetaCifra: "#FFC548",
  imagenRealPunto: "#FF484F",
  intestino: "#EF5B24",
  gusano: "#E3CB93",
  cuerpo: "#557F2A",
  ojo: "#46702A",
  ala: "#7FA14A",
};

export const GUION: Beat[] = [
  {
    id: "b01",
    texto: "Eres una mantis religiosa: paciente, rápida y letal.",
    // plano general: la mantis ocupa ~40 % del ancho, algo a la derecha, con aire alrededor
    camara: { desde: [-0.2, 1.1, 5.4], hasta: [-0.25, 0.95, 4.5], mira: [-0.4, 0.32, 0], orbita: 0.22 },
    anim: { cabeza: 0.35 },
    etiquetas: [{ texto: "TÚ", ancla: "cabeza", caja: [0.66, 0.16], en: 0.35, tam: 96 }],
  },
  {
    id: "b02",
    texto: "Con estas patas atrapas una mosca en menos de una décima de segundo.",
    camara: { desde: [2.3, 0.9, 2.2], hasta: [2.0, 0.85, 2.5], mira: [0.45, 0.58, 0], fov: 34, orbita: -0.18 },
    anim: { ataque: 1.1 },
    etiquetas: [{ texto: "PATAS RAPTORAS", sub: "Espinas para no soltar a la presa", ancla: "pata", caja: [0.06, 0.7], en: 0.6 }],
  },
  {
    id: "b03",
    texto: "Pero hoy no cazas. Hoy caminas hacia el agua, y no sabes por qué.",
    // contrapicado frontal bajo (el agua queda fuera de plano hasta tener un agua creíble)
    camara: { desde: [3.4, -0.1, 2.0], hasta: [2.9, -0.05, 1.6], mira: [0.2, 0.55, 0], fov: 40, orbita: 0.2 },
    anim: { caminar: true },
    rotulo: { texto: "¿POR QUÉ?", en: 2.4 },
  },
  {
    id: "b04",
    texto: "La respuesta es peor de lo que imaginas.",
    // cenital lento
    camara: { desde: [0.0, 4.6, 0.9], hasta: [-0.1, 3.8, 0.7], mira: [-0.1, 0, 0], fov: 36, orbita: 0.35 },
    anim: { cabeza: -0.3 },
  },
  {
    id: "b05",
    texto: "Mira dentro. Ese hilo enroscado no es parte de ti: es un gusano gordiano.",
    rayosX: true,
    // lateral pegado al cuerpo, como en la referencia
    camara: { desde: [-0.55, 0.28, 2.15], hasta: [-0.6, 0.22, 1.8], mira: [-0.55, 0.06, 0], orbita: 0.15 },
    etiquetas: [
      { texto: "EL PARÁSITO", sub: "Gusano gordiano", ancla: "gusano", caja: [0.14, 0.12], en: 2.0, color: "#FFC548" },
      { texto: "TU INTESTINO", ancla: "intestino", caja: [0.62, 0.74], en: 3.1, color: "#EF5B24" },
    ],
  },
  {
    id: "b06",
    texto: "Entró de larva, escondido en un insecto que te comiste, y ha crecido comiéndote por dentro.",
    rayosX: true,
    camara: { desde: [-1.6, 0.35, 1.75], hasta: [-1.25, 0.3, 1.45], mira: [-0.6, 0.04, 0], fov: 34, orbita: -0.2 },
    imagenReal: { archivo: "gordiano.mp4", en: 1.2, zoom: 1.7, credito: "Traumrune · Wikimedia Commons · CC BY-SA 3.0" },
  },
  {
    id: "b07",
    texto: "Ahora mide hasta tres veces más que tu cuerpo. Y para salir, necesita agua.",
    rayosX: true,
    camara: { desde: [-0.2, 2.6, 3.4], hasta: [-0.2, 2.0, 3.0], mira: [-0.2, 0, 0], orbita: 0.3 },
    tarjeta: { titulo: "LONGITUD DEL GUSANO", cifra: "×3", detalle: "hasta tres veces tu cuerpo", en: 0.5, pantalla: true },
  },
];

/**
 * Modelo 3D del animal. Si public/modelos/<archivo> existe se usa; si no, la mantis hecha por código.
 * El GLB se normaliza: se gira con `rotacion` para que la cabeza mire a +X, se escala a `largo` y se apoya
 * en la hoja. `ajuste` mueve el modelo para que los órganos (por código) queden dentro del abdomen.
 */
export type Anatomia = {
  /** abdomen: base (junto al tórax), giro en Z (negativo = punta trasera levantada), largo hacia -X y radio */
  abdomen: { pos: V3; rotZ: number; largo: number; radio: number };
  /** recorrido del intestino desde la boca hasta la base del abdomen */
  frente: V3[];
  /** anclas de las etiquetas fuera del abdomen (las de abdomen, gusano y ala se calculan con el abdomen) */
  anclas: { cabeza: V3; ojo: V3; pata: V3; torax: V3; intestino: V3 };
};

/** Medidas de la mantis por código. */
export const ANATOMIA_CODIGO: Anatomia = {
  abdomen: { pos: [-0.08, 0.02, 0], rotZ: -0.12, largo: 1.15, radio: 0.2 },
  frente: [[0.86, 0.44, 0], [0.6, 0.34, 0], [0.3, 0.2, 0], [0.05, 0.06, 0]],
  anclas: { cabeza: [0.84, 0.56, 0], ojo: [0.86, 0.6, 0.15], pata: [0.93, 0.32, 0.09], torax: [0.35, 0.24, 0], intestino: [0.12, 0.08, 0] },
};

export const MODELO = {
  /** GLB con esqueleto y clips hechos en Blender (blender/rig_animal.py); si falta, se usa el estático + rig por shader */
  archivo: "mantis_anim.glb",
  normalizado: true,
  /** el GLB de Sketchfab viene con la mantis a lo largo de Z: un cuarto de vuelta deja la cabeza en +X */
  rotacion: [0, Math.PI / 2, 0] as V3,
  largo: 2.3,
  ajuste: [0, 0, 0] as V3,
  /** medidas tomadas de la silueta del GLB ya normalizado (abdomen de x -1,15 a -0,05; protórax erguido) */
  anatomia: {
    abdomen: { pos: [-0.06, 0.03, 0], rotZ: -0.04, largo: 1.05, radio: 0.145 },
    frente: [[0.2, 0.76, 0], [0.08, 0.62, 0], [0.03, 0.35, 0], [-0.03, 0.1, 0]],
    anclas: { cabeza: [0.08, 0.8, 0], ojo: [0.1, 0.82, 0.05], pata: [0.42, 0.62, 0.15], torax: [0.03, 0.45, 0], intestino: [-0.22, 0.03, 0] },
  } as Anatomia,
  /** crédito para la descripción del vídeo (CC-BY 4.0) */
  credito: "«Praying Mantis» de VirReal4 (https://sketchfab.com/3d-models/praying-mantis-ec088115ec8746d79c41f2db69665f15), CC BY 4.0",
};
