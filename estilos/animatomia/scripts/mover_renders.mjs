// Entrega de Animatomía: deja en renders/ el máster y la descripción (con créditos) y vacía out/ de temporales.
// Se ejecuta en la carpeta de trabajo del vídeo. No borra los recursos descargados: eso se pregunta al usuario
// (npm run limpiar-recursos).
import { existsSync, mkdirSync, renameSync, rmSync, readdirSync } from "node:fs";

mkdirSync("renders", { recursive: true });
for (const f of ["out/video_master.mp4", "descripcion.txt"]) {
  if (existsSync(f)) renameSync(f, `renders/${f.split("/").pop()}`);
}
if (existsSync("out")) {
  for (const f of readdirSync("out")) if (f !== "escena.json") rmSync(`out/${f}`, { recursive: true, force: true });
}
console.log("renders/:", existsSync("renders") ? readdirSync("renders").join(", ") : "(vacío)");
