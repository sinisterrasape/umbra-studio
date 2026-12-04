// ---------------------------------------------------------------------------
// Everything on screen that depends on the TOPIC of the video lives here.
// For a new "100 X vs 100 Y" video, edit this file + guion.ts + short.ts + cast.ts + sim.ts.
// Island A and island B are just the two sides (left/right); neither has to start with an advantage.
// ---------------------------------------------------------------------------

export const EXPERIMENT = "EXPERIMENTO 010";

// What the two islands compete for. kind decides what is drawn on the map and in the "build" set:
//   ship = a boat to sail home (enables `sail` beats) · tower = a tall structure · city = 9 buildings
//   population = no structure, the metric is how many people are alive (walkers on the map follow it)
// unit/max format the top bar and the chart (100 % for a build, 100 people for a population…).
//   town = a city that grows with its population (houses, dock, clinic, street lights… from townAt in sim.ts)
// min (optional) = bottom of the bar and the chart (e.g. 100 when the population starts at 100).
export type GoalKind = "ship" | "tower" | "city" | "population" | "town";
export const GOAL: { kind: GoalKind; label: string; unit: string; max: number; min?: number } = {
  kind: "town",
  label: "CASILLAS DE CIUDAD (DE 10)",
  unit: "",
  max: 10,
  min: 0,
};
// Value shown on the HUD/chart: "36%" for a build, "87" (+ unit) for a population
export const fmtValue = (v: number, decimals = v < 10 && GOAL.unit === "%" ? 1 : 0) =>
  `${v.toFixed(decimals)}${GOAL.unit === "%" ? "%" : GOAL.unit ? " " + GOAL.unit : ""}`;

// Language the master video is narrated in (voice for gen_voice.py). Any edge-tts voice works.
export const MAIN_LANGUAGE = { code: "es", voice: "es-MX-JorgeNeural", rate: "+20%" };

// Time unit of the `week` field of every beat. 52 = weeks (default) · 12 = months (Exp 005)
export const WEEKS_PER_YEAR = 12;
// Text of the time counter (top right). Exp 009/010: «DÍA n» el primer mes, «MES n» el primer año y luego «AÑO n · MES m»
export const timeLabel = (w: number) => {
  if (w < 1) return `DÍA ${Math.max(1, Math.round(w * 30))}`;
  if (w < 12) return `MES ${Math.floor(w)}`;
  const y = Math.floor(w / 12);
  const m = Math.floor(w) % 12;
  return m ? `AÑO ${y} · MES ${m}` : `AÑO ${y}`;
};

// Colour of each side (bars, tags, chart). A = left island, B = right island.
export const TEAM_COLORS = { A: "#5ec8ff", B: "#ff8a5c" };

export const GROUPS = {
  A: { short: "CEREBRITOS", island: "ISLA CEREBRITO", hundred: "100 CEREBRITOS" },
  B: { short: "MUSCULOSOS", island: "ISLA MÚSCULO", hundred: "100 MUSCULOSOS" },
};

export const LABELS = {
  bothIslands: "AMBAS ISLAS",
  betQuestion: "¿QUIÉN MARCA LAS 10 PRIMERO?",
  chartStart: "INICIO",
  chartYear: (n: number) => `AÑO ${n}`,
  sweepTitle: "100 MUNDOS",
  sweepCounter: (n: number) => `Mundo ${n} / 100`,
  rankTitle: "RANKING DE TRABAJO",
  checklistTitle: "¿QUÉ FALTA?",
  injury: "ESPALDA",
  // opcionales: etiqueta de los empates del barrido y tercer botón del popup de apuesta (Exp 006: "NINGUNO")
  sweepTies: "EMPATES" as string | undefined,
  betThird: undefined as string | undefined,
  fx: {
    power: "GENTE CON LUZ", // panel "power" (Exp 007)
    dinner: "CENA SERVIDA",
    fish: (n: number) => `PECES: ${n}`,
    raft: (pct: number) => `BALSA ${pct}%`,
    tide: (day: number) => `MAREA · DÍA ${day}`,
    fishLost: "RESERVAS DE PESCADO",
    // Paneles añadidos en el Exp 004 (cámbialos al guion de cada vídeo)
    deadPhone: "SIN BATERÍA · SIN SEÑAL",
    babies: "NACIMIENTOS",
    school: "AÑOS DE ESCUELA",
    schoolA: "CEREBRITOS",
    schoolB: "MUSCULOSOS",
    workers: "SABEN LEER PLANOS",
    // Paneles añadidos en el Exp 005 (v2.3)
    buttons: "BOTONES SECRETOS",
    score: (year: number) => `MARCADOR · AÑO ${year}`,
    arrivals: "BARCO DE RECIÉN LLEGADOS",
    stay: "SE QUEDAN",
    leave: "SE VAN",
    filter: "FILTRO DE AGUA",
    filterLayers: ["PIEDRA", "ARENA", "CARBÓN", "HERVIDO"],
    fuse: "FUSIBLE",
    quiz: "¿QUÉ VALE MÁS?",
    work: "FUERZA", // panel work (v2.6): medidores con la marca «NORMAL = 100»
    cheque: "CHEQUE", // panel cheque (v2.7)
  },
};

// Ranking board shown on island A (positions 1-5, …, 98-100). `alt` = after the fall of a character.
export const RANK_NAMES = ["TEO", "NURIA", "PAULA", "ÍKER", "SAMUEL", "…", "RAÚL", "INÉS", "MATEO"];
export const RANK_NAMES_ALT = ["TEO", "NURIA", "PAULA", "SAMUEL", "LUCÍA", "…", "MATEO", "INÉS", "ÍKER"];
// Task list that replaces the ranking on island B
export const TASKS: [string, boolean][] = [
  ["Quilla", true],
  ["Costillas del casco", true],
  ["Tablones babor", true],
  ["Tablones estribor", false],
  ["Mástil", false],
  ["Timón", false],
  ["Errores de esta semana: 2", false],
];
