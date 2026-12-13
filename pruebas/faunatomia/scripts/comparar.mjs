// Hoja lado a lado: fotogramas de out/prueba_baja.mp4 (izquierda) frente a la referencia (derecha).
// Uso: node scripts/comparar.mjs RUTA_REFERENCIA.mp4 [t1,t2,… de la referencia en segundos]
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ffmpeg = process.env.REA_FFMPEG || "ffmpeg";
const ref = process.argv[2];
if (!ref) {
  console.error("Falta la ruta del vídeo de referencia");
  process.exit(1);
}
const tiemposRef = (process.argv[3] || "1,5,10,14,20,26").split(",").map(Number);
const tiemposPrueba = [1.5, 5.5, 10, 14.5, 21, 27];
const dir = path.join(raiz, "out", "comparar");
mkdirSync(dir, { recursive: true });
const sacar = (video, t, salida) =>
  execFileSync(ffmpeg, ["-v", "error", "-y", "-ss", String(t), "-i", video, "-frames:v", "1", "-vf", "scale=960:540:force_original_aspect_ratio=decrease,pad=960:540:(ow-iw)/2:(oh-ih)/2", salida]);
const filas = [];
tiemposPrueba.forEach((t, i) => {
  const a = path.join(dir, `p${i}.png`);
  const b = path.join(dir, `r${i}.png`);
  sacar(path.join(raiz, "out", "prueba_baja.mp4"), t, a);
  sacar(ref, tiemposRef[i] ?? t, b);
  const fila = path.join(dir, `fila${i}.png`);
  execFileSync(ffmpeg, ["-v", "error", "-y", "-i", a, "-i", b, "-filter_complex", "hstack=2", fila]);
  filas.push(fila);
});
const salida = path.join(raiz, "out", "comparacion.jpg");
execFileSync(ffmpeg, ["-v", "error", "-y", ...filas.flatMap((f) => ["-i", f]), "-filter_complex", `vstack=${filas.length}`, "-q:v", "3", salida]);
console.log(`Comparación: ${salida} (izquierda prueba, derecha referencia)`);
