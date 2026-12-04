// Writes the narration lines for the voice generator:
//   public/audio/guion.json        (main video)
//   public/audio/guion_short.json  (vertical Short)
// Run: npx tsx scripts/export-guion.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GUION, ttsText } from "../src/story/guion";
import { SHORT } from "../src/story/short";
import { MAIN_LANGUAGE } from "../src/story/config";

const out = join(__dirname, "..", "public", "audio");
mkdirSync(out, { recursive: true });
// language + voice of the master narration (read by gen_voice.py and localize.py)
writeFileSync(join(out, "main_language.json"), JSON.stringify(MAIN_LANGUAGE, null, 1), "utf-8");
console.log(`idioma principal: ${MAIN_LANGUAGE.code} · voz ${MAIN_LANGUAGE.voice} ${MAIN_LANGUAGE.rate}`);
for (const [name, beats] of [["guion.json", GUION], ["guion_short.json", SHORT]] as const) {
  const lines = beats.map((b, i) => ({ id: i, text: ttsText(b) }));
  writeFileSync(join(out, name), JSON.stringify(lines, null, 1), "utf-8");
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0);
  console.log(`${name}: ${lines.length} líneas, ${words} palabras`);
}
