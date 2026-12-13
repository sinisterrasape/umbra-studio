import type { Beat } from "../guion";

export const TITULO = "Prueba de 30 s";
export const CANAL = "FAUNATOMÍA";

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
