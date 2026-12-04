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

// Experimento 004. A = isla Gen Z (nacidos ~2005), B = isla Boomers (las MISMAS personas, nacidas ~1955).
// Cada pareja de gemelos comparte piel, altura y complexión; cambian ropa, peinado y nombre de época.
export const CAST: Record<string, CharLook> = {
  // --- Gen Z ---
  kevin: { name: "KEVIN", island: "A", shirt: "#5b6573", pants: "#3a4a6b", hair: "#1c1c1c", skin: "#c98e63", height: 1.05, build: 0.9, hairStyle: "curly", hood: true, shoes: "#ffffff", bag: "#e8dcc0" },
  santi: { name: "SANTI", island: "A", shirt: "#8e5cc4", pants: "#2d2d2d", hair: "#3b2414", skin: "#e8b48a", height: 1.1, glasses: true, shoes: "#f2f2f2" },
  valentina: { name: "VALENTINA", island: "A", shirt: "#f06292", pants: "#33415c", hair: "#2a1a10", skin: "#d9a074", hairStyle: "long", height: 0.95, shoes: "#ffffff" },
  britany: { name: "BRITANY", island: "A", shirt: "#ff77aa", pants: "#f2f2f2", hair: "#d8b04a", skin: "#f0c9a0", hairStyle: "bun", height: 0.92, build: 0.85, shoes: "#ffffff", bag: "#ffd1e3" },
  brayan: { name: "BRAYAN", island: "A", shirt: "#e53935", pants: "#1f2a44", hair: "#1c1c1c", skin: "#b97a4f", height: 1.0, pattern: "stripes", pattern2: "#ffffff", shoes: "#ffffff" },
  camila: { name: "CAMILA", island: "A", shirt: "#4db6ac", pants: "#3a3a3a", hair: "#1c1c1c", skin: "#c98e63", hairStyle: "long", height: 0.94, hood: true, shoes: "#ffffff" },
  nico: { name: "NICO", island: "A", shirt: "#7986cb", pants: "#2d3b55", hair: "#6b3a1e", skin: "#e8b48a", noCrew: true },
  bebe_a: { name: "LIAM", island: "A", shirt: "#bfe3ff", pants: "#bfe3ff", hair: "#2a1a10", skin: "#d9a074", noCrew: true },
  // --- Boomers (los gemelos) ---
  rigoberto: { name: "RIGOBERTO", island: "B", shirt: "#c0663a", pants: "#6b4a2b", hair: "#1c1c1c", skin: "#c98e63", height: 1.05, build: 0.9, pattern: "plaid", pattern2: "#5a2a14", flare: true, sidePart: true, mustache: true, collar: "#e9d8b8", shoes: "#3b2414" },
  anselmo: { name: "ANSELMO", island: "B", shirt: "#efe6d2", pants: "#5a4a3a", hair: "#3b2414", skin: "#e8b48a", height: 1.1, build: 1.1, collar: "#ffffff", sidePart: true, flare: true, shoes: "#3b2414" },
  remedios: { name: "REMEDIOS", island: "B", shirt: "#f2c94c", pants: "#8a5a33", hair: "#2a1a10", skin: "#d9a074", hairStyle: "bun", height: 0.95, collar: "#ffffff", flare: true },
  lupita: { name: "LUPITA", island: "B", shirt: "#9ccc65", pants: "#5a4a3a", hair: "#1c1c1c", skin: "#c98e63", hairStyle: "bun", height: 0.94 },
  cirilo: { name: "CIRILO", island: "B", shirt: "#8d6e63", pants: "#4a3b2a", hair: "#1c1c1c", skin: "#b97a4f", height: 1.0, pattern: "plaid", pattern2: "#3e2a20", flare: true, sidePart: true },
  socorro: { name: "SOCORRO", island: "B", shirt: "#ef9a9a", pants: "#6b4a2b", hair: "#3b2414", skin: "#c98e63", hairStyle: "long", height: 0.9 },
  nicanor: { name: "NICANOR", island: "B", shirt: "#a1887f", pants: "#4a3b2a", hair: "#6b3a1e", skin: "#e8b48a", mustache: true, collar: "#efe6d2", flare: true },
  bebe_b: { name: "MILAGROS", island: "B", shirt: "#fff3c4", pants: "#fff3c4", hair: "#1c1c1c", skin: "#c98e63", noCrew: true },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
