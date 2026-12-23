import type { Beat } from "../guion";

/*
 * «Eres una mantis… y un gusano te obliga a ahogarte» · guion aprobado el 2026-12-13 (22 escenas, ≈3 min).
 * Texto propio; la estructura sigue la referencia CeQaYbZ9_DY. Un beat = un plano.
 * Espacio de la escena: la mantis mide ~2,3 de largo (≈7 cm), cabeza hacia +X, suelo del escenario en y = -0.4.
 * Orilla: la mantis está en lo alto de una piedra (y = -0.4) y el agua queda en y = -1.6.
 * Bajo la superficie: el agua está en y = 0 y la mantis flota encima.
 */

export const TITULO = "Eres una mantis… y un gusano te obliga a ahogarte";
export const CANAL = "ANIMATOMÍA";

const AMARILLO = "#FFC548";
const NARANJA = "#EF5B24";

export const GUION: Beat[] = [
  // ───────────── Bloque 1 · Gancho
  {
    id: "e01",
    texto: "Eres una mantis religiosa. Mides siete centímetros, ves cada movimiento a tu alrededor y eres una de las cazadoras más rápidas del jardín. O al menos, eso crees.",
    camara: { desde: [-0.2, 1.1, 5.4], hasta: [-0.25, 0.95, 4.5], mira: [-0.4, 0.32, 0], orbita: 0.22 },
    anim: { cabeza: 0.8 },
    etiquetas: [{ texto: "TÚ", ancla: "cabeza", caja: [0.66, 0.16], en: 0.35, tam: 96 }],
  },
  {
    id: "e02",
    texto: "Porque no estás sola. Dentro de tu abdomen, enrollado en silencio, vive un gusano que, estirado, mide hasta tres veces lo que tú. Y tiene un plan muy concreto para ti.",
    rayosX: true,
    gusano: { fase: "enrollado", crecer: [1, 1] },
    camara: { desde: [-0.3, 0.55, 3.6], hasta: [-0.35, 0.45, 3.0], mira: [-0.35, 0.25, 0], orbita: 0.15 },
    etiquetas: [{ texto: "EL INTRUSO", sub: "Gusano gordiano", ancla: "gusano", caja: [0.12, 0.12], en: 1.4, color: AMARILLO }],
  },
  {
    id: "e03",
    texto: "Hoy vas a hacer algo que ninguna mantis haría jamás: lanzarte al agua, aunque no sabes nadar. ¿Por qué? Para entenderlo hay que volver atrás.",
    escenario: "orilla",
    luz: "atardecer",
    camara: { desde: [4.6, -0.9, 3.8], hasta: [3.9, -0.8, 3.2], mira: [0.1, 0.25, 0], fov: 40, orbita: 0.15 },
    anim: { cabeza: 0.5 },
    rotulo: { texto: "¿POR QUÉ?", en: 3.6 },
  },
  // ───────────── Bloque 2 · Cómo entra
  {
    id: "e04",
    texto: "Todo empezó aquí, en el fondo de este río. Un gusano adulto dejó enredados entre las piedras millones y millones de huevos.",
    escenario: "fondo_rio",
    mantis: { oculta: true },
    actores: [{ tipo: "huevos", pos: [0, -0.4, 0] }],
    camara: { desde: [1.6, 0.5, 2.6], hasta: [1.1, 0.25, 1.9], mira: [0, -0.15, 0], fov: 40, orbita: 0.25 },
    etiquetas: [{ texto: "HUEVOS DE GORDIANO", ancla: [0.2, -0.1, 0.1], caja: [0.58, 0.14], en: 1.8, color: AMARILLO }],
  },
  {
    id: "e05",
    texto: "De uno salió una larva diminuta, armada con una corona de ganchos. Se clavó dentro de una larva de mosquito, se encerró en una cápsula… y se quedó esperando.",
    escenario: "fondo_rio",
    mantis: { oculta: true },
    actores: [
      { tipo: "larva_quironomido", pos: [0.6, -0.3, 0], rot: 0.2 },
      { tipo: "larva_gordiano", pos: [1.25, 0.2, 0.45], hasta: [0.74, -0.24, 0.05], escala: 1.2, dura: 4.0 },
    ],
    camara: { desde: [0.35, 0.35, 2.0], hasta: [0.3, 0.2, 1.6], mira: [0.3, -0.15, 0], fov: 40, orbita: -0.15 },
    etiquetas: [
      { texto: "LARVA CON GANCHOS", sub: "Gordiano (ampliada)", ancla: { actor: 1, desfase: [0.06, 0.04, 0] }, caja: [0.6, 0.1], en: 0.8, color: AMARILLO },
      { texto: "LARVA DE QUIRONÓMIDO", ancla: [0.1, -0.28, 0], caja: [0.06, 0.74], en: 3.4, color: NARANJA },
    ],
  },
  {
    id: "e06",
    texto: "El mosquito creció, salió del agua y voló directo hasta la orilla, sin tener ni la menor idea del pasajero que llevaba dentro.",
    escenario: "orilla",
    luz: "atardecer",
    mantis: { oculta: true },
    actores: [{ tipo: "mosquito", pos: [2.0, -0.5, 1.8], hasta: [0.6, 0.65, 0.8], rot: Math.PI, escala: 2.6, luz: 3 }],
    // sigue volando (no se posa): acaba suspendido sobre la piedra con las patas colgando
    camara: { desde: [3.3, -0.7, 4.0], hasta: [2.1, -0.05, 3.2], mira: [2.0, -0.45, 1.8], mira2: [0.7, 0.75, 0.8], fov: 38 },
    graficos: [{ tipo: "ciclo", en: 2.6, pasos: ["larva", "pupa", "adulto"], titulo: "CICLO DEL QUIRONÓMIDO · EL PASAJERO VIAJA DENTRO" }],
  },
  {
    id: "e07",
    texto: "Y entonces apareciste tú. Un bocado fácil, sin ningún riesgo. Demasiado fácil.",
    // llega en 1,1 s y desaparece justo cuando se cierran los brazos (zarpazo: ataque + 0,55 s)
    actores: [{ tipo: "mosquito", pos: [1.9, 1.1, 0.5], hasta: [1.05, 0.62, 0.1], rot: Math.PI, dura: 1.1, fin: 1.45, escala: 1.8, luz: 3 }],
    anim: { ataque: 0.75 },
    camara: { desde: [2.3, 0.95, 2.4], hasta: [2.0, 0.85, 2.2], mira: [0.6, 0.55, 0], fov: 36, orbita: -0.15 },
    rotulo: { texto: "¡ÑAM!", en: 1.3 },
  },
  {
    id: "e08",
    texto: "Te comiste el mosquito, y con él, la cápsula. Y dentro de ti, la cápsula se despertó.",
    rayosX: true,
    gusano: { fase: "capsula" },
    camara: { desde: [-0.1, 0.7, 3.4], hasta: [-0.2, 0.55, 2.8], mira: [-0.2, 0.3, 0], orbita: 0.12 },
    etiquetas: [{ texto: "TU INTESTINO", ancla: "intestino", caja: [0.6, 0.72], en: 0.8, color: NARANJA }],
  },
  // ───────────── Bloque 3 · Dentro de ti
  {
    id: "e09",
    texto: "La larva atravesó la pared de tu intestino y se instaló en el hueco de tu cuerpo, entre tus órganos. Ya no hay vuelta atrás.",
    rayosX: true,
    gusano: { fase: "larva" },
    camara: { desde: [-0.45, 0.3, 1.9], hasta: [-0.5, 0.22, 1.55], mira: [-0.45, 0.05, 0], orbita: -0.15 },
    etiquetas: [{ texto: "CAVIDAD DEL CUERPO", ancla: "abdomen", caja: [0.1, 0.12], en: 2.2, color: AMARILLO }],
  },
  {
    id: "e10",
    texto: "No tiene boca. Tampoco la necesita: absorbe tu comida a través de su piel, directamente de tu sangre. Tú comes, pero quien se alimenta es él. Y no notas nada.",
    rayosX: true,
    gusano: { fase: "enrollado", crecer: [0.15, 0.3] },
    camara: { desde: [-0.7, 0.2, 1.3], hasta: [-0.7, 0.15, 1.05], mira: [-0.6, 0.05, 0], fov: 34, orbita: 0.12 },
    tarjeta: { titulo: "SIN BOCA", cifra: "0", detalle: "se alimenta por la piel", en: 0.6, barras: [] },
  },
  {
    id: "e11",
    texto: "Durante semanas crece y crece, enrollado como una madeja, hasta ocupar casi todo tu abdomen. Y tú, mientras tanto, sigues como si nada.",
    rayosX: true,
    gusano: { fase: "enrollado", crecer: [0.3, 1] },
    camara: { desde: [0.6, 1.35, 3.5], hasta: [0.55, 1.1, 3.1], mira: [0.5, 0.0, 0], orbita: 0.2 },
    graficos: [{ tipo: "semanas", en: 0.2, hasta: 8 }],
    tarjeta: { titulo: "LONGITUD DEL GUSANO", cifra: "×3", detalle: "hasta tres veces tu cuerpo", en: 3.4 },
  },
  {
    id: "e12",
    texto: "Sigues cazando, pero ahora cazas para dos. Y cuanto más come él, menos te queda a ti. Te estás vaciando por dentro, poco a poco, sin saberlo.",
    anim: { caminar: true },
    lento: 0.6,
    mantis: { pos: [-0.6, 0, 0], hasta: [0.2, 0, 0] },
    camara: { desde: [2.8, 0.4, 3.6], hasta: [2.4, 0.35, 3.1], mira: [0.0, 0.2, 0], fov: 38, orbita: 0.15 },
    graficos: [{ tipo: "energia", en: 0.8 }],
  },
  // ───────────── Bloque 4 · El brillo
  {
    id: "e13",
    texto: "Pero lo más inquietante llega cuando el gusano está listo para salir: algo cambia en tu cabeza.",
    escenario: "orilla",
    luz: "atardecer",
    camara: { desde: [4.6, -1.3, 2.3], hasta: [4.0, -1.25, 2.0], mira: [0.3, 1.0, 0], fov: 44, orbita: 0.12 },
    anim: { cabeza: -0.4 },
    rotulo: { texto: "¿POR QUÉ EL AGUA?", en: 1.6 },
  },
  {
    id: "e14",
    texto: "El agua refleja la luz de una forma muy especial: la hace vibrar en horizontal. Tú nunca le habías prestado la menor atención. Pero de repente, ese brillo te atrae como un imán, y no puedes dejar de mirarlo.",
    escenario: "orilla",
    luz: "atardecer",
    camara: { desde: [-2.2, 0.9, 3.4], hasta: [-1.8, 0.8, 3.0], mira: [1.4, -1.0, 0], fov: 44, orbita: 0.1 },
    graficos: [{ tipo: "polarizada", en: 0.3 }],
  },
  {
    id: "e15",
    texto: "Y esto no es ninguna teoría. Unos científicos de Japón lo comprobaron en 2021: las mantis infectadas caminan hacia ese brillo una y otra vez. Las mantis sanas, en cambio, no le hacen ni caso.",
    escenario: "orilla",
    luz: "atardecer",
    anim: { caminar: true },
    mantis: { pos: [-0.7, 0, 0], hasta: [0.3, 0, 0] },
    camara: { desde: [-3.2, 0.7, 3.2], hasta: [-2.6, 0.6, 2.8], mira: [0.2, 0.2, 0], fov: 40, orbita: 0.12 },
    graficos: [{ tipo: "fuente", en: 1.0, texto: "Obayashi et al. · Universidad de Kobe · Current Biology, 2021" }],
  },
  // ───────────── Bloque 5 · El salto
  {
    id: "e16",
    texto: "Así que trepas a la piedra más alta de la orilla. Debajo, el agua brilla cada vez más fuerte. Te está llamando.",
    escenario: "orilla",
    luz: "atardecer",
    anim: { caminar: true },
    mantis: { pos: [-0.5, -0.22, 0], hasta: [0.45, 0, 0], inclina: 0.18 },
    camara: { desde: [3.4, -1.2, 2.6], hasta: [3.0, -1.1, 2.3], mira: [0.1, 0.3, 0], fov: 42, orbita: -0.12 },
  },
  {
    id: "e17",
    texto: "Te asomas al borde, tomas impulso… y saltas.",
    escenario: "orilla",
    luz: "atardecer",
    lento: 0.45,
    mantis: { pos: [0.45, 0, 0] },
    anim: { salto: { en: 0.2, hasta: [2.9, -1.55, 0.2], altura: 0.9 } },
    camara: { desde: [1.6, -0.5, 7.2], hasta: [1.8, -0.6, 6.6], mira: [1.3, -0.5, 0], mira2: [2.2, -1.1, 0], fov: 46 },
  },
  {
    id: "e18",
    texto: "En cuanto tocas el agua, el gusano empieza a salir por la punta de tu abdomen. Y sigue saliendo. Y sigue. Y sigue. Al final, es tres veces más largo que tu propio cuerpo.",
    escenario: "bajo_superficie",
    anim: { clip: "flotar" },
    mantis: { pos: [0, 0.38, 0] },
    actores: [{ tipo: "gusano", pos: [-1.12, 0.38, 0.0], en: 0.6, dura: 6.5 }],
    camara: { desde: [-0.6, -1.5, 2.2], hasta: [-0.7, -1.3, 1.9], mira: [-0.9, -0.1, 0], fov: 50, orbita: 0.15 },
    etiquetas: [{ texto: "EL PARÁSITO SALE", ancla: [-1.3, -0.5, 0.05], caja: [0.58, 0.14], en: 1.8, color: AMARILLO }],
    imagenReal: { archivo: "gordiano.mp4", en: 3.2, zoom: 1.0, credito: "Traumrune · Wikimedia Commons · CC BY-SA 3.0" },
  },
  {
    id: "e19",
    texto: "Él se aleja nadando para buscar pareja y poner sus propios huevos. Y tú te quedas ahí, flotando en la superficie, vacía, agotada… y a la vista de todos.",
    escenario: "bajo_superficie",
    anim: { clip: "flotar" },
    mantis: { pos: [0, 0.38, 0] },
    actores: [{ tipo: "gusano", pos: [-0.3, -0.9, 1.1], hasta: [-2.8, -1.35, 0.1], escala: 1.3, grosor: 0.035, luz: 2 }],
    camara: { desde: [1.2, -0.9, 3.8], hasta: [0.7, -1.0, 3.4], mira: [-0.5, -0.2, 0.4], mira2: [-1.5, -0.7, 0.2], fov: 48 },
  },
  {
    id: "e20",
    texto: "Y aquí viene lo más cruel: en algunos arroyos de Japón, los insectos que estos gusanos empujan al agua son hasta el sesenta por ciento de todo lo que comen las truchas en un año. Tú no eras la protagonista de esta historia. Eras la comida.",
    escenario: "bajo_superficie",
    anim: { clip: "flotar" },
    mantis: { pos: [0, 0.38, 0], desaparece: 5.3 },
    // sube en diagonal desde abajo a la derecha y llega con el hocico a la mantis (centro = boca − 1,9 × dirección)
    actores: [{ tipo: "trucha", pos: [6.0, -3.2, -0.6], hasta: [1.55, -0.6, -0.15], luego: [-3.5, -3.2, -1.6], inclinar: true, escala: 1.2, en: 0.5, dura: 4.8, luz: 4 }],
    camara: { desde: [0.0, -2.6, 5.4], hasta: [0.2, -2.2, 4.6], mira: [0.6, -1.4, 0], mira2: [0.2, -0.4, 0], fov: 50 },
    tarjeta: { titulo: "DIETA ANUAL DE LA TRUCHA", cifra: "60 %", detalle: "insectos empujados al agua por gusanos", en: 6.2, barras: [] },
  },
  {
    id: "e21",
    texto: "Tú solo eras el camino. Y en el fondo del río, entre las piedras, el ciclo… vuelve a empezar.",
    escenario: "fondo_rio",
    mantis: { oculta: true },
    actores: [{ tipo: "huevos", pos: [0, -0.4, 0] }],
    camara: { desde: [1.1, 0.25, 1.9], hasta: [1.8, 0.6, 2.9], mira: [0, -0.15, 0], fov: 40, orbita: -0.25 },
  },
  // ───────────── Cierre
  {
    id: "e22",
    texto: "Y ahora dime tú: ¿qué animal quieres ser en el próximo vídeo? Déjalo en los comentarios, y te lo cuento desde dentro.",
    camara: { desde: [-0.3, 1.2, 6.4], hasta: [-0.3, 1.1, 6.0], mira: [-0.4, 0.4, 0], orbita: 0.2 },
    graficos: [{ tipo: "cierre", en: 0.0, pregunta: "¿Qué animal quieres ser en el próximo vídeo?" }],
  },
];

