// Escribe public/audio/guion.json (vídeo largo) y guion_short.json (Short): id + texto de cada beat, para que
// gen_voz.py genere las voces. Umbra: un formato que el usuario no eligió sale vacío (umbra_opciones.json).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { GUION, SHORT } from "../src/guion";

const umbra = new URL("../umbra_opciones.json", import.meta.url);
const formatos = existsSync(umbra) ? JSON.parse(readFileSync(umbra, "utf8")).formatos : { horizontal: true, vertical: true };
const ids = new Set(GUION.map((b) => b.id));
const repetidos = SHORT.filter((b) => ids.has(b.id)).map((b) => b.id);
if (repetidos.length) {
  console.error(`Los planos del Short necesitan ids propios (p. ej. s01): ${repetidos.join(", ")} ya están en GUION`);
  process.exit(1);
}
for (const [archivo, beats, elegido] of [["guion.json", GUION, formatos.horizontal], ["guion_short.json", SHORT, formatos.vertical]] as const) {
  const lineas = elegido ? beats.map((b) => ({ id: b.id, texto: b.texto })) : [];
  writeFileSync(new URL(`../public/audio/${archivo}`, import.meta.url), JSON.stringify(lineas, null, 2) + "\n", "utf8");
  console.log(`${archivo}: ${lineas.length} líneas${elegido ? "" : " (formato no elegido)"}`);
}
