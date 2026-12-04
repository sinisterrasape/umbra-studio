// Demo v2.1 (meta = torre): personajes diversos, acciones (pescar con coco, protestar con cartel, pelear,
// enfermar, morir + tumba, bebé), objetos en el suelo, decorados "field" y "build", y fuegos artificiales.
// Úsalo como referencia de sintaxis; no es un vídeo completo.
import type { Beat } from "./types";
export const GUION: Beat[] = [
  { week: 0, hold: 3, scene: { kind: "set", set: "beach", island: "B", cast: [{ id: "juan", pose: "fish", tag: "JUAN", prop: "coconut" }, { id: "amara", pose: "eat", tag: "AMARA" }, { id: "yuki", pose: "carry", prop: "fish", tag: "YUKI" }], props: [{ id: "fishpile", x: 3, z: 2 }, { id: "cocopile", x: -4, z: 2 }] },
    ficha: { id: "juan", line1: "PESCA CON COCOS", line2: "1,95 m" }, text: "Juan usa cocos para pescar." },
  { week: 10, hold: 3, scene: { kind: "set", set: "field", island: "B", cast: [{ id: "bruno", pose: "protest", sign: "¡MÁS COMIDA!" }, { id: "yuki", pose: "protest", sign: "¡NO AL RANKING!" }, { id: "gus", pose: "fight" }, { id: "dani", pose: "fight", expr: "angry" }, { id: "lola", pose: "sick" }, { id: "amara", pose: "crouch", prop: "seed" }], props: [{ id: "banner", x: 0, z: -4, text: "ASAMBLEA" }, { id: "crop", x: 5, z: -2 }] },
    text: "Protestas, peleas y enfermedades." },
  { week: 20, hold: 3, scene: { kind: "set", set: "field", island: "A", time: "dusk", cast: [{ id: "teo", pose: "dead" }, { id: "nuria", pose: "shake", expr: "sad" }, { id: "iker", pose: "stand", prop: "baby", expr: "happy" }, { id: "bebe", pose: "sit", size: 0.5 }], props: [{ id: "grave", x: 3.5, z: -2 }, { id: "cradle", x: -3.5, z: 1 }] },
    text: "Muere uno, nace otro." },
  { week: 30, hold: 3, scene: { kind: "set", set: "build", island: "A", hull: 0.55, cast: [{ id: "mateo", pose: "hammer" }, { id: "iker", pose: "chop" }], crowd: 3 },
    text: "La torre crece." },
  { week: 400, hold: 3, scene: { kind: "map", view: "A", finish: "A" }, label: { text: "TORRE TERMINADA", color: "A" },
    text: "Torre terminada." },
];
export const ttsText = (b: Beat) => b.text.replace(/\*/g, "");
