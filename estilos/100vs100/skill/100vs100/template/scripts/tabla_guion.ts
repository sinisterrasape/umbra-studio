// Writes guion_para_aprobar.md: every beat with its minute, the line, and what is on screen
// (scene, characters with pose/object, ground objects, chips, panel, labels). Run: npx tsx scripts/tabla_guion.ts
import { writeFileSync } from "fs";
import { CAST } from "../src/story/cast";
import { EXPERIMENT, GOAL, GROUPS, WEEKS_PER_YEAR } from "../src/story/config";
import { MAIN_TIMELINE, SHORT_TIMELINE } from "../src/story/timeline";
import type { TimedBeat } from "../src/story/timeline";
// v2.6: texts that already carry «…» are not quoted twice
const q = (t: string) => (/^«.*»$/.test(t.trim()) ? t : `«${t}»`);

const mmss = (f: number) => {
  const s = Math.floor(f / 30);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const where = (b: TimedBeat) => {
  const s = b.scene;
  if (s.kind === "map") return `Mapa ${s.view}${s.weather ? ` (${s.weather})` : ""}${s.arrive ? " · llega el barco" : ""}${s.finish ? " · fuegos artificiales" : ""}`;
  if (s.kind === "set") {
    const flags = [s.time && s.time !== "day" ? s.time : "", s.lit ? "farolas encendidas" : "", s.dirty ? "agua sucia" : "", s.ruined ? "casas derribadas" : ""].filter(Boolean).join(", ");
    return `${s.set} · isla ${s.island}${flags ? ` (${flags})` : ""}`;
  }
  if (s.kind === "card") return `Tarjeta ${q(s.title)}`;
  if (s.kind === "chart") return `Gráfica: ${GOAL.label.toLowerCase()}`;
  if (s.kind === "sweep") return "Cuadrícula de 100 mundos";
  return "Encuesta (apuesta)";
};
const who = (b: TimedBeat) => {
  const s = b.scene;
  if (s.kind !== "set") return "";
  const c = s.cast.map((r) => `${CAST[r.id].name}(${CAST[r.id].island}) ${r.pose ?? "stand"}${r.prop ? `+${r.prop}` : ""}`).join(", ");
  const p = (s.props ?? []).map((o) => o.id).join(", ");
  return [c, s.crowd ? `+${s.crowd} figurantes` : "", p ? `suelo: ${p}` : ""].filter(Boolean).join(" · ");
};
const support = (b: TimedBeat) =>
  [
    b.fx ? `panel ${b.fx}${b.fxTitle ? ` ${q(b.fxTitle)}` : ""}${b.count ? ` ${JSON.stringify(b.count)}` : ""}${b.names ? ` ${b.names.join("/")}` : ""}` : "",
    ...(b.chips ?? []).map((c) => `chip ${q(c.text)}`),
    b.label ? `rótulo ${q(b.label.text)}` : "",
    b.stamp ? `sello ${q(b.stamp)}` : "",
    b.ficha ? `ficha ${CAST[b.ficha.id].name}: ${b.ficha.line1}` : "",
  ]
    .filter(Boolean)
    .join("; ");
const esc = (t: string) => t.replace(/\|/g, "/");
const table = (beats: TimedBeat[]) =>
  [`| # | Min | ${WEEKS_PER_YEAR === 12 ? "Mes" : WEEKS_PER_YEAR === 1 ? "Año" : "Semana"} | Frase | Escena | Personajes y objetos | Apoyo visual |`, "|---|---|---|---|---|---|---|"]
    .concat(beats.map((b) => `| ${b.index + 1} | ${mmss(b.start)} | ${b.week} | ${esc(b.text.replace(/\*/g, ""))} | ${esc(where(b))} | ${esc(who(b))} | ${esc(support(b))} |`))
    .join("\n");

const md = `# ${EXPERIMENT} · Guion para aprobar

Vídeo: **${mmss(MAIN_TIMELINE.total)}** · ${MAIN_TIMELINE.beats.length} beats · Short: **${mmss(SHORT_TIMELINE.total)}** · ${SHORT_TIMELINE.beats.length} beats.
(A) = ${GROUPS.A.island}, (B) = ${GROUPS.B.island}.

## Vídeo principal
${table(MAIN_TIMELINE.beats)}

## Short
${table(SHORT_TIMELINE.beats)}
`;
writeFileSync("guion_para_aprobar.md", md);
console.log("ok", mmss(MAIN_TIMELINE.total), mmss(SHORT_TIMELINE.total));
