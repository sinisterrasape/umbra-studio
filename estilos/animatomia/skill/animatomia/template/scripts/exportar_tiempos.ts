// Escribe public/audio/timeline.json (vídeo largo) y timeline_short.json (Short): en qué fotograma empieza y
// cuánto dura la voz de cada plano, más los efectos y la música. Lo usan el doblaje (scripts/localizar.py), los
// subtítulos, tempos.py y gen_base.py (base sin voz).
//   npx tsx scripts/exportar_tiempos.ts   (npm run tiempos-audio)
import { writeFileSync } from "node:fs";
import { FPS, TOTAL_LARGO, TOTAL_SHORT, TRAMOS_LARGO, TRAMOS_SHORT, type Tramo } from "../src/tiempos";
import { MUSICA, sonidosDe } from "../src/sonidos";

const linea = (tramos: Tramo[], total: number) => ({
  fps: FPS,
  total,
  beats: tramos.map((t) => ({
    id: t.beat.id,
    start: t.desde,
    // la voz de cada plano suena desde su primer fotograma (Prueba.tsx → AudioBeat)
    voiceStart: t.desde,
    voiceFrames: Math.round((t.voz?.duracion ?? 0) * FPS),
  })),
  // efectos en fotogramas absolutos y música: scripts/gen_base.py monta con ellos la base sin voz
  // (cada efecto se corta al acabar su plano, como en Prueba.tsx: va dentro de la secuencia del plano)
  sonidos: tramos.flatMap((t, i) => sonidosDe(t, tramos[i - 1]).map((x) => ({ ...x, en: t.desde + x.en, hasta: t.desde + t.dur }))),
  musica: MUSICA,
});
for (const [archivo, tramos, total] of [["timeline.json", TRAMOS_LARGO, TOTAL_LARGO], ["timeline_short.json", TRAMOS_SHORT, TOTAL_SHORT]] as const) {
  writeFileSync(new URL(`../public/audio/${archivo}`, import.meta.url), JSON.stringify(linea(tramos, total), null, 1) + "\n", "utf8");
  console.log(`${archivo}: ${tramos.length} planos, ${(total / FPS).toFixed(1)} s`);
}
