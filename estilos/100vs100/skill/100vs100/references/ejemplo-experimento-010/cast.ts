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

// Experimento 010. A = 100 cerebritos (gafas, bolígrafos en el bolsillo, batas) · B = 100 musculosos (brazos enormes,
// cinta en la frente). Toño (gorra roja, gafas, bigote) es el personaje fijo del canal: en A ganó un concurso de
// crucigramas; en B fue al gimnasio «una vez, en enero».
const TONO = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.92, build: 1.35, glasses: true, mustache: true, cap: "#e63946" };

export const CAST: Record<string, CharLook> = {
  // ---- cerebritos ----
  // Sofía: física mexicana, 31 años. La palanca del día 3, la noria y la luz.
  sofia: { name: "SOFÍA", island: "A", skin: "#d9a074", hair: "#2a1a10", hairStyle: "bun", glasses: true, height: 0.98, build: 0.9, shirt: "#7b4fd1", pants: "#2d3b55", pens: true, shoes: "#f5f5f5", country: "México", flag: ["#006847", "#ffffff", "#ce1126"] },
  // Mateo: programador chileno, 26 años. No puede con un tronco… y monta el gimnasio de piedras.
  mateo: { name: "MATEO", island: "A", skin: "#f0c9a0", hair: "#3b2414", hairStyle: "curly", glasses: true, height: 1.1, build: 0.82, shirt: "#3a3f47", pants: "#2b2f36", hood: true, shoes: "#f5f5f5", country: "Chile", flag: ["#ffffff", "#d52b1e"] },
  // Don Aurelio: profesor de matemáticas jubilado, peruano, 67 años. Calcula el puente.
  aurelio: { name: "DON AURELIO", island: "A", skin: "#c98e63", hair: "#d8d8d8", sidePart: true, beard: true, glasses: true, height: 0.95, build: 1.05, shirt: "#e8e0c8", pants: "#5c4a3a", collar: "#ffffff", pattern: "stripes", pattern2: "#c9b48a", country: "Perú", flag: ["#d91023", "#ffffff", "#d91023"] },
  // Lucía: médica colombiana, 34 años. La clínica del mes 10.
  lucia: { name: "LUCÍA", island: "A", skin: "#a8724a", hair: "#1c1c1c", hairStyle: "long", height: 1.0, shirt: "#8fd3c0", pants: "#2d3b55", coat: true, stetho: true, country: "Colombia", flag: ["#fcd116", "#003893", "#ce1126"] },
  // Toño cerebrito: ganó un concurso de crucigramas
  tonoA: { name: "TOÑO", island: "A", ...TONO, shirt: "#9fc5e8", pants: "#5c4a3a", pens: true, collar: "#ffffff" },
  // ---- musculosos ----
  // Rafa: fisicoculturista dominicano, 28 años. Puente de troncos (que se cae) y la escuela de noche.
  rafa: { name: "RAFA", island: "B", skin: "#7a4a2e", hair: "#1c1c1c", hairStyle: "bald", height: 1.2, build: 1.5, muscles: true, shirt: "#e63946", pants: "#2b2f36", headband: "#ffffff", shoes: "#f5f5f5", country: "Rep. Dominicana", flag: ["#002d62", "#ffffff", "#ce1126"] },
  // Dayana: halterista venezolana, 30 años. Líder de la isla; aprende a hacer la dinamo.
  dayana: { name: "DAYANA", island: "B", skin: "#c98e63", hair: "#2a1a10", hairStyle: "bun", height: 1.02, build: 1.25, muscles: true, shirt: "#ffd23f", pants: "#2b67b0", headband: "#e63946", shoes: "#2b2f36", country: "Venezuela", flag: ["#ffcc00", "#00247d", "#cf142b"] },
  // Don Beto: cargador del puerto, mexicano, 52 años. Sabe de cuerdas y nudos: el puente colgante.
  beto: { name: "DON BETO", island: "B", skin: "#a8724a", hair: "#5a5a5a", mustache: true, height: 0.95, build: 1.4, muscles: true, shirt: "#5b7bbf", pants: "#4a4f57", hat: "#d8bd7c", shoes: "#5c3a20", country: "México", flag: ["#006847", "#ffffff", "#ce1126"] },
  // Yeison: futbolista argentino de 22 años. El más rápido; trae los mensajes y se cae del puente.
  yeison: { name: "YEISON", island: "B", skin: "#e8b48a", hair: "#3b2414", height: 1.05, build: 1.1, muscles: true, shirt: "#74acdf", pattern: "stripes", pattern2: "#ffffff", pants: "#1d2a44", headband: "#74acdf", shoes: "#f5f5f5", country: "Argentina", flag: ["#74acdf", "#ffffff", "#74acdf"] },
  // Toño musculoso: fue al gimnasio una vez, en enero
  tonoB: { name: "TOÑO", island: "B", ...TONO, shirt: "#ff8a5c", pants: "#2b2f36", headband: "#ffffff" },
};

// Ropa de los figurantes de cada isla
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: { glasses: true, pens: true }, share: 0.5 },
  B: { look: { muscles: true, headband: "#ffffff" }, share: 0.5 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f", "#a8724a", "#7a4a2e"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
