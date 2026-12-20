// Writes the narration lines for the voice generator:
//   public/audio/guion.json        (main video)
//   public/audio/guion_short.json  (vertical Short)
// Run: npx tsx scripts/export-guion.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GUION, ttsText } from "../src/story/guion";
import { SHORT } from "../src/story/short";
import { MAIN_LANGUAGE } from "../src/story/config";

const out = join(__dirname, "..", "public", "audio");
mkdirSync(out, { recursive: true });
// language + voice of the master narration (read by gen_voice.py and localize.py)
// Umbra Studio: el idioma y la voz que eligió el usuario (umbra_opciones.json) mandan sobre config.ts
let main = { ...MAIN_LANGUAGE };
const umbra = join(__dirname, "..", "umbra_opciones.json");
if (existsSync(umbra)) {
  const o = JSON.parse(readFileSync(umbra, "utf-8"));
  if (o.idioma !== main.code || o.voz !== main.voice) {
    console.log(`AVISO: config.ts dice ${main.code}/${main.voice}, pero el usuario eligió ${o.idioma}/${o.voz} en Umbra: se usa lo elegido (pon lo mismo en MAIN_LANGUAGE).`);
  }
  main = { code: o.idioma, voice: o.voz, rate: o.idioma === main.code && o.voz === main.voice ? main.rate : o.velocidad };
}
writeFileSync(join(out, "main_language.json"), JSON.stringify(main, null, 1), "utf-8");
console.log(`idioma principal: ${main.code} · voz ${main.voice} ${main.rate}`);
for (const [name, beats] of [["guion.json", GUION], ["guion_short.json", SHORT]] as const) {
  const lines = beats.map((b, i) => ({ id: i, text: ttsText(b) }));
  writeFileSync(join(out, name), JSON.stringify(lines, null, 1), "utf-8");
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0);
  console.log(`${name}: ${lines.length} líneas, ${words} palabras`);
}
