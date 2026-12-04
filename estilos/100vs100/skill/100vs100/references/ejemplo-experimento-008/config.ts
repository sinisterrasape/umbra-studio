// ---------------------------------------------------------------------------
// Everything on screen that depends on the TOPIC of the video lives here.
// For a new "100 X vs 100 Y" video, edit this file + guion.ts + short.ts + cast.ts + sim.ts.
// Island A and island B are just the two sides (left/right); neither has to start with an advantage.
// ---------------------------------------------------------------------------

export const EXPERIMENT = "EXPERIMENTO 008";

// What the two islands compete for. kind decides what is drawn on the map and in the "build" set:
//   ship = a boat to sail home (enables `sail` beats) · tower = a tall structure · city = 9 buildings
//   population = no structure, the metric is how many people are alive (walkers on the map follow it)
// unit/max format the top bar and the chart (100 % for a build, 100 people for a population…).
//   town = a city that grows with its population (houses, dock, clinic, street lights… from townAt in sim.ts)
// min (optional) = bottom of the bar and the chart (e.g. 100 when the population starts at 100).
export type GoalKind = "ship" | "tower" | "city" | "population" | "town";
export const GOAL: { kind: GoalKind; label: string; unit: string; max: number; min?: number } = {
  kind: "town",
  label: "ALDEAS QUE TRABAJAN PARA OTRA",
  unit: "%",
  max: 100,
  min: 0,
};
// Value shown on the HUD/chart: "36%" for a build, "87" (+ unit) for a population
export const fmtValue = (v: number, decimals = v < 10 && GOAL.unit === "%" ? 1 : 0) =>
  `${v.toFixed(decimals)}${GOAL.unit === "%" ? "%" : GOAL.unit ? " " + GOAL.unit : ""}`;

// Language the master video is narrated in (voice for gen_voice.py). Any edge-tts voice works.
export const MAIN_LANGUAGE = { code: "es", voice: "es-MX-JorgeNeural", rate: "+20%" };

// Time unit of the `week` field of every beat. 52 = weeks (default) · 12 = months (Exp 005) · 1 = years (Exp 008)
export const WEEKS_PER_YEAR = 1;
// Text of the time counter (top right). Exp 008: years, and the first days of year 0 as «DÍA n»
export const timeLabel = (w: number) => (w < 0.5 ? `AÑO 0 · DÍA ${Math.max(1, Math.round(w * 365))}` : `AÑO ${fmtYear(Math.floor(w))}`);
const fmtYear = (y: number) => (y >= 1000 ? `${Math.floor(y / 1000)}.${String(y % 1000).padStart(3, "0")}` : `${y}`);

// Colour of each side (bars, tags, chart). A = left island, B = right island.
export const TEAM_COLORS = { A: "#ffa94d", B: "#4fa8ff" };

export const GROUPS = {
  A: { short: "FLOJOS", island: "ISLA FLOJA", hundred: "100 FLOJOS" },
  B: { short: "TRABAJADORES", island: "ISLA TRABAJADORA", hundred: "100 TRABAJADORES" },
};

export const LABELS = {
  bothIslands: "AMBAS ISLAS",
  betQuestion: "¿DÓNDE TRABAJARÁ ALGUIEN PARA OTRO PRIMERO?",
  chartStart: "INICIO",
  chartYear: (n: number) => `AÑO ${n >= 1000 ? "1.000" : n}`,
  sweepTitle: "100 MUNDOS",
  sweepCounter: (n: number) => `Mundo ${n} / 100`,
  rankTitle: "RANKING DE TRABAJO",
  checklistTitle: "¿QUÉ FALTA?",
  injury: "TOBILLO",
  // opcionales: etiqueta de los empates del barrido y tercer botón del popup de apuesta (Exp 006: "NINGUNO")
  sweepTies: "EMPATES" as string | undefined,
  betThird: "EN NINGUNA" as string | undefined,
  fx: {
    dinner: "CENA SERVIDA",
    fish: (n: number) => `PECES: ${n}`,
    raft: (pct: number) => `BALSA ${pct}%`,
    tide: (day: number) => `MAREA · DÍA ${day}`,
    fishLost: "RESERVAS DE PESCADO",
    // Paneles añadidos en el Exp 004 (cámbialos al guion de cada vídeo)
    deadPhone: "SIN BATERÍA · SIN SEÑAL",
    babies: "NACIMIENTOS",
    school: "AÑOS DE ESCUELA",
    schoolA: "PUEBLO",
    schoolB: "CIUDAD",
    workers: "SABEN CARPINTERÍA",
    // Paneles añadidos en el Exp 005 (v2.3)
    buttons: "BOTONES SECRETOS",
    score: (year: number) => `AÑO ${year}`,
    arrivals: "BARCO DE RECIÉN LLEGADOS",
    stay: "SE QUEDAN",
    leave: "SE VAN",
    filter: "FILTRO DE AGUA",
    filterLayers: ["PIEDRA", "ARENA", "CARBÓN", "HERVIDO"],
    fuse: "FUSIBLE",
    quiz: "¿QUIÉN SUFRE MÁS?",
    // Exp 007 (v2.5)
    power: "GENTE CON LUZ",
    // Exp 008 (v2.6)
    work: "CUÁNTO TRABAJAN",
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
