// Escribe public/audio/guion.json (id + texto de cada beat) para que gen_voz.py genere las voces.
import { writeFileSync } from "node:fs";
import { GUION } from "../src/guion";

const lineas = GUION.map((b) => ({ id: b.id, texto: b.texto }));
writeFileSync(new URL("../public/audio/guion.json", import.meta.url), JSON.stringify(lineas, null, 2) + "\n", "utf8");
console.log(`guion.json: ${lineas.length} líneas`);
