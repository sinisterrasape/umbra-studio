import { continueRender, delayRender } from "remotion";
import { TEAM_COLORS } from "../story/config";

// Retro video-game look: pixel-art font everywhere (titles and body), with Spanish accents.
// v2.6: Jersey 15 instead of Pixelify Sans 700 — Pixelify bold drew 2/5/C as 8/S/O even at 1080p
// ("2 8 5 S" read "8 8 S S", "CHENCHO" read "OHENOHO"). Jersey 15 is narrower and smaller, so it is
// scaled with sizeAdjust to keep the old cap height and every layout untouched.
const FAMILY = "HudPixel";
const SRC = "https://fonts.gstatic.com/s/jersey15/v4/";
const FACES: [string, string][] = [
  ["_6_9EDzuROGsUuk2TWjiZYAg.woff2", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"],
  ["_6_9EDzuROGsUuk2TWjia4AggCk.woff2", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF"],
];
if (typeof document !== "undefined" && !(globalThis as any).__hudPixel) {
  (globalThis as any).__hudPixel = true;
  const handle = delayRender("Cargando la fuente pixel");
  Promise.all(
    FACES.map(([file, range]) => {
      const face = new FontFace(FAMILY, `url(${SRC}${file}) format('woff2')`, { weight: "400 700", unicodeRange: range, sizeAdjust: "118%" } as FontFaceDescriptors);
      document.fonts.add(face);
      return face.load();
    }),
  )
    .catch((e) => console.error("fuente pixel", e))
    .finally(() => continueRender(handle));
}
const pixel = `${FAMILY}, monospace`;
export const TITLE_FONT = pixel;
export const BODY_FONT = pixel;

export const COLORS = {
  primeros: TEAM_COLORS.A, // side A (config.ts)
  ultimos: TEAM_COLORS.B, // side B (config.ts)
  panel: "rgba(16, 28, 48, 0.86)",
  panelBorder: "#c9a86a",
  wood: "#7a4e2b",
  red: "#ff3b3b",
  yellow: "#ffd23f",
};
