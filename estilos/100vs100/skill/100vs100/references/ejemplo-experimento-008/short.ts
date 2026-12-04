import type { Beat } from "./types";

// Short vertical (~45 s) del Experimento 008. Llega hasta el año 550 (los trabajadores ya tienen rey, pero ni un siervo)
// y corta en la apuesta «¿llegan al año 1.000 sin siervos?» sin revelar el volcán ni el año 1.000.
const PHRASE = "«TIENEN HAMBRE PORQUE SON FLOJOS»";
export const SHORT: Beat[] = [
  { week: 0, scene: { kind: "set", set: "beach", island: "A", cast: [{ id: "chencho", pose: "sleep", hammock: true }, { id: "tonoA", pose: "sleep", hammock: true }], crowd: 3, crowdPose: "sleep" },
    label: { text: "100 FLOJOS", color: "A" },
    text: "Puse a *cien flojos* en una isla donde la comida cae de los árboles." },
  { week: 0, scene: { kind: "set", set: "quarry", island: "B", time: "dusk", cast: [{ id: "marta", pose: "carry", prop: "stone" }, { id: "celso", pose: "carry", prop: "log" }], crowd: 3, crowdPose: "work" },
    label: { text: "100 TRABAJADORES", color: "B" },
    text: "Y a *cien trabajadores* en una isla idéntica. Durante mil años." },
  { week: 1, scene: { kind: "map", view: "both" }, fx: "work", names: ["FLOJOS", "TRABAJADORES"], count: [18, 100],
    text: "Los flojos trabajan *dieciocho*. Los trabajadores, cien." },
  { week: 58, scene: { kind: "set", set: "garden", island: "A", cast: [{ id: "chencho", pose: "crouch", prop: "coa", tag: "CHENCHO" }], props: [{ id: "yucapile", x: 3.6, z: 1 }] },
    stamp: "PRIMER CAMPO",
    text: "Y el primer campo lo inventa el más flojo de todos: *Chencho*, por flojera de caminar." },
  { week: 70, mood: "tense", scene: { kind: "set", set: "jungle", island: "A", time: "dusk", blight: true, cast: [{ id: "anselmo", pose: "shake", expr: "surprised" }], props: [{ id: "deadtree", x: 4, z: -2 }] },
    chips: [{ icon: "bug", text: "MUEREN 9 DE CADA 10 ÁRBOLES", color: "red" }],
    text: "Año setenta: una plaga mata *nueve de cada diez* árboles." },
  { week: 70.4, scene: { kind: "set", set: "field", island: "A", time: "dusk", cast: [{ id: "anselmo", pose: "shake", expr: "sad" }], props: [{ id: "grave", x: 3, z: -2 }, { id: "grave", x: 4.6, z: -2 }, { id: "grave", x: 6.2, z: -2 }] },
    chips: [{ icon: "grave", text: "−28 DE HAMBRE", color: "red" }],
    text: "Los flojos no guardaban nada: *veintiocho* mueren de hambre." },
  { week: 71, scene: { kind: "set", set: "hut", island: "A", cast: [{ id: "chencho", pose: "point", expr: "angry" }, { id: "anselmo", pose: "shake", expr: "sad" }], props: [{ id: "yucapile", x: 4.2, z: -1.5 }] },
    stamp: PHRASE,
    text: "Chencho, con su granero lleno, les dice: «Tienen hambre *porque son flojos*»." },
  { week: 72, scene: { kind: "map", view: "A" }, progress: true, chips: [{ icon: "chain", text: "TRABAJAN PARA CHENCHO", color: "red" }],
    text: "Y desde ese día, un pueblo entero *trabaja para él*." },
  { week: 72.5, scene: { kind: "set", set: "kitchen", island: "B", cast: [{ id: "celso", pose: "point", expr: "happy" }, { id: "tonoB", pose: "carry", prop: "basket" }], props: [{ id: "granary", x: 4.5, z: -0.5 }, { id: "sacks", x: -4, z: -1 }] },
    chips: [{ icon: "granary", text: "GRANEROS LLENOS", color: "B" }],
    text: "Los trabajadores, en cambio, tenían los graneros *llenos*. Nadie tocó ninguna puerta." },
  { week: 550, mood: "tense", scene: { kind: "set", set: "palace", island: "B", hull: 0.6, cast: [{ id: "reyBruno", pose: "cheer" }], crowd: 3, crowdPose: "cheer" },
    chips: [{ icon: "crown", text: "AÑO 540: UN REY", color: "B" }, { icon: "chain", text: "SIERVOS: 0", color: "B" }],
    text: "Quinientos años después ya tienen rey… pero *ni un solo siervo*. Todavía." },
  { week: 550, scene: { kind: "map", view: "B" }, hold: 4.5, fx: "quiz", fxTitle: "¿LLEGAN AL AÑO 1.000 SIN SIERVOS?", names: ["SÍ, AGUANTAN", "NO, CAEN"],
    text: "¿Llegarán los trabajadores al año mil *sin un solo siervo*? El final te va a sorprender." },
  { week: 550, mood: "triumph", scene: { kind: "card", title: "VÍDEO COMPLETO", sub: "en el canal · Experimento 008", tone: "gold" }, hold: 2.5,
    text: "Míralo completo en mi canal." },
];
