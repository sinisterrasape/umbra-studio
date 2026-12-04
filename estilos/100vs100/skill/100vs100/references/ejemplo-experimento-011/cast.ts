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

// Experimento 011. A = 100 con IA (cada uno con un móvil resistente y una IA que funciona sin internet, y 10 paneles
// solares para cargarlos) · B = 100 sin IA (solo lo que saben). Las mismas 200 personas al azar, repartidas por sorteo.
// Toño (gorra roja, gafas, bigote) es el personaje fijo del canal: en A le pregunta a la IA cómo abrir un coco;
// en B lo abre a cabezazos.
const TONO = { skin: "#b97a4f", hair: "#1c1c1c", height: 0.92, build: 1.35, glasses: true, mustache: true, cap: "#e63946" };

export const CAST: Record<string, CharLook> = {
  // ---- con IA ----
  // Valeria: creadora de contenido argentina, 24 años. Se lo pregunta todo a la IA, hasta qué ponerse.
  valeria: { name: "VALERIA", island: "A", skin: "#f0c9a0", hair: "#c8a165", hairStyle: "long", height: 1.0, build: 0.88, shirt: "#f06292", pants: "#2b2f36", shoes: "#f5f5f5", bag: "#ffd23f", country: "Argentina", flag: ["#74acdf", "#ffffff", "#74acdf"] },
  // Bruno: ingeniero eléctrico uruguayo, 38 años. Usa la IA, pero siempre le pregunta «¿por qué?». Arregla el panel y monta la radio.
  bruno: { name: "BRUNO", island: "A", skin: "#e8b48a", hair: "#3b2414", beard: true, glasses: true, height: 1.12, build: 1.1, shirt: "#5b7bbf", pattern: "plaid", pattern2: "#2d3b55", pants: "#4a4f57", toolbelt: "#7a5230", country: "Uruguay", flag: ["#ffffff", "#0038a8", "#ffffff"] },
  // Doña Carmen: costurera jubilada española, 71 años. No se fía del móvil: apunta en un cuaderno todo lo que dice la IA.
  carmen: { name: "DOÑA CARMEN", island: "A", skin: "#f0c9a0", hair: "#d8d8d8", hairStyle: "bun", glasses: true, height: 0.86, build: 1.05, shirt: "#8e5a9b", pants: "#3a3a3a", collar: "#ffffff", country: "España", flag: ["#c60b1e", "#ffc400", "#c60b1e"] },
  // Dylan: gamer mexicano, 19 años. Le pregunta a la IA si las setas se comen.
  dylan: { name: "DYLAN", island: "A", skin: "#c98e63", hair: "#1c1c1c", hairStyle: "curly", height: 1.05, build: 0.9, shirt: "#2b2f36", hood: true, pants: "#1d2a44", shoes: "#f5f5f5", country: "México", flag: ["#006847", "#ffffff", "#ce1126"] },
  // Toño con IA
  tonoA: { name: "TOÑO", island: "A", ...TONO, shirt: "#5ec8ff", pants: "#2b2f36", hood: true },
  // ---- sin IA ----
  // Ernesto: jefe scout jubilado, chileno, 58 años. Tres días frotando palos hasta sacar fuego.
  ernesto: { name: "ERNESTO", island: "B", skin: "#d9a074", hair: "#8a8a8a", mustache: true, height: 1.0, build: 1.2, shirt: "#6b8e23", pants: "#5c4a3a", hat: "#d8bd7c", collar: "#e63946", country: "Chile", flag: ["#ffffff", "#d52b1e"] },
  // Kofi: pescador de Ghana, 33 años. Pesca, nasas y la canoa.
  kofi: { name: "KOFI", island: "B", skin: "#5a3a26", hair: "#1c1c1c", hairStyle: "bald", height: 1.18, build: 1.2, shirt: "#ffd23f", pattern: "stripes", pattern2: "#2f86c9", pants: "#2d3b55", country: "Ghana", flag: ["#ce1126", "#fcd116", "#006b3f"] },
  // Rocío: enfermera peruana, 29 años. El botiquín de plantas.
  rocio: { name: "ROCÍO", island: "B", skin: "#a8724a", hair: "#1c1c1c", hairStyle: "long", height: 0.96, build: 0.95, shirt: "#8fd3c0", pants: "#2d3b55", stetho: true, country: "Perú", flag: ["#d91023", "#ffffff", "#d91023"] },
  // Mei: estudiante filipina, 17 años. Pregunta a todos lo que saben y lo apunta en la pizarra. La señal del espejo.
  mei: { name: "MEI", island: "B", skin: "#e8c39a", hair: "#1c1c1c", hairStyle: "long", height: 0.9, build: 0.85, shirt: "#ff8a5c", pants: "#1d2a44", shoes: "#f5f5f5", country: "Filipinas", flag: ["#0038a8", "#ffffff", "#ce1126"] },
  // Toño sin IA
  tonoB: { name: "TOÑO", island: "B", ...TONO, shirt: "#ff8a5c", pants: "#5c4a3a", hat: "#d8bd7c" },
};

// Ropa de los figurantes de cada isla: en A, sudaderas de ciudad; en B, sombreros de palma que se hacen ellos.
export const CROWD_STYLE: Record<IslandKey, { look: Partial<KidLook>; share: number }> = {
  A: { look: { hood: true }, share: 0.35 },
  B: { look: { hat: "#d8bd7c" }, share: 0.35 },
};

export const EXTRA_SHIRTS = ["#9575cd", "#4db6ac", "#f06292", "#7986cb", "#a1887f", "#90a4ae", "#ffb74d", "#aed581"];
export const EXTRA_SKINS = ["#e8b48a", "#d9a074", "#c98e63", "#f0c9a0", "#b97a4f", "#a8724a", "#7a4a2e"];
export const EXTRA_HAIR = ["#1c1c1c", "#2a1a10", "#3b2414", "#6b3a1e"];
