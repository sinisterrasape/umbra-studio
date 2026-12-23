// Animatomía · tipos del guion, colores del estilo y modelo del animal protagonista.
// El guion de cada vídeo vive en src/guiones/<id>.ts (activo.ts elige cuál). Un beat = un plano.
// Texto propio (nunca copiado de la referencia). scripts/gen_voz.py lee public/audio/guion.json (`npm run voz`).

export type V3 = [number, number, number];

/** Punto del cuerpo al que apuntan las etiquetas (espacio del modelo normalizado: cabeza en +X). */
export type Ancla = "cabeza" | "ojo" | "pata" | "torax" | "abdomen" | "gusano" | "intestino" | "ala" | "punta";

/**
 * Momento anclado a una PALABRA de la locución: `en: P("pájaros")` → el segundo del plano en que se dice
 * (la 1.ª vez; `P("ojo", 2)` la 2.ª; `P("ojo", 1, 0.3)` 0,3 s después). Se resuelve con los tiempos por palabra
 * de la voz (public/audio/voz.json) al cargar src/tiempos.ts. Vale en cualquier `en` o `fin` del plano.
 * Así lo que nombra el narrador aparece justo cuando lo nombra, como en la referencia.
 */
const PALABRAS_ANCLADAS: { palabra: string; vez: number; ajuste: number }[] = [];
export const P = (palabra: string, vez = 1, ajuste = 0): number => {
  PALABRAS_ANCLADAS.push({ palabra, vez, ajuste });
  return -1000 - (PALABRAS_ANCLADAS.length - 1);
};
export const anclaPalabra = (n: number) => (n <= -1000 ? PALABRAS_ANCLADAS[-1000 - n] : undefined);

/**
 * Tomas de cámara dentro de un plano (la referencia cambia de toma o de ángulo cada 2–3 s sin cortar).
 * Cada toma es un preset alrededor de `objetivo` (por defecto el `mira` del plano). Entre tomas la cámara viaja
 * en 0,45 s (como un empuje) salvo `corte: true`.
 *  general · plano medio 3/4 que se acerca un poco      pushin · empuje claro hacia el objetivo
 *  detalle · macro muy cerca, desenfoque corto          contrapicado · desde abajo (el animal se ve alto, trepando)
 *  picado · desde arriba en diagonal                    cenital · desde encima (huevos, mapa, placa)
 *  travelling · desplazamiento lateral                  orbita · vuelta de ~50° alrededor
 *  pov · desde `desde` (los ojos de otro animal) mirando al objetivo    libre · desde/hasta/mira a mano
 */
export type TipoToma = "general" | "pushin" | "detalle" | "contrapicado" | "picado" | "cenital" | "travelling" | "orbita" | "pov" | "libre";
export type Toma = {
  en: number;
  tipo: TipoToma;
  objetivo?: V3;
  /** distancia al objetivo (por defecto 2,2) */
  dist?: number;
  /** 1 = desde la derecha del animal (lado +X de la cámara), -1 = desde la izquierda */
  lado?: number;
  desde?: V3;
  hasta?: V3;
  mira?: V3;
  mira2?: V3;
  fov?: number;
  corte?: boolean;
};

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
  /** tomas dentro del plano (si hay, mandan sobre desde/hasta a partir de la primera) */
  tomas?: Toma[];
};

/** Animación del animal en el plano (además del reposo: respiración, antenas, vaivén). */
export type Anim = {
  /** camina hacia +X (pasos alternos y avance lento) */
  caminar?: boolean;
  /** segundo del plano en que da el golpe de caza con las patas raptoras */
  ataque?: number;
  /** giro de la cabeza en radianes (+ = hacia la cámara si está a la derecha) */
  cabeza?: number;
  /** clip de Blender fijo para todo el plano (reposo, andar, zarpazo, comer, saltar, flotar) */
  clip?: string;
  /** salto: segundo del plano en que se impulsa, punto de llegada (espacio de la escena) y altura del arco */
  salto?: { en: number; hasta: V3; altura: number };
};

/** Escenarios del estilo (todos en 3D salvo el estudio, que es un fondo 2D con bokeh). */
export type Escenario = "estudio" | "orilla" | "fondo_rio" | "bajo_superficie";

