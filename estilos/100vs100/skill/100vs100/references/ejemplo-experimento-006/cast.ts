import type { KidLook } from "../three/Kid";
import type { IslandKey } from "./types";

// A named character: look (any skin tone, height 0.8–1.25, build 0.8–1.5, hairStyle short/long/bun/bald/curly,
// beard, glasses) + island + optional nationality (country name and flag colours for the character card).
export type CharLook = KidLook & {
  name: string;
  island: IslandKey;
  country?: string;
  flag?: string[]; // 2–3 colours, top to bottom
  noCrew?: boolean; // never boards the ship (babies, characters who died)
};

// Experimento 006 · «100 náufragos: Democracia vs un Rey». Las dos islas tienen a las MISMAS 100 personas
// (misma semilla); solo cambia cómo se decide. A = Democracia (asamblea y votación) · B = el Rey Braulio.
// Cada personaje tiene dos ids: el mismo aspecto y una vida distinta en cada isla.
// Toño es el personaje fijo del canal (gorra roja, gafas, bigote): cameo en cada experimento.
const BRAULIO = { skin: "#d9a074", hair: "#2a1a10", height: 1.08, build: 1.0, hairStyle: "curly" as const, mustache: true };
const ERNESTO = { skin: "#c98e63", hair: "#1c1c1c", height: 1.12, build: 1.05, glasses: true, beard: true };
const ROSA = { skin: "#e8b48a", hair: "#a9a9a9", height: 0.88, build: 1.25, hairStyle: "bun" as const };
const MARISOL = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.95, hairStyle: "long" as const };
const TONO = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.92, build: 1.35, glasses: true, mustache: true, cap: "#e63946" };
const GUARD = { pants: "#3a3a3a", shoes: "#3b2414", guard: "#ffb020" };

export const CAST: Record<string, CharLook> = {
  // ---- Isla A · Democracia ----
  braulioA: { name: "BRAULIO", island: "A", ...BRAULIO, shirt: "#3a86c8", pants: "#2d3b55" },
  ernestoA: { name: "ERNESTO", island: "A", noCrew: true, ...ERNESTO, shirt: "#f2f2f2", pants: "#33415c", sash: "#35d0e0" },
  ernestoC: { name: "ERNESTO", island: "A", ...ERNESTO, shirt: "#f2f2f2", pants: "#33415c" },
  rosaA: { name: "DOÑA ROSA", island: "A", ...ROSA, shirt: "#e07a9a", pants: "#4a3b2a", bag: "#c49a5a" },
  marisolA: { name: "MARISOL", island: "A", ...MARISOL, shirt: "#2fb5a8", pants: "#33415c" },
  julianA: { name: "JULIÁN", island: "A", noCrew: true, skin: "#c98e63", hair: "#1c1c1c", shirt: "#ffd23f", pants: "#ffd23f" },
  julianA4: { name: "JULIÁN", island: "A", skin: "#c98e63", hair: "#1c1c1c", shirt: "#ffd23f", pants: "#2d3b55", height: 0.8 },
  pepeA: { name: "DON PEPE", island: "A", skin: "#f0c9a0", hair: "#d8d8d8", height: 1.0, build: 1.35, hairStyle: "bald", mustache: true, shirt: "#8e5bd0", pants: "#3a3a3a", sash: "#35d0e0" },
  tereA: { name: "DOÑA TERE", island: "A", skin: "#d9a074", hair: "#6b3a1e", height: 0.95, hairStyle: "long", shirt: "#f28b3c", pants: "#33415c", sash: "#35d0e0" },
  tonoA: { name: "TOÑO", island: "A", ...TONO, shirt: "#f2c94c", pants: "#3a3a3a" },
  // ---- Isla B · el Rey ----
  braulioB: { name: "BRAULIO", island: "B", ...BRAULIO, shirt: "#7b2cbf", pants: "#3a2a4a", crown: "#ffd23f", cape: "#b3262f", shoes: "#ffd23f" },
  ernestoB: { name: "ERNESTO", island: "B", ...ERNESTO, shirt: "#a1887f", pants: "#4a3b2a" },
  // variante del final: el rey es el más listo y casi sin ambición
  ernestoK: { name: "REY ERNESTO", island: "B", noCrew: true, ...ERNESTO, shirt: "#7b2cbf", pants: "#3a2a4a", crown: "#ffd23f", cape: "#b3262f" },
  rosaB: { name: "DOÑA ROSA", island: "B", noCrew: true, ...ROSA, shirt: "#e07a9a", pants: "#4a3b2a", bag: "#c49a5a" },
  marisolB: { name: "MARISOL", island: "B", ...MARISOL, shirt: "#2fb5a8", pants: "#33415c" },
  julianB: { name: "JULIÁN", island: "B", noCrew: true, skin: "#c98e63", hair: "#1c1c1c", shirt: "#ffd23f", pants: "#ffd23f" },
  julianB8: { name: "JULIÁN", island: "B", skin: "#c98e63", hair: "#1c1c1c", shirt: "#ffd23f", pants: "#4a3b2a", height: 0.95 },
  tonoB: { name: "TOÑO", island: "B", ...TONO, shirt: "#7b2cbf", pants: "#3a3a3a" },
  // los seis guardias del Rey
  ramiro: { name: "RAMIRO", island: "B", ...GUARD, skin: "#c98e63", hair: "#1c1c1c", shirt: "#b3262f", build: 1.3, height: 1.15 },
  nancy: { name: "NANCY", island: "B", ...GUARD, skin: "#e8b48a", hair: "#6b3a1e", shirt: "#b3262f", hairStyle: "long" },
  guero: { name: "EL GÜERO", island: "B", ...GUARD, skin: "#f0c9a0", hair: "#e9c46a", shirt: "#b3262f", build: 1.15 },
  beto: { name: "BETO", island: "B", ...GUARD, skin: "#b97a4f", hair: "#1c1c1c", shirt: "#b3262f", build: 1.4, beard: true },
  javi: { name: "JAVI", island: "B", ...GUARD, skin: "#d9a074", hair: "#2a1a10", shirt: "#b3262f", height: 1.2 },
  ivette: { name: "IVETTE", island: "B", ...GUARD, skin: "#c98e63", hair: "#2a1a10", shirt: "#b3262f", hairStyle: "bun" },
};

// Ropa de los figurantes de cada isla: en la del Rey, parte de la gente va con ropa gastada y pañuelo.
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: {}, share: 0 },
  B: { look: { shirt: "#a1887f", pants: "#4a3b2a" }, share: 0.45 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
