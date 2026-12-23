import * as THREE from "three";
import type { Camara, Toma, V3 } from "../guion";
import { FPS, tramoEn } from "../tiempos";

export type EstadoCamara = { pos: THREE.Vector3; mira: THREE.Vector3; fov: number };

const suave = (x: number) => 1 - Math.pow(1 - x, 2.2); // push-in que frena al final
const enDosTiempos = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2); // viaje entre tomas
const v = (a: V3) => new THREE.Vector3(...a);
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
/** duración del viaje de cámara entre una toma y la siguiente (s) */
const VIAJE = 0.45;

/**
 * Presets de toma, medidos en la referencia: [azimut inicial, azimut final, elevación inicial, final,
 * distancia inicial, final (× dist), fov]. Azimut 0 = de frente al lado +Z; positivo = hacia la cabeza (+X).
 */
const PRESETS: Record<Exclude<Toma["tipo"], "pov" | "libre">, [number, number, number, number, number, number, number]> = {
  general: [0.35, 0.45, 0.22, 0.2, 1.0, 0.9, 38],
  pushin: [0.25, 0.28, 0.15, 0.12, 0.9, 0.62, 36],
  detalle: [0.5, 0.56, 0.1, 0.08, 0.42, 0.34, 28],
  contrapicado: [0.3, 0.4, -0.12, -0.06, 0.8, 0.7, 40],
  picado: [0.3, 0.36, 0.85, 0.78, 1.0, 0.9, 36],
  cenital: [0.02, 0.06, 1.45, 1.45, 1.0, 0.85, 34],
  travelling: [-0.35, 0.35, 0.15, 0.15, 0.85, 0.85, 36],
  orbita: [-0.45, 0.45, 0.25, 0.2, 0.9, 0.85, 38],
};

/** Pose de una toma en su avance p (0-1). `base` = cámara del plano (su `mira` es el objetivo por defecto). */
function poseToma(toma: Toma, base: Camara, p: number): EstadoCamara {
  const objetivo = v(toma.objetivo ?? toma.mira ?? base.mira);
  if (toma.tipo === "libre" || toma.tipo === "pov") {
    const desde = v(toma.desde ?? base.desde);
    const hasta = toma.hasta ? v(toma.hasta) : toma.tipo === "pov" ? desde.clone().lerp(objetivo, 0.1) : desde.clone();
    const mira = objetivo.clone().lerp(v(toma.mira2 ?? toma.objetivo ?? toma.mira ?? base.mira), suave(p));
    return { pos: desde.lerp(hasta, suave(p)), mira, fov: toma.fov ?? (toma.tipo === "pov" ? 40 : base.fov ?? 38) };
  }
  const [az0, az1, el0, el1, d0, d1, fov] = PRESETS[toma.tipo];
  const lado = toma.lado ?? 1;
  // 4,5 ≈ el plano general de la referencia (el animal de 2,3 de largo ocupa ~40 % del ancho); detalle ≈ 1,9
  const dist = toma.dist ?? 4.5;
  // travelling y órbita recorren el ángulo de forma lineal (no frenan); el resto frena al final como un push-in
  const q = toma.tipo === "travelling" || toma.tipo === "orbita" ? p : suave(p);
  const az = (az0 + (az1 - az0) * q) * lado;
  const el = el0 + (el1 - el0) * q;
  const d = dist * (d0 + (d1 - d0) * q);
  const pos = new THREE.Vector3(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d).add(objetivo);
  pos.y = Math.max(pos.y, 0.06); // nunca bajo el suelo
  const mira = toma.mira2 ? objetivo.clone().lerp(v(toma.mira2), suave(p)) : objetivo;
  return { pos, mira, fov: toma.fov ?? fov };
}

/** Pose del plano sin tomas: push-in de `desde` a `hasta` con órbita opcional (como antes). */
function poseBase(c: Camara, p: number): EstadoCamara {
  const pos = v(c.desde).lerp(v(c.hasta), suave(p));
  const mira = v(c.mira).lerp(v(c.mira2 ?? c.mira), suave(p));
  if (c.orbita) pos.sub(mira).applyAxisAngle(new THREE.Vector3(0, 1, 0), (p - 0.5) * c.orbita).add(mira);
  return { pos, mira, fov: c.fov ?? 38 };
}

/** Cámara determinista: depende solo del fotograma (cada beat es un plano con corte seco; dentro, sus tomas). */
export function camaraEn(frame: number): EstadoCamara {
  const t = tramoEn(frame);
  const c = t.beat.camara;
  const seg = (frame - t.desde) / FPS;
  const durSeg = t.dur / FPS;
  const tomas = [...(c.tomas ?? [])].sort((a, b) => a.en - b.en);
  if (!tomas.length) return poseBase(c, clamp01((frame - t.desde) / t.dur));

  // tramos: la cámara del plano hasta la primera toma (si no empieza en 0) y luego cada toma
  type Tramo = { en: number; pose: (p: number) => EstadoCamara; corte: boolean };
  const lista: Tramo[] = [];
  if (tomas[0].en > 0.05) lista.push({ en: 0, pose: (p) => poseBase(c, p), corte: true });
  for (const tm of tomas) lista.push({ en: Math.max(tm.en, 0), pose: (p) => poseToma(tm, c, p), corte: !!tm.corte });

  let k = 0;
  while (k + 1 < lista.length && seg >= lista[k + 1].en) k++;
  const ini = lista[k].en;
  const fin = k + 1 < lista.length ? lista[k + 1].en : durSeg;
  const p = clamp01((seg - ini) / Math.max(fin - ini, 0.01));
  const actual = lista[k].pose(p);
  // viaje suave desde donde estaba la cámara al acabar la toma anterior
  if (k > 0 && !lista[k].corte && seg - ini < VIAJE) {
    const prevIni = lista[k - 1].en;
    const previa = lista[k - 1].pose(clamp01((ini - prevIni) / Math.max(ini - prevIni, 0.01)));
    const m = enDosTiempos(clamp01((seg - ini) / VIAJE));
    return {
      pos: previa.pos.clone().lerp(actual.pos, m),
      mira: previa.mira.clone().lerp(actual.mira, m),
      fov: previa.fov + (actual.fov - previa.fov) * m,
    };
  }
  return actual;
}

const proyector = new THREE.PerspectiveCamera(38, 16 / 9, 0.05, 100);

/** Proyecta un punto 3D a píxeles de la composición (para anclar las etiquetas). */
export function aPantalla(frame: number, punto: THREE.Vector3, ancho: number, alto: number): [number, number] {
  const c = camaraEn(frame);
  proyector.aspect = ancho / alto;
  proyector.fov = c.fov;
  proyector.position.copy(c.pos);
  proyector.lookAt(c.mira);
  proyector.updateProjectionMatrix();
  proyector.updateMatrixWorld(true);
  const p = punto.clone().project(proyector);
  return [((p.x + 1) / 2) * ancho, ((1 - p.y) / 2) * alto];
}
