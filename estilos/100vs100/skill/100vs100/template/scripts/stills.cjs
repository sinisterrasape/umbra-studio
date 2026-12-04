// Fotogramas sueltos para revisar escenas.
//   npm run stills -- 120 480 900          → out/check/f120.jpg …
//   npm run hoja   -- <hasta 9 frames por hoja> → out/check/hoja_1.jpg … (3×3, ahorra contexto: UNA imagen)
//   npm run hud    -- <frames>             → out/check/hud.jpg (franja del HUD a 1080p, apiladas)
// COMP=Short delante para el Short. SCALE=0.5 acelera los stills sueltos (la hoja usa 0.5 por defecto
// y el HUD siempre 1080p).
const { bundle } = require("@remotion/bundler");
const { renderStill, selectComposition } = require("@remotion/renderer");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const mode = args.includes("--hoja") ? "hoja" : args.includes("--hud") ? "hud" : "stills";
const frames = args.filter((a) => !a.startsWith("--")).map(Number);
const out = path.join(__dirname, "..", "out", "check");
fs.mkdirSync(out, { recursive: true });
const scale = mode === "hud" ? 1 : Number(process.env.SCALE || (mode === "hoja" ? 0.5 : 1));
const ff = (a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);

(async () => {
  const serveUrl = await bundle({ entryPoint: path.join(__dirname, "..", "src", "index.ts") });
  const composition = await selectComposition({ serveUrl, id: process.env.COMP || "VideoCompleto", chromiumOptions: { gl: "angle" }, ...(process.env.PORT ? { port: Number(process.env.PORT) } : {}) });
  const files = [];
  for (const f of frames) {
    const output = path.join(out, `f${f}.jpg`);
    await renderStill({ composition, serveUrl, frame: f, output, imageFormat: "jpeg", jpegQuality: 70, scale, chromiumOptions: { gl: "angle" }, ...(process.env.PORT ? { port: Number(process.env.PORT) } : {}) });
    files.push(output);
    if (mode === "stills") console.log("ok", f);
  }
  if (mode === "hoja") {
    // Copia en secuencia y monta hojas de 3×3 (de izquierda a derecha y de arriba abajo)
    fs.readdirSync(out).filter((n) => /^(h_\d+|hoja_\d+)\.jpg$/.test(n)).forEach((n) => fs.unlinkSync(path.join(out, n)));
    files.forEach((f, i) => fs.copyFileSync(f, path.join(out, `h_${String(i).padStart(3, "0")}.jpg`)));
    const w = process.env.COMP === "Short" ? 360 : 640;
    ff(["-i", path.join(out, "h_%03d.jpg"), "-vf", `scale=${w}:-2,tile=3x3:padding=4:color=white`, path.join(out, "hoja_%d.jpg")]);
    files.forEach((f, i) => fs.unlinkSync(path.join(out, `h_${String(i).padStart(3, "0")}.jpg`)));
    for (let h = 0; h * 9 < frames.length; h++)
      console.log(`hoja_${h + 1}.jpg:`, frames.slice(h * 9, h * 9 + 9).join(" "));
  } else if (mode === "hud") {
    const ins = files.flatMap((f) => ["-i", f]);
    const crops = files.map((_, i) => `[${i}]crop=1920:170:0:0[c${i}]`).join(";");
    const filt = files.length > 1 ? `${crops};${files.map((_, i) => `[c${i}]`).join("")}vstack=inputs=${files.length}` : "crop=1920:170:0:0";
    ff([...ins, files.length > 1 ? "-filter_complex" : "-vf", filt, path.join(out, "hud.jpg")]);
    console.log("hud.jpg (de arriba abajo):", frames.join(" "));
  }
})().catch((e) => { console.error(e); process.exit(1); });