/** La mantis protagonista en el plano: dónde está y cómo está girada (y = suelo del escenario). */
export type MantisCfg = {
  pos?: V3;
  /** giro sobre la vertical (radianes); 0 = cabeza hacia +X */
  rot?: number;
  /** inclinación (radianes, + = cabeza arriba), p. ej. trepando por la piedra */
  inclina?: number;
  /** recorrido lineal durante el plano (caminar o trepar hasta aquí) */
  hasta?: V3;
  oculta?: boolean;
  /** segundo del plano en que desaparece (se la come un pez) */
  desaparece?: number;
};

/** Estado del gusano dentro de la mantis en rayos X. */
export type GusanoDentro = {
  fase: "capsula" | "larva" | "enrollado";
  /** fracción del gusano ya crecido al empezar y al acabar el plano (0-1) */
  crecer?: [number, number];
};

/** Otros animales u objetos del plano, hechos por código (o un GLB si existe en public/modelos/). */
export type Actor = {
  tipo: "gusano" | "huevos" | "larva_gordiano" | "larva_quironomido" | "pupa" | "mosquito" | "capsula" | "trucha" | "presa";
  pos: V3;
  /** recorrido durante el plano (nadar, volar, salir) */
  hasta?: V3;
  /** giro sobre la vertical (radianes, 0 = mirando a +X) */
  rot?: number;
  escala?: number;
  /** segundo del plano en que aparece */
  en?: number;
  /** gusano saliendo: longitud visible que crece de 0 a 1 entre `en` y `en + dura` */
  dura?: number;
  /** segundo del plano en que desaparece */
  fin?: number;
  rayosX?: boolean;
  /** segundo recorrido tras llegar a `hasta` (hasta el final del plano), p. ej. alejarse tras comer */
  luego?: V3;
  /** inclina el morro hacia donde se mueve (subir/bajar), p. ej. un pez que ataca hacia arriba */
  inclinar?: boolean;
  /** luz de relleno que sigue al actor (intensidad), para que no se pierda en fondos oscuros */
  luz?: number;
  /** grosor del gusano (radio del tubo) */
  grosor?: number;
  /** cómo entra en escena en `en`: «pop» (crece con rebote, por defecto) o «corte» (aparece sin más) */
  entrada?: "pop" | "corte";
};

/** Infografías 2D de pantalla completa o en recuadro. */
export type Grafico =
  /** `pasos`: textos de cada paso (sin ellos, los de la mantis: larva → pupa → adulto); `titulo`: título del panel */
  | { tipo: "ciclo"; en: number; pasos?: string[]; titulo?: string }
  | { tipo: "polarizada"; en: number }
  | { tipo: "energia"; en: number }
  | { tipo: "semanas"; en: number; hasta: number }
  | { tipo: "fuente"; en: number; texto: string }
  | { tipo: "cierre"; en: number; pregunta: string }
  /** «A LA MISMA ESCALA»: dedo/uña (u otra referencia cotidiana) junto al animal dibujado, con su medida */
  | { tipo: "escala"; en: number; titulo?: string; referencia: "dedo" | "moneda" | "arroz" | "pelo"; refTexto: string;
      animal: string; animalTexto: string; cifra: string; proporcion?: number }
  /** pictogramas que se encienden uno a uno hasta el porcentaje, con contador (estudios: 53 % frente a 7 %) */
  | { tipo: "porcentaje"; en: number; titulo: string; filas: { etiqueta: string; de: number; total?: number; icono?: string; cifra?: string }[]; nota?: string };

export type Etiqueta = {
  texto: string;
  sub?: string;
  /** punto del cuerpo de la mantis o un punto fijo de la escena */
  /** punto del cuerpo de la mantis, punto fijo de la escena o un actor del plano (sigue su recorrido) */
  ancla: Ancla | V3 | { actor: number; desfase?: V3 };
  /** posición de la caja en pantalla, en fracción del ancho y el alto (1920×1080 en el vídeo largo, 1080×1920 en el Short) */
  caja: [number, number];
  /** segundos desde que empieza el plano */
  en: number;
  color?: string;
  /** tamaño de letra del título (por defecto 64) */
  tam?: number;
  /** segundo en que se va (por defecto en + 3,5 s, como en la referencia: lo que dura la frase que la nombra) */
  fin?: number;
};

/**
 * Sellos de impacto de la referencia (entran con golpe y sonido; 2–3 s en pantalla):
 *  caja · caja de color algo inclinada («AL FINAL» amarillo, «TE LO VAS A COMER TÚ» rojo)
 *  gigante · palabra enorme de color sin caja («ZOMBI» lima)
 *  contador · número grande + palabra («2 OJOS»)
 *  neon · cartel de neón que parpadea al encenderse («COMIDA RÁPIDA / ABIERTO»)
 */