// ───────────── Short vertical 9:16 (≈ 40 s): planos propios (ids «s…»), texto condensado y gancho en el primer segundo.
// En vertical el encuadre es más estrecho: `vertical()` aleja la cámara del punto al que mira y recoloca las cajas.
const base = (id: string) => GUION.find((b) => b.id === id)!;
export const SHORT: Beat[] = [
  // en vertical, mejor de tres cuartos: el cuerpo largo del animal se acorta en la imagen
  vertical(base("e02"), "s01", "Dentro de esta mantis vive un gusano tres veces más largo que ella. Y tiene un plan: obligarla a ahogarse.", {
    camara: { desde: [2.9, 1.25, 3.6], hasta: [2.6, 1.1, 3.2], mira: [-0.3, 0.3, 0], fov: 40, orbita: 0.15 },
  }),
  vertical(base("e10"), "s02", "No tiene boca. Se alimenta de su sangre a través de la piel. Ella come, pero quien crece es él."),
  vertical(base("e15"), "s03", "Cuando está listo, le cambia el cerebro: el brillo del agua la atrae como un imán."),
  vertical(base("e17"), "s04", "Trepa, se asoma… y salta."),
  vertical(base("e18"), "s05", "Al tocar el agua, el gusano sale por la punta de su abdomen. Y sigue saliendo.", { imagenReal: undefined }),
  vertical(base("e22"), "s06", "¿Qué animal quieres ser en el próximo vídeo? Déjalo en los comentarios."),
];

/** Copia un plano del vídeo largo para el Short: id y texto propios, cámara más lejos (×1,7) y cajas a la izquierda.
 *  `cambios.camara` sustituye a la cámara alejada. */
function vertical(b: Beat, id: string, texto: string, cambios: Partial<Beat> = {}): Beat {
  const lejos = (p: [number, number, number], m: [number, number, number]) => p.map((v, i) => m[i] + (v - m[i]) * 1.7) as [number, number, number];
  const c = b.camara;
  return {
    ...b,
    id,
    texto,
    etiquetas: b.etiquetas?.map((e, i) => ({ ...e, caja: [0.07, 0.62 + i * 0.12] as [number, number], tam: Math.min(e.tam ?? 64, 72) })),
    graficos: b.graficos?.filter((g) => g.tipo === "fuente" || g.tipo === "cierre"),
    ...cambios,
    camara: cambios.camara ?? { ...c, desde: lejos(c.desde, c.mira), hasta: lejos(c.hasta, c.mira2 ?? c.mira) },
  };
}
