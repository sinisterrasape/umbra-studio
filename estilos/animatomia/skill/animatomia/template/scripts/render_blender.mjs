// Renderiza en Blender los planos del guion (blender/planos/video.py) y los deja en public/blender/<beat>.mp4,
// que Remotion monta debajo del HUD. Antes exporta la escena (cámara, animal y actores por fotograma).
//   node scripts/render_blender.mjs [--res 960x540] [--muestras 48] [--beats e01,e05] [--forzar]
//   node scripts/render_blender.mjs --short --res 540x960 …   (planos del Short, en vertical)
//   node scripts/render_blender.mjs --rig      (esqueleto y clips: public/modelos/<animal>.glb → <animal>_anim.glb)
// Blender: variable BLENDER, `blender` en el PATH o la instalación por defecto de Windows/macOS (cualquier 4.2+).
// Caché: un plano solo se vuelve a renderizar si cambió su parte de escena.json, la resolución o las muestras.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const tiene = (n) => process.argv.includes(`--${n}`);

function buscarBlender() {
  if (process.env.BLENDER && existsSync(process.env.BLENDER)) return process.env.BLENDER;
  const enPath = spawnSync(process.platform === "win32" ? "where" : "which", ["blender"], { encoding: "utf8" });
  if (enPath.status === 0 && enPath.stdout.trim()) return enPath.stdout.trim().split(/\r?\n/)[0];
  const bases = process.platform === "win32" ? ["C:\\Program Files\\Blender Foundation"] : ["/Applications"];
  for (const base of bases) {
    if (!existsSync(base)) continue;
    const versiones = readdirSync(base).filter((d) => /blender/i.test(d)).sort().reverse();
    for (const v of versiones) {
      const exe = process.platform === "win32" ? join(base, v, "blender.exe") : join(base, v, "Contents", "MacOS", "Blender");
      if (existsSync(exe)) return exe;
    }
  }
  console.error("No encuentro Blender. Instálalo (gratis, blender.org) o pon su ruta en la variable BLENDER.");
  process.exit(2);
}

const blender = buscarBlender();
const run = (exe, args) => {
  const r = spawnSync(exe, args, { cwd: RAIZ, stdio: "inherit", shell: false });
  if (r.status !== 0) { console.error(`Falló: ${exe} ${args.join(" ")}`); process.exit(r.status ?? 1); }
};

if (tiene("rig")) {
  // el guion dice qué animal es (MODELO en src/guion.ts); por defecto, la mantis del ejemplo
  const animal = arg("animal", "mantis");
  run(blender, ["--background", "--factory-startup", "--python", "blender/rig_animal.py", "--",
    `public/modelos/${animal}.glb`, `blender/${animal}.rig.json`, `public/modelos/${animal}_anim.glb`]);
  process.exit(0);
}

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const short = tiene("short");
const r = spawnSync(npx, ["tsx", "scripts/exportar_escena.ts", ...(short ? ["--short"] : [])], { cwd: RAIZ, stdio: "inherit", shell: process.platform === "win32" });
if (r.status !== 0) process.exit(r.status ?? 1);

const res = arg("res", short ? "540x960" : "960x540");
const muestras = arg("muestras", "48");
const archivoEscena = join("out", short ? "escena_short.json" : "escena.json");
const escena = JSON.parse(readFileSync(join(RAIZ, archivoEscena), "utf8"));
if (!escena.tramos.length) { console.log(`[blender] ${archivoEscena}: sin planos, nada que renderizar`); process.exit(0); }
const lista = arg("beats", "") ? arg("beats", "").split(",") : escena.tramos.map((b) => b.id);
mkdirSync(join(RAIZ, "public", "blender"), { recursive: true });
const t0 = Date.now();
for (const id of lista) {
  const beat = escena.tramos.find((b) => b.id === id);
  if (!beat) { console.error(`El beat ${id} no está en escena.json (tramos)`); process.exit(1); }
  const firma = createHash("sha1").update(JSON.stringify(beat) + res + muestras).digest("hex").slice(0, 12);
  const meta = join(RAIZ, "public", "blender", `${id}.json`);
  const plano = createHash("sha1").update(JSON.stringify(beat)).digest("hex").slice(0, 12), ya = existsSync(meta) ? JSON.parse(readFileSync(meta, "utf8")) : {};
  // Un plano igual y con más calidad (el del vídeo final) también vale para la prueba.
  const mejor = ya.plano === plano && Number(ya.res?.split("x")[0]) >= Number(res.split("x")[0]) && Number(ya.muestras) >= Number(muestras);
  const hecho = (ya.firma === firma || mejor) && existsSync(join(RAIZ, "public", "blender", `${id}.mp4`));
  if (hecho && !tiene("forzar")) { console.log(`[blender] ${id}: sin cambios, se reutiliza`); continue; }
  const t = Date.now();
  run(blender, ["-b", "--factory-startup", "--python", "blender/planos/video.py", "--", "--beat", id, "--res", res, "--muestras", muestras, "--escena", archivoEscena]);
  writeFileSync(meta, JSON.stringify({ firma, plano, res, muestras, segundos: Math.round((Date.now() - t) / 1000) }));
  console.log(`[blender] ${id}: ${Math.round((Date.now() - t) / 1000)} s`);
}
console.log(`[blender] listo en ${Math.round((Date.now() - t0) / 60000)} min`);