export type Sello = {
  texto: string;
  en: number;
  fin?: number;
  tipo?: "caja" | "gigante" | "contador" | "neon";
  color?: "amarillo" | "rojo" | "lima" | "blanco" | "cian";
  /** centro en fracción de pantalla (por defecto arriba a la izquierda) */
  pos?: [number, number];
  /** giro en grados (por defecto -3 en «caja») */
  giro?: number;
  /** contador: el número («2», «+1/3») */
  numero?: string;
  /** segunda línea (neón) */
  sub?: string;
  tam?: number;
};

/** Cota entre dos puntos 3D con su texto («+1/3», «2 cm»): la línea crece de `desde` a `hasta`. */
export type Medida = { desde: V3; hasta: V3; texto: string; en: number; fin?: number; color?: string };

/** Cuatro corchetes de enfoque sobre un punto (ojos, pájaro que vigila), como un visor que fija el blanco. */
export type Enfoque = { ancla: V3 | { actor: number; desfase?: V3 }; en: number; fin?: number; tam?: number; color?: string };

/** Lupa: círculo que amplía el vídeo alrededor de `ancla` (huevos diminutos, larva), con mango. */
export type Lupa = { ancla: V3; en: number; fin?: number; zoom?: number; radio?: number; pos?: [number, number]; texto?: string; sub?: string };

export type Beat = {
  id: string;
  texto: string;
  camara: Camara;
  escenario?: Escenario;
  /** luz del escenario exterior */
  luz?: "atardecer" | "mediodia";
  mantis?: MantisCfg;
  gusano?: GusanoDentro;
  actores?: Actor[];
  graficos?: Grafico[];
  rayosX?: boolean;
  anim?: Anim;
  /** decorado extra del plano: agua delante de la mantis */
  agua?: boolean;
  /** rótulo grande centrado («¿POR QUÉ?»): texto suelto con brillo, sin caja */
  rotulo?: { texto: string; en: number };
  etiquetas?: Etiqueta[];
  /** ralentí: la animación del animal va a esta velocidad (0.35 = cámara lenta) */
  lento?: number;
  tarjeta?: { titulo: string; cifra: string; detalle: string; en: number; pantalla?: boolean; barras?: [string, number, string][] };
  /** ventana «● IMAGEN REAL»: archivo en public/real/; `pantalla: "completa"` la pone a toda la imagen (como la referencia) */
  imagenReal?: { archivo: string; en: number; zoom?: number; credito?: string; pantalla?: "ventana" | "completa"; fin?: number };
  sellos?: Sello[];
  medidas?: Medida[];
  enfoques?: Enfoque[];
  lupa?: Lupa;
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
  /** paleta de órganos en rayos X (atlas médico de la referencia): cada órgano su color plano y saturado */
  organos: { intestino: "#EF5B24", glandula: "#8A4B2A", estomago: "#E58A3A", nervio: "#F2E2B6", musculo: "#E0626A", parasito: "#B8E04A", larvas: "#F3D35B" },
  /** etiquetas: «v1» = barra lateral de color (vídeo del caracol); «v2» = corchetes en las esquinas (vídeos posteriores) */
  etiqueta: "v1" as "v1" | "v2",
  etiquetaV1: "#A7F058",
  sello: { amarillo: ["#F7C948", "#14110A"], rojo: ["#E8433A", "#FFFFFF"], lima: ["#A7F058", "#0E1405"], blanco: ["#F6F7FA", "#0A1018"], cian: ["#4FE3FF", "#05141A"] } as Record<string, [string, string]>,
  gusano: "#E3CB93",
  cuerpo: "#557F2A",
  ojo: "#46702A",
  ala: "#7FA14A",
};

/**
 * Motor del 3D: "blender" usa el vídeo de cada plano renderizado por blender/planos/video.py (public/blender/<id>.mp4)
 * y Remotion solo pone HUD, voz y cortes; si falta el vídeo de un plano, ese plano se dibuja con three.js.
 */
export const MOTOR_3D: "three" | "blender" = "blender";

// El guion de cada vídeo vive en src/guiones/<id>.ts; aquí se elige cuál se renderiza.
// GUION = vídeo largo horizontal 16:9; SHORT = Short vertical 9:16 (sus propios planos, ids «s01»…; [] si no hay).
export { GUION, SHORT, TITULO, CANAL } from "./guiones/activo";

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
