// Borra lo descargado para este vídeo (modelos, HDRI, texturas, clips reales) tras la entrega, como manda la regla
// del estilo: se descarga, se usa y se borra. Lista lo que va a borrar y pide «--si» para hacerlo.
//   node scripts/limpiar_recursos.mjs        → solo lista
//   node scripts/limpiar_recursos.mjs --si   → borra
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const carpetas = ["public/modelos/temp", "blender/temp", "public/real", "recursos"];
const archivos = existsSync(join(RAIZ, "public/modelos")) ? readdirSync(join(RAIZ, "public/modelos")).filter((f) => /\.(glb|gltf|bin)$/i.test(f)).map((f) => `public/modelos/${f}`) : [];
const tam = (p) => { const s = statSync(p); return s.isDirectory() ? readdirSync(p).reduce((a, f) => a + tam(join(p, f)), 0) : s.size; };
const objetivos = [...carpetas, ...archivos].map((r) => join(RAIZ, r)).filter(existsSync);
const total = objetivos.reduce((a, p) => a + tam(p), 0);
for (const p of objetivos) console.log(`${(tam(p) / 1e6).toFixed(1).padStart(8)} MB  ${p}`);
console.log(`Total: ${(total / 1e6).toFixed(1)} MB`);
if (!process.argv.includes("--si")) { console.log("Nada borrado. Repite con --si para borrar."); process.exit(0); }
for (const p of objetivos) rmSync(p, { recursive: true, force: true });
console.log("Borrado.");
