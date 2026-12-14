import * as THREE from "three";
import type { Beat, V3 } from "../guion";
import { FPS, tramoEn } from "../tiempos";

/** Qué clip de Blender suena en este fotograma y en qué segundo (determinista: se fija el tiempo, no se avanza). */
export type Pose = { clip: string; t: number; cabeza: number };

export type EstadoMantis = {
  visible: boolean;
  pos: THREE.Vector3;
  rot: number;
  inclina: number;
  pose: Pose;
  /** segundo del plano (real) y segundo «de animación» (con cámara lenta) */
  tLocal: number;
  tAnim: number;
  /** progreso del plano 0-1 */
  avance: number;
  dur: number;
};

const suave = (x: number) => {
  const c = Math.min(Math.max(x, 0), 1);
  return c * c * (3 - 2 * c);
};
const v = (a: V3) => new THREE.Vector3(...a);

/** Duración del vuelo del salto (s de animación) desde que despega (0,5 s después de empezar el clip). */
const VUELO = 0.9;

/** Estado de la mantis en un fotograma: lo usan la escena 3D y las etiquetas (para anclar al cuerpo). */
export function estadoMantis(frame: number): EstadoMantis {
  const tramo = tramoEn(frame);
  const b: Beat = tramo.beat;
  const dur = tramo.dur / FPS;
  const tLocal = (frame - tramo.desde) / FPS;
  const lento = b.lento ?? 1;
  const tAnim = tLocal * lento;
  const avance = Math.min(Math.max(tLocal / dur, 0), 1);
  const m = b.mantis ?? {};
  const anim = b.anim ?? {};
  const giro = anim.cabeza ?? 0;
  let pos = v(m.pos ?? [0, 0, 0]);
  let inclina = m.inclina ?? 0;
  const rot = m.rot ?? 0;
  let visible = !m.oculta && !(m.desaparece !== undefined && tLocal >= m.desaparece);
  let pose: Pose = { clip: "reposo", t: (frame / FPS) % 4, cabeza: giro * Math.min(tLocal / 0.8, 1) };

  if (m.hasta) pos = pos.lerp(v(m.hasta), anim.caminar ? avance : suave(avance));
  if (anim.caminar) pose = { clip: "andar", t: tAnim % 2, cabeza: 0 };
  if (anim.ataque !== undefined && tAnim >= anim.ataque - 0.15) pose = { clip: "zarpazo", t: tAnim - anim.ataque + 0.15, cabeza: 0 };
  if (anim.clip) pose = { clip: anim.clip, t: anim.clip === "flotar" || anim.clip === "reposo" || anim.clip === "comer" ? (tAnim % 4) : tAnim, cabeza: 0 };
  if (anim.salto) {
    const s = anim.salto;
    const tc = tAnim - s.en;
    if (tc >= 0) {
      const u = (tc - 0.5) / VUELO;
      if (u < 1) {
        pose = { clip: "saltar", t: Math.min(tc, 1.19), cabeza: 0 };
        if (u > 0) {
          const k = Math.min(u, 1);
          const p0 = v(m.pos ?? [0, 0, 0]);
          pos = p0.clone().lerp(v(s.hasta), k);
          pos.y += s.altura * 4 * k * (1 - k);
          inclina = -0.9 * k;
        }
      } else {
        pose = { clip: "flotar", t: (tc - 0.5 - VUELO) % 4, cabeza: 0 };
        pos = v(s.hasta);
        inclina = -0.1;
      }
    }
  }
  if (b.escenario === "bajo_superficie" && visible) {
    // flota: sube y baja con las ondas
    pos.y += 0.02 * Math.sin(tLocal * 1.6);
  }
  return { visible, pos, rot, inclina, pose, tLocal, tAnim, avance, dur };
}

/** Matriz de la mantis en la escena (la misma para el modelo, los órganos y las anclas de las etiquetas). */
export function matrizMantis(e: EstadoMantis): THREE.Matrix4 {
  return new THREE.Matrix4().compose(e.pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.rot, e.inclina, "YXZ")), new THREE.Vector3(1, 1, 1));
}
