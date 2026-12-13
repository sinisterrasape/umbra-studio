import * as THREE from "three";

/*
 * «Rig» por código para un GLB sin esqueleto: la malla se divide por zonas (en el espacio normalizado del modelo,
 * cabeza hacia +X, patas en y ≈ -0.4) y cada zona se mueve en el vertex shader con pesos suaves:
 *   - abdomen: respiración (se ensancha) y la punta sube y baja;
 *   - cabeza + antenas: giro (yaw) e inclinación; las antenas, además, ondulan;
 *   - patas raptoras: vaivén en reposo y golpe de caza (uGolpe 0→1);
 *   - patas: pasos alternos mientras uPaso = 1.
 * Las zonas están medidas sobre «Praying Mantis» de VirReal4; para otro animal hay que medirlas de nuevo (ZONAS).
 */

export const ZONAS = {
  // cabeza: por encima de y 0.66-0.74 y por detrás de x 0.24-0.32 (para no arrastrar las patas raptoras)
  cabeza: { y: [0.66, 0.74], xFin: [0.24, 0.32], pivote: [0.03, 0.72, 0] },
  antenas: { y: [0.92, 1.0] },
  raptoras: { x: [0.16, 0.3], y: [-0.02, 0.1], pivote: [0.08, 0.58, 0] },
  abdomen: { x: [-0.12, -0.35], pivote: [-0.08, 0.03, 0] },
  patas: { y: [-0.04, -0.24] },
};

export type Rig = { uT: { value: number }; uGolpe: { value: number }; uPaso: { value: number }; uCabeza: { value: number } };

export const crearRig = (): Rig => ({ uT: { value: 0 }, uGolpe: { value: 0 }, uPaso: { value: 0 }, uCabeza: { value: 0 } });

const v3 = (p: number[]) => `vec3(${p.map((n) => n.toFixed(3)).join(", ")})`;
const Z = ZONAS;

export const RIG_GLSL = /* glsl */ `
uniform float uT;
uniform float uGolpe;
uniform float uPaso;
uniform float uCabeza;

vec3 rotarY(vec3 p, vec3 c, float a) {
  vec3 q = p - c; float s = sin(a), k = cos(a);
  return c + vec3(k * q.x + s * q.z, q.y, -s * q.x + k * q.z);
}
vec3 rotarZ(vec3 p, vec3 c, float a) {
  vec3 q = p - c; float s = sin(a), k = cos(a);
  return c + vec3(k * q.x - s * q.y, s * q.x + k * q.y, q.z);
}

vec3 rig(vec3 p) {
  float wCabeza = smoothstep(${Z.cabeza.y[0].toFixed(3)}, ${Z.cabeza.y[1].toFixed(3)}, p.y) * (1.0 - smoothstep(${Z.cabeza.xFin[0].toFixed(3)}, ${Z.cabeza.xFin[1].toFixed(3)}, p.x));
  float wAntena = smoothstep(${Z.antenas.y[0].toFixed(3)}, ${Z.antenas.y[1].toFixed(3)}, p.y) * wCabeza;
  float wRaptor = smoothstep(${Z.raptoras.x[0].toFixed(3)}, ${Z.raptoras.x[1].toFixed(3)}, p.x) * smoothstep(${Z.raptoras.y[0].toFixed(3)}, ${Z.raptoras.y[1].toFixed(3)}, p.y) * (1.0 - wCabeza);
  float wAbd = smoothstep(${Z.abdomen.x[0].toFixed(3)}, ${Z.abdomen.x[1].toFixed(3)}, p.x);
  float wPata = smoothstep(${Z.patas.y[0].toFixed(3)}, ${Z.patas.y[1].toFixed(3)}, p.y) * (1.0 - wRaptor);

  vec3 q = p;

  // abdomen: respiración (ensancha y/z alrededor de su eje) y la punta sube y baja despacio
  float resp = sin(uT * 2.0 * 3.14159 * 0.55);
  vec3 eje = vec3(q.x, 0.03, 0.0);
  q = mix(q, eje + (q - eje) * (1.0 + 0.035 * resp), wAbd);
  q = mix(q, rotarZ(q, ${v3(Z.abdomen.pivote)}, -0.035 * sin(uT * 1.3)), wAbd * smoothstep(-0.2, -0.9, p.x));

  // patas raptoras: vaivén en reposo + golpe (hacia delante y abajo)
  float vaiven = 0.035 * sin(uT * 1.7) + 0.02 * sin(uT * 4.1);
  // armado (uGolpe < 0): la pata sube girando; zarpazo (uGolpe > 0): se estira hacia delante (+X) hacia la presa
  float arma = min(uGolpe, 0.0), lanza = max(uGolpe, 0.0);
  q = mix(q, rotarZ(q, ${v3(Z.raptoras.pivote)}, vaiven - 0.85 * arma - 0.5 * lanza), wRaptor);
  q += wRaptor * lanza * vec3(0.26, -0.05, 0.06);

  // cabeza: giro (yaw) e inclinación; antenas que ondulan
  float yaw = uCabeza + 0.10 * sin(uT * 0.7) + 0.04 * sin(uT * 2.3);
  q = mix(q, rotarY(q, ${v3(Z.cabeza.pivote)}, yaw), wCabeza);
  q = mix(q, rotarZ(q, ${v3(Z.cabeza.pivote)}, 0.05 * sin(uT * 1.1)), wCabeza);
  float h = max(p.y - ${Z.antenas.y[0].toFixed(3)}, 0.0);
  q += wAntena * vec3(0.0, 0.0, 0.12 * h * sin(uT * 3.2 + p.y * 9.0));

  // pasos: cada pata se levanta por turnos (trípode alterno), solo mientras camina
  float lado = sign(p.z + 0.0001);
  float fase = uT * 5.0 + (p.x > 0.0 ? 0.0 : 3.14159) + (lado > 0.0 ? 0.0 : 3.14159);
  float alza = max(sin(fase), 0.0);
  q.y += wPata * uPaso * 0.13 * alza;
  q.x += wPata * uPaso * 0.035 * cos(fase);

  return q;
}
`;

/** Inyecta el rig en un material estándar de three.js (el del GLB). */
export function aplicarRig(material: THREE.Material, rig: Rig): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, rig);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${RIG_GLSL}`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 rigW = modelMatrix * vec4(transformed, 1.0);
         rigW.xyz = rig(rigW.xyz);
         transformed = (inverse(modelMatrix) * rigW).xyz;`,
      );
  };
  material.customProgramCacheKey = () => "rig-v1";
  material.needsUpdate = true;
}

/**
 * Curva del golpe de caza (negativo = la pata sube y se arma; positivo = zarpazo hacia delante y abajo):
 * se arma en 0,25 s, golpea en 0,14 s, aguanta 0,15 s y vuelve en 0,5 s.
 */
export function curvaGolpe(t: number): number {
  const suave = (x: number) => x * x * (3 - 2 * x);
  if (t < 0) return 0;
  if (t < 0.25) return -0.55 * suave(t / 0.25);
  if (t < 0.39) return -0.55 + 1.55 * Math.sin(((t - 0.25) / 0.14) * Math.PI / 2);
  if (t < 0.54) return 1;
  if (t < 1.04) return 1 - suave((t - 0.54) / 0.5);
  return 0;
}
