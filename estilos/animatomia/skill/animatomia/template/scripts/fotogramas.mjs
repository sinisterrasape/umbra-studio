// Fotogramas de revisión: uno a mitad de cada plano (y otro al final si tiene etiquetas), más una hoja de contacto.
// Uso: node scripts/fotogramas.mjs [--short] [--escala 0.5] [--gl angle|swangle] [--chrome RUTA]
//   --short: planos del Short (composición vertical «Short»)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n, def) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const escala = Number(arg("escala", "0.5"));
const gl = arg("gl", process.platform === "linux" ? "swangle" : "angle");
const chrome = arg("chrome", undefined);
const ffmpeg = process.env.REA_FFMPEG || "ffmpeg";
const short = process.argv.includes("--short");

const salida = path.join(raiz, "out", short ? "fotogramas_short" : "fotogramas");
mkdirSync(salida, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.join(raiz, "src", "index.ts") });
const opciones = { serveUrl, chromiumOptions: { gl }, browserExecutable: chrome, scale: escala };
const composition = await selectComposition({ ...opciones, id: short ? "Short" : "Prueba" });

// misma cuenta que src/tiempos.ts
const voz = JSON.parse(readFileSync(path.join(raiz, "public", "audio", "voz.json"), "utf8"));
const fijos = JSON.parse(readFileSync(path.join(raiz, "public", "audio", "tramos_fijos.json"), "utf8"));
const guion = JSON.parse(readFileSync(path.join(raiz, "public", "audio", short ? "guion_short.json" : "guion.json"), "utf8"));
let cursor = 0;
const marcas = [];
for (const l of guion) {
  const dur = fijos[l.id] ?? Math.round(Math.max((voz[l.id]?.duracion ?? 2.5) + 0.15, 2.4) * 30);
  marcas.push([`${l.id}a`, cursor + Math.round(dur * 0.4)]);
  marcas.push([`${l.id}b`, cursor + dur - 4]);
  cursor += dur;
}
const solo = arg("solo", "");
// --fotogramas 150,155,160: fotogramas sueltos (para revisar movimiento)
const sueltos = arg("fotogramas", "");
if (sueltos) {
  marcas.length = 0;
  for (const f of sueltos.split(",")) marcas.push([`f${f.padStart(4, "0")}`, Number(f)]);
}
const archivos = [];
for (const [nombre, frame] of marcas) {
  if (solo && !solo.split(",").some((id) => nombre.startsWith(id))) continue;
  const output = path.join(salida, `${nombre}.png`);
  await renderStill({ ...opciones, composition, frame, output, overwrite: true });
  archivos.push(output);
  console.log(`${nombre} · fotograma ${frame}`);
}
const hoja = path.join(raiz, "out", short ? "hoja_prueba_short.jpg" : "hoja_prueba.jpg");
const lista = path.join(salida, "lista.txt");
writeFileSync(lista, archivos.map((a) => `file '${a.replace(/\\/g, "/")}'\nduration 1\n`).join(""));
const filas = Math.ceil(archivos.length / 4);
execFileSync(ffmpeg, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-vf", `scale=${short ? 360 : 640}:-2,tile=4x${filas}:padding=6:color=black`, "-frames:v", "1", "-update", "1", hoja]);
console.log(`Fotogramas en ${salida} · hoja: ${hoja}`);
