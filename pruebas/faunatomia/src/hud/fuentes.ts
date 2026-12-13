import { loadFont as cargarBarlow } from "@remotion/google-fonts/Barlow";
import { loadFont as cargarBarlowCond } from "@remotion/google-fonts/BarlowCondensed";
import { loadFont as cargarMontserrat } from "@remotion/google-fonts/Montserrat";

// Etiquetas de las referencias: letra ancha tipo DIN en negrita (Barlow está inspirada en DIN).
export const DIN = cargarBarlow("normal", { weights: ["600", "800"], subsets: ["latin", "latin-ext"] }).fontFamily;
export const CONDENSADA = cargarBarlowCond("normal", { weights: ["800"], subsets: ["latin", "latin-ext"] }).fontFamily;
export const SANS = cargarMontserrat("normal", { weights: ["600", "800"], subsets: ["latin", "latin-ext"] }).fontFamily;
