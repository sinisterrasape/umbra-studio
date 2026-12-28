// Entrega de Animatomía: en out/ deja solo Entrega_Final.zip; los vídeos (máster, Short) van a renders/ y se borran
// los temporales (bases sin voz, fotogramas). Se ejecuta en la carpeta de trabajo del vídeo. No borra los recursos
// descargados: eso se pregunta al usuario (npm run limpiar-recursos).
import { existsSync, mkdirSync, renameSync, rmSync, readdirSync } from "node:fs";

if (!existsSync("out/Entrega_Final.zip")) {
  console.error("No existe out/Entrega_Final.zip: no se mueve nada.");
  process.exit(1);
}
mkdirSync("renders", { recursive: true });
// «edicion» y las pruebas son del editor: vuelven a out/ al final de la entrega (estilos/_comun/editor/editor.mjs).
for (const f of ["video_master.mp4", "short_01.mp4", "edicion", "prueba_baja.mp4", "short_baja.mp4"]) {
  if (existsSync(`out/${f}`)) {
    rmSync(`renders/${f}`, { recursive: true, force: true });
    renameSync(`out/${f}`, `renders/${f}`);
  }
}
// escena*.json se queda (la caché de Blender la compara); el resto de out/ son temporales
for (const f of readdirSync("out")) if (f !== "Entrega_Final.zip" && !/^escena(_short)?\.json$/.test(f)) rmSync(`out/${f}`, { recursive: true, force: true });
console.log("renders/:", readdirSync("renders").join(", ") || "(vacío)");
