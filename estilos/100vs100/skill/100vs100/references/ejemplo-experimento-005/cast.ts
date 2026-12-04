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

// Experimento 005. Las dos islas tienen a las MISMAS 100 personas; solo cambia la carrera que estudiaron.
// A = Ingeniería (casco y chaleco) · B = Medicina (bata blanca, estetoscopio). Toño es el personaje fijo del canal
// (gorra roja, gafas, bigote): aparece de cameo en cada experimento.
const DIEGO = { skin: "#c98e63", hair: "#1c1c1c", height: 1.12, build: 1.1, beard: true };
const RODRIGO = { skin: "#e8b48a", hair: "#3b2414", height: 1.05, build: 1.2, mustache: true, hairStyle: "short" as const };
const CLARA = { skin: "#d9a074", hair: "#2a1a10", height: 0.95, hairStyle: "long" as const };
const TONO = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.92, build: 1.35, glasses: true, mustache: true, cap: "#e63946" };
const LUPITA = { skin: "#f0c9a0", hair: "#6b3a1e", height: 0.9, hairStyle: "bun" as const };

export const CAST: Record<string, CharLook> = {
  diegoA: { name: "DIEGO", island: "A", ...DIEGO, shirt: "#3a6fb0", pants: "#2d3b55", helmet: "#ffd23f", vest: "#ff7a1a", shoes: "#5c3a20" },
  rodrigoA: { name: "RODRIGO", island: "A", ...RODRIGO, shirt: "#2d4a7a", pants: "#2d4a7a", helmet: "#f2f2f2", shoes: "#3b2414" },
  claraA: { name: "CLARA", island: "A", ...CLARA, shirt: "#8e5bd0", pants: "#33415c", helmet: "#f2f2f2", vest: "#c6e83a" },
  tonoA: { name: "TOÑO", island: "A", ...TONO, shirt: "#f2c94c", pants: "#3a3a3a", vest: "#ff7a1a" },
  lupitaA: { name: "LUPITA", island: "A", ...LUPITA, shirt: "#2fb5a8", pants: "#33415c", helmet: "#ffd23f" },
  diegoB: { name: "DIEGO", island: "B", ...DIEGO, shirt: "#7fb3d5", pants: "#2d3b55", coat: true, stetho: true },
  rodrigoB: { name: "RODRIGO", island: "B", ...RODRIGO, shirt: "#3fae8f", pants: "#3fae8f", mask: true },
  claraB: { name: "CLARA", island: "B", ...CLARA, shirt: "#f28bb0", pants: "#33415c", coat: true, stetho: true },
  tonoB: { name: "TOÑO", island: "B", ...TONO, shirt: "#f2c94c", pants: "#3a3a3a", coat: true, stetho: true },
  lupitaB: { name: "LUPITA", island: "B", ...LUPITA, shirt: "#ffb74d", pants: "#4a3b2a", coat: true },
};

// What the unnamed islanders of each side wear (close-up crowds and the little people on the map).
// `share` = fraction of them dressed like that; the rest wear plain clothes.
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: { helmet: "#ffd23f", vest: "#ff7a1a" }, share: 0.7 },
  B: { look: { coat: true }, share: 0.7 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
