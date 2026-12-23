// Exporta la escena del guion fotograma a fotograma para que Blender la renderice (blender/planos/video.py).
// Una sola fuente de verdad: la cámara, la mantis y los actores salen de las mismas funciones que usan las
// etiquetas de Remotion (camaraEn, estadoMantis, transformActor), así que lo que dibuja Blender casa con el HUD.
//   npx tsx scripts/exportar_escena.ts            → out/escena.json        (vídeo largo, 1920×1080)
//   npx tsx scripts/exportar_escena.ts --short    → out/escena_short.json  (Short, 1080×1920)
// Coordenadas: las de three.js (Y arriba). video.py las pasa a Blender (Z arriba) con (x, y, z) → (x, −z, y).
import { mkdirSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { MODELO } from "../src/guion";
import { FPS, MEDIDAS, TRAMOS, varianteDeArgumentos } from "../src/tiempos";
import { camaraEn } from "../src/escena/camara";
import { estadoMantis, matrizMantis } from "../src/escena/estado";
import { transformActor } from "../src/escena/Animales";
import { organos } from "../src/escena/Mantis";

const variante = varianteDeArgumentos();
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const v3 = (v: THREE.Vector3) => [r4(v.x), r4(v.y), r4(v.z)];
const m16 = (m: THREE.Matrix4) => m.elements.map(r4);
const muestras = (c: THREE.Curve<THREE.Vector3>, n: number) => Array.from({ length: n + 1 }, (_, i) => v3(c.getPointAt(i / n)));

// órganos en el espacio del modelo (los mismos que dibuja Remotion en rayos X)
const org = organos(MODELO.anatomia);
const anatomia = {
  esofago: muestras(org.curvaEsofago, 60),
  intestino: muestras(org.curvaIntestino, 120),
  gusano: (() => {
    // la curva del gusano tiene 1400 tramos: se muestrea fino para conservar las vueltas
    const pts = (org.gusano.parameters as { path: THREE.Curve<THREE.Vector3> }).path;
    return muestras(pts, 1400);
  })(),
  larva: muestras(org.larva, 30),
};

/** Entrada «pop» de un actor (la referencia hace crecer con rebote lo que nombra el narrador): 0 → 1,08 → 1 en 0,35 s. */
function entrada(a: { en?: number; entrada?: "pop" | "corte"; dura?: number }, tAnim: number): number {
  if (a.entrada === "corte" || a.dura !== undefined || !a.en) return 1;
  const x = (tAnim - a.en) / 0.35;
  if (x <= 0) return 0.001;
  if (x >= 1) return 1;
  const c = 1.70158; // easeOutBack
  return Math.max(0.001, 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2));
}

const tramos = TRAMOS.map((t) => {
  const b = t.beat;
  const fotogramas = [];
  for (let f = t.desde; f < t.desde + t.dur; f++) {
    const c = camaraEn(f);
    const m = estadoMantis(f);
    const g = b.gusano;
    let dentro = null;
    if (b.rayosX) {
      const [c0, c1] = g?.crecer ?? [1, 1];
      const av = m.avance;
      const capsula = av < 0.5 ? org.curvaEsofago.getPointAt(Math.min(av / 0.5, 1)) : org.curvaIntestino.getPointAt(Math.min(((av - 0.5) / 0.5) * 0.35, 0.35));
      dentro = { fase: g?.fase ?? "enrollado", fraccion: r4(c0 + (c1 - c0) * av), capsula: v3(capsula), larva: r4(Math.min(av * 1.4, 1)) };
    }
    const actores = (b.actores ?? []).map((a) => {
      const pegado = a.tipo === "gusano" && a.dura !== undefined;
      const tr = transformActor(pegado ? { ...a, pos: [-1.15, 0.05, 0.05] } : a, m.tAnim, m.dur);
      const local = new THREE.Matrix4().compose(
        tr.pos,
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, tr.rot, tr.incl, "YZX")),
        new THREE.Vector3().setScalar((a.escala ?? 1) * entrada(a, m.tAnim)),
      );
      const mundo = pegado ? matrizMantis(m).multiply(local) : local;
      const tl = m.tAnim - (a.en ?? 0);
      return { visible: tr.visible && (!pegado || m.visible), m: m16(mundo), tl: r4(tl), sale: a.dura !== undefined ? r4(Math.min(Math.max(tl / a.dura, 0), 1)) : 1 };
    });
    fotogramas.push({
      cam: { pos: v3(c.pos), mira: v3(c.mira), fov: c.fov },
      mantis: { visible: m.visible, m: m16(matrizMantis(m)), clip: m.pose.clip, t: r4(m.pose.t), cabeza: r4(m.pose.cabeza) },
      dentro,
      actores,
    });
  }
  return {
    id: b.id,
    desde: t.desde,
    dur: t.dur,
    escenario: b.escenario ?? "estudio",
    luz: b.luz ?? "atardecer",
    rayosX: !!b.rayosX,
    actores: (b.actores ?? []).map((a) => ({ tipo: a.tipo, escala: a.escala ?? 1, dura: a.dura ?? null, nadando: a.tipo === "gusano" && a.dura === undefined, grosor: a.grosor ?? 0.022, luz: a.luz ?? 0 })),
    fotogramas,
  };
});

mkdirSync(new URL("../out/", import.meta.url), { recursive: true });
const salida = { fps: FPS, ancho: MEDIDAS[variante].ancho, alto: MEDIDAS[variante].alto, variante, modelo: MODELO.archivo, anatomia, tramos };
const archivo = variante === "short" ? "escena_short.json" : "escena.json";
writeFileSync(new URL(`../out/${archivo}`, import.meta.url), JSON.stringify(salida));
const total = tramos.reduce((s, t) => s + t.dur, 0);
console.log(`${archivo}: ${tramos.length} planos, ${total} fotogramas (${(total / FPS).toFixed(1)} s)`);
