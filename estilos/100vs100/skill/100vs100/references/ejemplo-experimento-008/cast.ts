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

// Experimento 008. A = 100 flojos (camisas de flores, sombrero de paja, huaraches) · B = 100 trabajadores
// (camisa de mezclilla, cinturón de herramientas, botas). 1.000 años: cada siglo tiene sus personajes.
// Toño (gorra roja, gafas, bigote) es el personaje fijo del canal: sale en las dos islas.
const STRAW = "#e2c46a";
const SANDAL = "#8a5a33";
const BOOT = "#3b2414";
const DENIM = "#2b67b0";
const TONO = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.92, build: 1.35, glasses: true, mustache: true, cap: "#e63946" };
const CHENCHO = { skin: "#c98e63", hair: "#1c1c1c", height: 1.0, build: 1.2 };
const FERMIN = { skin: "#e8b48a", hair: "#3b2414", height: 1.08, build: 1.25, beard: true, sidePart: true };
const BRUNO = { skin: "#b97a4f", hair: "#1c1c1c", height: 1.15, build: 1.35, beard: true };

export const CAST: Record<string, CharLook> = {
  // ---------------- ISLA FLOJA ----------------
  // Chencho: el más flojo de la isla (trabaja 14). Camisa de flores, sombrero de paja y huaraches. Inventa la agricultura.
  chencho: { name: "CHENCHO", island: "A", ...CHENCHO, mustache: true, shirt: "#ff8fa3", pattern: "floral", pattern2: "#ffffff", pants: "#d8bd7c", hat: STRAW, shoes: SANDAL },
  // su nieto (año ~300): la misma cara y la misma camisa de flores
  chenchito: { name: "NIETO DE CHENCHO", island: "A", ...CHENCHO, height: 0.95, shirt: "#7fd1c4", pattern: "floral", pattern2: "#ffffff", pants: "#d8bd7c", shoes: SANDAL },
  // don Anselmo: jefe de Bahía Chica (año 70), canoso y con barba; su hijo Nico
  anselmo: { name: "DON ANSELMO", island: "A", skin: "#b97a4f", hair: "#9e9e9e", beard: true, build: 1.1, shirt: "#f4efe2", pants: "#4a3b2a", hat: STRAW, shoes: SANDAL },
  nico: { name: "NICO", island: "A", skin: "#b97a4f", hair: "#1c1c1c", shirt: "#ffd23f", pants: "#4a3b2a", noCrew: true },
  // Fermín: jefe de Loma Llena (año 500) y después el rey Fermín I
  fermin: { name: "FERMÍN", island: "A", ...FERMIN, shirt: "#8e44ad", pants: "#2d3b55", shoes: SANDAL },
  reyFermin: { name: "REY FERMÍN I", island: "A", ...FERMIN, shirt: "#8e44ad", pants: "#2d3b55", crown: "#ffd23f", cape: "#b3262f", shoes: "#2b2f36" },
  // Ciro: guardián del granero real de Loma Llena (año 650). Trabaja 2. Banda dorada.
  ciro: { name: "CIRO", island: "A", skin: "#d9a074", hair: "#2a1a10", hairStyle: "bald", glasses: true, build: 1.45, shirt: "#5c3a20", pants: "#2d3b55", sash: "#ffd23f", shoes: "#2b2f36" },
  // un jefe de aldea que le pide rebaja a Ciro (trabaja 80)
  pedro: { name: "DON PEDRO", island: "A", skin: "#8d5a3b", hair: "#1c1c1c", mustache: true, shirt: "#a1887f", pants: "#4a3b2a", hat: STRAW, shoes: SANDAL },
  // capitán de los barcos de especias (año 610)
  capitan: { name: "CAPITÁN", island: "A", skin: "#f0c9a0", hair: "#d8a04a", beard: true, height: 1.12, shirt: "#1d3557", pants: "#f2f2f2", guard: "#9aa3ad", shoes: "#2b2f36" },
  // Tadeo: jefe de Bahía Chica en el año 997: «¡basta!»
  tadeo: { name: "TADEO", island: "A", skin: "#8d5a3b", hair: "#1c1c1c", beard: true, height: 1.15, build: 1.2, shirt: "#c0392b", pants: "#4a3b2a", hat: STRAW, shoes: SANDAL },
  // el rey de Loma Llena en el año 1.000: ropa blanca impecable, nunca ha tocado la tierra
  reyMil: { name: "REY DE LOMA LLENA", island: "A", skin: "#e8b48a", hair: "#3b2414", sidePart: true, height: 1.05, shirt: "#f8f8f0", pants: "#f8f8f0", crown: "#ffd23f", cape: "#6a1b9a", shoes: "#f2f2f2" },
  // Toño flojo: récord de siesta
  tonoA: { name: "TOÑO", island: "A", ...TONO, shirt: "#4fc3f7", pattern: "floral", pattern2: "#ffffff", pants: "#d8bd7c", shoes: SANDAL },

  // ---------------- ISLA TRABAJADORA ----------------
  // Marta: jefa de Puerto Firme (año 0). Mezclilla, cinturón de herramientas y botas.
  marta: { name: "MARTA", island: "B", skin: "#c98e63", hair: "#1c1c1c", hairStyle: "bun", shirt: DENIM, pants: "#33415c", toolbelt: "#8a5a33", shoes: BOOT },
  // Celso: levanta el primer granero en el año 1
  celso: { name: "CELSO", island: "B", skin: "#f0c9a0", hair: "#6b3a1e", beard: true, build: 1.15, shirt: "#e67e22", pattern: "plaid", pattern2: "#2b2f36", pants: "#33415c", toolbelt: "#8a5a33", shoes: BOOT },
  // Bruno: jefe de Cerro Alto, gana la guerra de los graneros y se corona en el año 540
  bruno: { name: "BRUNO", island: "B", ...BRUNO, shirt: "#37474f", pants: "#33415c", guard: "#9aa3ad", shoes: BOOT },
  reyBruno: { name: "REY BRUNO", island: "B", ...BRUNO, shirt: "#37474f", pants: "#33415c", guard: "#9aa3ad", crown: "#ffd23f", cape: "#1d3557", shoes: BOOT },
  // doña Inés: jefa de Lomas del Este (año 700), trabaja 95
  ines: { name: "DOÑA INÉS", island: "B", skin: "#8d5a3b", hair: "#2a1a10", hairStyle: "long", shirt: DENIM, pants: "#33415c", hat: STRAW, toolbelt: "#8a5a33", shoes: BOOT },
  // Ignacio: guardián del granero real de Cerro Alto (año 700)
  ignacio: { name: "IGNACIO", island: "B", skin: "#e8b48a", hair: "#3b2414", sidePart: true, glasses: true, build: 1.3, shirt: "#2b2f36", pants: "#33415c", sash: "#ffd23f", shoes: "#2b2f36" },
  // Toño trabajador: cuenta costales en el granero
  tonoB: { name: "TOÑO", island: "B", ...TONO, shirt: DENIM, pants: "#33415c", toolbelt: "#8a5a33", shoes: BOOT },
};

// What the unnamed islanders of each side wear (close-up crowds and the little people on the map).
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: { pattern: "floral", pattern2: "#ffffff", hat: STRAW, shoes: SANDAL }, share: 0.5 },
  B: { look: { toolbelt: "#8a5a33", shoes: BOOT, shirt: DENIM }, share: 0.45 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f", "#8d5a3b"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
