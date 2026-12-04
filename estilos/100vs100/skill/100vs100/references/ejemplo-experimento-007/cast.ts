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

// Experimento 007. Las dos islas tienen a las MISMAS 100 personas; solo cambia dónde crecieron sus primeros 20 años.
// A = Pueblo (sombrero de paja, ropa de campo) · B = Ciudad (tenis blancos, sudaderas). Cada personaje tiene dos ids:
// la misma cara con la ropa de su vida en cada isla. Toño (gorra roja, gafas, bigote) es el personaje fijo del canal.
const LUPITA = { skin: "#d9a074", hair: "#2a1a10", height: 0.95, hairStyle: "long" as const };
const BETO = { skin: "#c98e63", hair: "#1c1c1c", height: 1.12, build: 1.15, beard: true };
const RAMON = { skin: "#b97a4f", hair: "#3b2414", height: 1.05, build: 1.1, mustache: true, sidePart: true };
const ROSA = { skin: "#f0c9a0", hair: "#6b3a1e", height: 0.92, hairStyle: "bun" as const };
const TONO = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.92, build: 1.35, glasses: true, mustache: true, cap: "#e63946" };
const STRAW = "#e2c46a";

export const CAST: Record<string, CharLook> = {
  // Lupita: hija de campesinos en el pueblo · barista en la ciudad
  lupitaA: { name: "LUPITA", island: "A", ...LUPITA, shirt: "#5fa83f", pants: "#6b4a2b", hat: STRAW, shoes: "#5c3a20" },
  lupitaB: { name: "LUPITA", island: "B", ...LUPITA, shirt: "#2b2f36", pants: "#33415c", apron: "#8a5a33", shoes: "#f5f5f5" },
  // Beto: carpintero en el pueblo · técnico de aires acondicionados en la ciudad
  betoA: { name: "BETO", island: "A", ...BETO, shirt: "#c0392b", pattern: "plaid", pattern2: "#2b2f36", pants: "#4a3b2a", toolbelt: "#8a5a33", shoes: "#5c3a20" },
  betoB: { name: "BETO", island: "B", ...BETO, shirt: "#2b67b0", pants: "#2b67b0", toolbelt: "#3d4450", collar: "#f2f2f2", shoes: "#2b2f36" },
  // Don Ramón: el mayor del barco (34 años), jefe en las dos islas
  ramonA: { name: "DON RAMÓN", island: "A", ...RAMON, shirt: "#f4efe2", pants: "#4a3b2a", hat: STRAW, shoes: "#5c3a20" },
  ramonB: { name: "DON RAMÓN", island: "B", ...RAMON, shirt: "#8fb3d9", pants: "#2d3b55", collar: "#f2f2f2", shoes: "#2b2f36" },
  // Rosa: la primera mamá de cada isla
  rosaA: { name: "ROSA", island: "A", ...ROSA, shirt: "#f28bb0", pants: "#6b4a2b", noCrew: true },
  rosaB: { name: "ROSA", island: "B", ...ROSA, shirt: "#f28bb0", pants: "#33415c", shoes: "#f5f5f5", noCrew: true },
  // los bebés de Rosa (mismo bebé, distinto nombre)
  chuy: { name: "CHUY", island: "A", skin: "#f0c9a0", hair: "#6b3a1e", shirt: "#ffd23f", pants: "#6b4a2b", noCrew: true },
  thiago: { name: "THIAGO M.", island: "B", skin: "#f0c9a0", hair: "#6b3a1e", shirt: "#4fa8ff", pants: "#33415c", shoes: "#f5f5f5", noCrew: true },
  // Toño: pastor de cabras en el pueblo · el de sistemas en la ciudad
  tonoA: { name: "TOÑO", island: "A", ...TONO, shirt: "#8a6a42", pants: "#4a3b2a", shoes: "#5c3a20" },
  tonoB: { name: "TOÑO", island: "B", ...TONO, shirt: "#5f666e", pants: "#2d3b55", hood: true, shoes: "#f5f5f5" },
  // las dos familias que se pelean por el agua del arrozal (pueblo, año 6)
  perez: { name: "SR. PÉREZ", island: "A", skin: "#c98e63", hair: "#1c1c1c", shirt: "#ff9f43", pants: "#4a3b2a", hat: STRAW, build: 1.2, mustache: true },
  gomez: { name: "SR. GÓMEZ", island: "A", skin: "#e8b48a", hair: "#3b2414", shirt: "#7986cb", pants: "#4a3b2a", hat: STRAW, height: 1.1 },
};

// What the unnamed islanders of each side wear (close-up crowds and the little people on the map).
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: { hat: STRAW }, share: 0.55 },
  B: { look: { shoes: "#f5f5f5", hood: true }, share: 0.45 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
