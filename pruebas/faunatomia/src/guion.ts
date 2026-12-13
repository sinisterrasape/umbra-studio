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
};

export type Beat = {
  id: string;
  texto: string;
  camara: Camara;
  rayosX?: boolean;
  /** rótulo grande centrado («¿POR QUÉ?») */
  rotulo?: { texto: string; en: number };
  etiquetas?: Etiqueta[];
  tarjeta?: { titulo: string; cifra: string; detalle: string; en: number };
  /** ventana «● IMAGEN REAL»: archivo en public/real/ (si falta, se ve un marcador de posición) */
  imagenReal?: { archivo: string; en: number };
};

export const ESTILO = {
  /** degradado radial medido en las referencias */
  fondoCentro: "#133942",
  fondoBorde: "#000C14",
  bokeh: "#7FE3FF",
  /** color de la carcasa en rayos X (cambia por vídeo en las referencias: cian, verde, ámbar…) */
  rayosX: "#4FE3FF",
  acento: "#4FE3FF",
  tarjetaDe: "#08192B",
  tarjetaA: "#102F48",
  tarjetaTitulo: "#80E7FE",
  tarjetaCifra: "#FFC548",
  imagenRealPunto: "#FF484F",
  intestino: "#EF5B24",
  gusano: "#E9D7A6",
};

export const GUION: Beat[] = [
  {
    id: "b01",
    texto: "Eres una mantis religiosa: paciente, rápida y letal.",
    camara: { desde: [0.5, 0.95, 4.1], hasta: [0.35, 0.8, 3.2], mira: [0.15, 0.15, 0] },
    etiquetas: [{ texto: "TÚ", ancla: "cabeza", caja: [0.62, 0.2], en: 0.35 }],
  },
  {
    id: "b02",
    texto: "Con estas patas atrapas una mosca en menos de una décima de segundo.",
    camara: { desde: [1.9, 0.55, 1.3], hasta: [1.6, 0.5, 1.75], mira: [0.75, 0.35, 0], fov: 32 },
    etiquetas: [{ texto: "PATAS RAPTORAS", sub: "Espinas para no soltar a la presa", ancla: "pata", caja: [0.05, 0.74], en: 0.6 }],
  },
  {
    id: "b03",
    texto: "Pero hoy no cazas. Hoy caminas hacia el agua, y no sabes por qué.",
    camara: { desde: [-2.6, 0.9, 2.8], hasta: [-1.6, 0.7, 3.4], mira: [0, 0.1, 0] },
    rotulo: { texto: "¿POR QUÉ?", en: 2.4 },
  },
  {
    id: "b04",
    texto: "La respuesta es peor de lo que imaginas.",
    camara: { desde: [0.2, 1.6, 3.2], hasta: [0.1, 1.3, 2.6], mira: [-0.2, 0.1, 0] },
  },
  {
    id: "b05",
    texto: "Mira dentro. Ese hilo enroscado no es parte de ti: es un gusano gordiano.",
    rayosX: true,
    camara: { desde: [0.1, 1.3, 2.6], hasta: [-0.3, 0.9, 2.3], mira: [-0.2, 0.1, 0], mira2: [-0.45, 0.05, 0] },
    etiquetas: [
      { texto: "GUSANO GORDIANO", sub: "Parásito", ancla: "gusano", caja: [0.6, 0.16], en: 2.0, color: "#FFC548" },
      { texto: "INTESTINO", ancla: "intestino", caja: [0.08, 0.7], en: 3.1, color: "#EF5B24" },
    ],
  },
  {
    id: "b06",
    texto: "Entró de larva, escondido en un insecto que te comiste, y ha crecido comiéndote por dentro.",
    rayosX: true,
    camara: { desde: [-1.6, 0.4, 1.7], hasta: [-1.15, 0.35, 1.35], mira: [-0.55, 0.05, 0], fov: 34 },
    imagenReal: { archivo: "gordiano.mp4", en: 1.2 },
  },
  {
    id: "b07",
    texto: "Ahora mide hasta tres veces más que tu cuerpo. Y para salir, necesita agua.",
    rayosX: true,
    camara: { desde: [-0.2, 2.6, 3.4], hasta: [-0.2, 2.0, 3.0], mira: [-0.2, 0, 0] },
    tarjeta: { titulo: "LONGITUD DEL GUSANO", cifra: "×3", detalle: "hasta tres veces tu cuerpo", en: 1.0 },
  },
];

/**
 * Modelo 3D del animal. Si public/modelos/<archivo> existe se usa; si no, la mantis hecha por código.
 * El GLB se normaliza: se gira con `rotacion` para que la cabeza mire a +X, se escala a `largo` y se apoya
 * en la hoja. `ajuste` mueve el modelo para que los órganos (por código) queden dentro del abdomen.
 */
export const MODELO = {
  archivo: "mantis.glb",
  rotacion: [0, 0, 0] as V3,
  largo: 2.3,
  ajuste: [0, 0, 0] as V3,
  /** créditos que irían en la descripción del vídeo (CC-BY) */
  credito: "",
};
