// Escribe guion_para_aprobar.md: cada plano con su texto, escenario, recursos, duración real de la voz y
// palabras por segundo. Es lo que aprueba el usuario (con la voz ya generada: npm run voz).
//   npx tsx scripts/tabla_guion.ts
import { writeFileSync } from "node:fs";
import { CANAL, GUION, TITULO } from "../src/guion";
import { FPS, TOTAL, TRAMOS } from "../src/tiempos";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const filas = TRAMOS.map((t) => {
  const b = t.beat;
  const seg = t.dur / FPS;
  const palabras = b.texto.split(/\s+/).filter(Boolean).length;
  const voz = t.voz?.duracion ?? 0;
  const extras = [
    b.rayosX ? "rayos X" : "",
    ...(b.actores ?? []).map((a) => a.tipo),
    ...(b.graficos ?? []).map((g) => `gráfico ${g.tipo}`),
    b.tarjeta ? `tarjeta ${b.tarjeta.cifra}` : "",
    b.imagenReal ? "IMAGEN REAL" : "",
    b.rotulo ? `rótulo «${b.rotulo.texto}»` : "",
    ...(b.etiquetas ?? []).map((e) => `«${e.texto}»`),
  ].filter(Boolean).join(", ");
  const hueco = seg - voz;
  return `| ${b.id} | ${mmss(t.desde / FPS)} | ${seg.toFixed(1)} s | ${b.escenario ?? "estudio"} | ${b.texto} | ${extras} | ${voz ? (palabras / voz).toFixed(1) : "—"} | ${voz ? hueco.toFixed(2) + " s" : "sin voz"} |`;
});
const vozTotal = TRAMOS.reduce((s, t) => s + (t.voz?.duracion ?? 0), 0);
const palabrasTotal = GUION.reduce((s, b) => s + b.texto.split(/\s+/).filter(Boolean).length, 0);
const md = `# ${TITULO}

Canal: ${CANAL} · ${TRAMOS.length} planos · duración ${mmss(TOTAL / FPS)} · ${palabrasTotal} palabras · ${(palabrasTotal / Math.max(vozTotal, 0.01)).toFixed(1)} palabras/s de media

| Plano | Empieza | Dura | Escenario | Narración | En pantalla | Pal/s | Silencio al final |
|---|---|---|---|---|---|---|---|
${filas.join("\n")}

Narración continua: el silencio al final de cada plano debería quedar por debajo de 0,6 s.
`;
writeFileSync(new URL("../guion_para_aprobar.md", import.meta.url), md, "utf8");
console.log(`guion_para_aprobar.md: ${TRAMOS.length} planos, ${mmss(TOTAL / FPS)}`);
