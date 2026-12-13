import { loadFont as cargarBarlow } from "@remotion/google-fonts/BarlowCondensed";
import { loadFont as cargarMontserrat } from "@remotion/google-fonts/Montserrat";

// Etiquetas v2 de las referencias: letra condensada en negrita. Tarjetas: sans geométrica.
export const CONDENSADA = cargarBarlow("normal", { weights: ["600", "800"], subsets: ["latin", "latin-ext"] }).fontFamily;
export const SANS = cargarMontserrat("normal", { weights: ["600", "800"], subsets: ["latin", "latin-ext"] }).fontFamily;
