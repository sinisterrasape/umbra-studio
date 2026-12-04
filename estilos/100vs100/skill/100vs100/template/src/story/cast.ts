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

// Fictional characters. A = isla de los 100 primeros, B = isla de los 100 últimos.
// Add as many as the story needs; the key is the id used in guion.ts (cast: [{ id: "teo" }]).
export const CAST: Record<string, CharLook> = {
  teo: { name: "TEO", island: "A", shirt: "#f2f2f2", pants: "#2d3b55", hair: "#1c1c1c", skin: "#e8b48a" },
  nuria: { name: "NURIA", island: "A", shirt: "#2fb5a8", pants: "#33415c", hair: "#2a1a10", skin: "#d9a074", long: true },
  iker: { name: "ÍKER", island: "A", shirt: "#4a6fd1", pants: "#2d3b55", hair: "#3b2414", skin: "#f0c9a0", glasses: true },
  mateo: { name: "MATEO", island: "A", shirt: "#e46b4c", pants: "#3a3a3a", hair: "#1c1c1c", skin: "#c98e63" },
  lola: { name: "LOLA", island: "B", shirt: "#f2c94c", pants: "#4a3b2a", hair: "#6b3a1e", skin: "#e8b48a", long: true },
  gus: { name: "GUS", island: "B", shirt: "#8bc34a", pants: "#3d4a2a", hair: "#1c1c1c", skin: "#b97a4f" },
  dani: { name: "DANI", island: "B", shirt: "#ff8a65", pants: "#4a3b2a", hair: "#2a1a10", skin: "#d9a074" },
};

// Ropa de los figurantes de cada isla (cascos, batas…): share = parte que la lleva. Exp 005:
// A: { look: { helmet: "#ffd23f", vest: "#ff7a1a" }, share: 0.7 }, B: { look: { coat: true }, share: 0.7 }
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: {}, share: 0 },
  B: { look: {}, share: 0 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
