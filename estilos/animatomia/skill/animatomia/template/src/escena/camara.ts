import * as THREE from "three";
import type { V3 } from "../guion";
import { tramoEn } from "../tiempos";

export type EstadoCamara = { pos: THREE.Vector3; mira: THREE.Vector3; fov: number };

const suave = (x: number) => 1 - Math.pow(1 - x, 2.2); // push-in que frena al final
const v = (a: V3) => new THREE.Vector3(...a);

/** Cámara determinista: depende solo del fotograma (cada beat es un plano con corte seco). */
export function camaraEn(frame: number): EstadoCamara {
  const t = tramoEn(frame);
  const c = t.beat.camara;
  const p = suave(Math.min(Math.max((frame - t.desde) / t.dur, 0), 1));
  const pos = v(c.desde).lerp(v(c.hasta), p);
  const mira = v(c.mira).lerp(v(c.mira2 ?? c.mira), p);
  if (c.orbita) {
    // órbita lineal (sin frenar) alrededor de la vertical que pasa por el punto mirado
    const lineal = Math.min(Math.max((frame - t.desde) / t.dur, 0), 1);
    pos.sub(mira).applyAxisAngle(new THREE.Vector3(0, 1, 0), (lineal - 0.5) * c.orbita).add(mira);
  }
  return { pos, mira, fov: c.fov ?? 38 };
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

