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

// Experimento 009. A = 100 millonarios (traje, corbata, gafas de sol, cadena de oro) · B = 100 pobres (ropa remendada).
// Toño (gorra roja, gafas, bigote) es el personaje fijo del canal: en A ganó la lotería; en B vende cocos fiados.
const TONO = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.92, build: 1.35, glasses: true, mustache: true, cap: "#e63946" };
const PATCH = "#c9a86a";

export const CAST: Record<string, CharLook> = {
  // ---- millonarios ----
  // Valeria: heredera mexicana, 24 años, nunca ha cocinado. Acaba dándole la luz a la isla.
  valeria: { name: "VALERIA", island: "A", skin: "#f0c9a0", hair: "#3b2414", hairStyle: "long", height: 0.98, shirt: "#f28bb0", pants: "#f4efe2", shoes: "#f5f5f5", country: "México", flag: ["#006847", "#ffffff", "#ce1126"] },
  // Don Rodrigo: banquero argentino, 58 años. Inventa los vales.
  rodrigo: { name: "DON RODRIGO", island: "A", skin: "#e8b48a", hair: "#9e9e9e", sidePart: true, mustache: true, glasses: true, height: 1.08, build: 1.15, shirt: "#f2f2f2", pants: "#1d2a44", suit: "#1d2a44", tie: "#c0392b", shoes: "#1b1b1b", country: "Argentina", flag: ["#74acdf", "#ffffff", "#74acdf"] },
  // Sebas: influencer cripto colombiano, 29 años. Imprime la SebaCoin.
  sebas: { name: "SEBAS", island: "A", skin: "#d9a074", hair: "#1c1c1c", hairStyle: "curly", height: 1.05, shirt: "#7b4fd1", pants: "#2b2f36", hood: true, shades: true, goldChain: true, shoes: "#f5f5f5", country: "Colombia", flag: ["#fcd116", "#003893", "#ce1126"] },
  // Doctor Iván: cirujano plástico chileno, 45 años. Monta la clínica en el mes 6.
  ivan: { name: "DR. IVÁN", island: "A", skin: "#f0c9a0", hair: "#2a1a10", hairStyle: "bald", beard: true, height: 1.1, shirt: "#8fb3d9", pants: "#2d3b55", coat: true, stetho: true, country: "Chile", flag: ["#ffffff", "#d52b1e"] },
  // Toño millonario: ganó la lotería una semana antes del crucero
  tonoA: { name: "TOÑO", island: "A", ...TONO, shirt: "#f2f2f2", pants: "#c9a86a", suit: "#c9a86a", tie: "#ffd23f", goldChain: true, shoes: "#5c3a20" },
  // ---- pobres ----
  // Doña Chela: vendedora del mercado, peruana, 52 años. Inventa las conchas y no vende la isla.
  chela: { name: "DOÑA CHELA", island: "B", skin: "#b97a4f", hair: "#1c1c1c", hairStyle: "bun", height: 0.88, build: 1.25, shirt: "#e63946", pattern: "floral", pattern2: "#ffffff", pants: "#4a3b2a", apron: "#2f86c9", country: "Perú", flag: ["#d91023", "#ffffff", "#d91023"] },
  // Wilmer: albañil guatemalteco, 35 años. Pozo, casas y muelle; aprende a leer con su hijo.
  wilmer: { name: "WILMER", island: "B", skin: "#a8724a", hair: "#1c1c1c", height: 1.0, build: 1.2, shirt: "#5b7bbf", pants: "#4a4f57", toolbelt: "#8a5a33", patches: PATCH, shoes: "#5c3a20", country: "Guatemala", flag: ["#4997d0", "#ffffff", "#4997d0"] },
  // Yeimy: mecánica de motos venezolana, 27 años. Taller y dinamo.
  yeimy: { name: "YEIMY", island: "B", skin: "#c98e63", hair: "#2a1a10", hairStyle: "bun", height: 0.96, shirt: "#2b2f36", pants: "#2b67b0", toolbelt: "#3d4450", shoes: "#2b2f36", country: "Venezuela", flag: ["#ffcc00", "#00247d", "#cf142b"] },
  // Kevin: hijo de Wilmer (nace en el año 2; en el año 12 tiene 10)
  kevin: { name: "KEVIN", island: "B", skin: "#a8724a", hair: "#1c1c1c", height: 0.95, shirt: "#ffd23f", pants: "#4a4f57", patches: PATCH, noCrew: true },
  // Toño pobre: vende cocos fiados
  tonoB: { name: "TOÑO", island: "B", ...TONO, shirt: "#8a6a42", pants: "#4a3b2a", patches: "#d8bd7c", shoes: "#5c3a20" },
};

// Ropa de los figurantes de cada isla
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: { suit: "#2b2f36", tie: "#c0392b", shirt: "#f2f2f2" }, share: 0.4 },
  B: { look: { patches: PATCH }, share: 0.45 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
