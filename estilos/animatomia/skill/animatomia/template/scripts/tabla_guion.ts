// Escribe guion_para_aprobar.md: cada plano con su texto, escenario, recursos, duración real de la voz y
// palabras por segundo, del vídeo largo y del Short (los que haya). Es lo que aprueba el usuario (con la voz ya
// generada: npm run voz).
//   npx tsx scripts/tabla_guion.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CANAL, TITULO } from "../src/guion";
import { FPS, TOTAL_LARGO, TOTAL_SHORT, TRAMOS_LARGO, TRAMOS_SHORT, type Tramo } from "../src/tiempos";

const umbra = new URL("../umbra_opciones.json", import.meta.url);
const formatos = existsSync(umbra) ? JSON.parse(readFileSync(umbra, "utf8")).formatos : { horizontal: true, vertical: TRAMOS_SHORT.length > 0 };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

function tabla(titulo: string, tramos: Tramo[], total: number): string {
  const filas = tramos.map((t) => {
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
  const vozTotal = tramos.reduce((s, t) => s + (t.voz?.duracion ?? 0), 0);
  const palabrasTotal = tramos.reduce((s, t) => s + t.beat.texto.split(/\s+/).filter(Boolean).length, 0);
  return `## ${titulo}

${tramos.length} planos · duración ${mmss(total / FPS)} · ${palabrasTotal} palabras · ${(palabrasTotal / Math.max(vozTotal, 0.01)).toFixed(1)} palabras/s de media

| Plano | Empieza | Dura | Escenario | Narración | En pantalla | Pal/s | Silencio al final |
|---|---|---|---|---|---|---|---|
${filas.join("\n")}
`;
}

const partes = [
  formatos.horizontal ? tabla("Vídeo largo · horizontal 16:9", TRAMOS_LARGO, TOTAL_LARGO) : "",
  formatos.vertical ? (TRAMOS_SHORT.length ? tabla("Short · vertical 9:16", TRAMOS_SHORT, TOTAL_SHORT) : "## Short · vertical 9:16\n\n**Falta:** el guion no tiene planos en SHORT.\n") : "",
].filter(Boolean);
const md = `# ${TITULO}

Canal: ${CANAL}

${partes.join("\n")}
Narración continua: el silencio al final de cada plano debería quedar por debajo de 0,6 s.
`;
writeFileSync(new URL("../guion_para_aprobar.md", import.meta.url), md, "utf8");
console.log(`guion_para_aprobar.md: ${formatos.horizontal ? `largo ${TRAMOS_LARGO.length} planos, ${mmss(TOTAL_LARGO / FPS)}` : "sin vídeo largo"} · ${formatos.vertical ? `Short ${TRAMOS_SHORT.length} planos, ${mmss(TOTAL_SHORT / FPS)}` : "sin Short"}`);
if (formatos.vertical && !TRAMOS_SHORT.length) process.exit(1);
