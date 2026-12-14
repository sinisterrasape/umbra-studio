import React, { useMemo } from "react";
import * as THREE from "three";
import { ANATOMIA_CODIGO, ESTILO, MODELO, type Anatomia, type Ancla, type GusanoDentro } from "../guion";
import type { Rig } from "./rig";

/*
 * Mantis por código (respaldo mientras no haya un GLB con licencia libre en public/modelos/mantis.glb).
 * Espacio del modelo: cabeza hacia +X, patas apoyadas en y ≈ -0.38, unos 2,3 de largo.
 * El abdomen y los órganos comparten el mismo grupo para que el gusano quede siempre dentro.
 */

// abdomen de la mantis por código (la geometría del cuerpo se construye con estas medidas)
export const ABDOMEN = { ...ANATOMIA_CODIGO.abdomen, pos: new THREE.Vector3(...ANATOMIA_CODIGO.abdomen.pos) };

function matrizDe(an: Anatomia): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...an.abdomen.pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, an.abdomen.rotZ)),
    new THREE.Vector3(1, 1, 1),
  );
}
const matrizAbdomen = matrizDe(ANATOMIA_CODIGO);
const enAbdomen = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(matrizAbdomen);

function anclasDe(an: Anatomia): Record<Ancla, THREE.Vector3> {
  const m = matrizDe(an);
  const k = an.abdomen.largo / 1.15;
  const abd = (x: number, y: number, z: number) => new THREE.Vector3(x * k, y * k, z * k).applyMatrix4(m);
  const v = (p: [number, number, number]) => new THREE.Vector3(...p);
  return {
    cabeza: v(an.anclas.cabeza),
    ojo: v(an.anclas.ojo),
    pata: v(an.anclas.pata),
    torax: v(an.anclas.torax),
    intestino: v(an.anclas.intestino),
    abdomen: abd(-0.6, 0.05, 0),
    gusano: abd(-0.5, 0.05, 0.06),
    ala: abd(-0.5, 0.18, 0),
    punta: new THREE.Vector3(-1.15, 0.055, 0.05),
  };
}

const ANCLAS_CODIGO = anclasDe(ANATOMIA_CODIGO);
const ANCLAS_GLB = anclasDe(MODELO.anatomia);
/** anclas de las etiquetas según el modelo que se está usando */
export const anclasPara = (glb: boolean) => (glb ? ANCLAS_GLB : ANCLAS_CODIGO);

type Parte = { geo: THREE.BufferGeometry; tipo: "cuerpo" | "ojo" | "ala"; matriz?: THREE.Matrix4 };

const Y = new THREE.Vector3(0, 1, 0);

/** cápsula entre dos puntos */
function segmento(a: THREE.Vector3, b: THREE.Vector3, r: number, rFin = r): THREE.BufferGeometry {
  const dir = b.clone().sub(a);
  const largo = dir.length();
  const g =
    r === rFin
      ? new THREE.CapsuleGeometry(r, Math.max(largo - r, 0.001), 6, 14)
      : new THREE.CylinderGeometry(rFin, r, largo, 14, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, dir.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function esfera(c: THREE.Vector3, esc: [number, number, number], rot: [number, number, number] = [0, 0, 0]) {
  const g = new THREE.SphereGeometry(1, 28, 20);
  g.scale(...esc);
  g.rotateX(rot[0]);
  g.rotateY(rot[1]);
  g.rotateZ(rot[2]);
  g.translate(c.x, c.y, c.z);
  return g;
}

/** abdomen segmentado: torno a lo largo de -X desde la base */
function abdomenGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const anillos = 1 + 0.07 * Math.pow(Math.abs(Math.cos(s * Math.PI * 7)), 6);
    const r = ABDOMEN.radio * Math.pow(Math.sin(Math.PI * Math.min(s * 1.05, 1)), 0.55) * (s < 0.15 ? 0.75 + s * 1.6 : 1) * anillos;
    pts.push(new THREE.Vector2(Math.max(r, 0.002), -s * ABDOMEN.largo));
  }
  const g = new THREE.LatheGeometry(pts, 40);
  g.rotateZ(-Math.PI / 2); // eje del torno (Y) → X; el abdomen crece hacia -X
  g.scale(1, 0.92, 1.08);
  return g;
}

function construirPartes(): Parte[] {
  const partes: Parte[] = [];
  const cuerpo = (geo: THREE.BufferGeometry) => partes.push({ geo, tipo: "cuerpo" });

  // abdomen y alas (dentro del grupo del abdomen)
  partes.push({ geo: abdomenGeo(), tipo: "cuerpo", matriz: matrizAbdomen });
  for (const z of [-0.05, 0.05]) {
    const ala = esfera(P(-0.52, 0.17, z), [0.56, 0.025, 0.16], [0, z > 0 ? -0.05 : 0.05, 0]);
    partes.push({ geo: ala, tipo: "ala", matriz: matrizAbdomen });
  }

  // tórax: mesotórax + protórax largo
  cuerpo(esfera(P(-0.04, 0.04, 0), [0.15, 0.11, 0.11]));
  cuerpo(segmento(P(0.02, 0.06, 0), P(0.74, 0.44, 0), 0.055, 0.045));
  cuerpo(esfera(P(0.6, 0.36, 0), [0.09, 0.07, 0.075], [0, 0, 0.5]));

  // cabeza triangular, ojos grandes, piezas bucales y antenas
  cuerpo(esfera(P(0.82, 0.52, 0), [0.085, 0.11, 0.15], [0, 0, -0.35]));
  cuerpo(segmento(P(0.86, 0.45, 0), P(0.9, 0.38, 0), 0.03, 0.018));
  for (const s of [-1, 1]) {
    partes.push({ geo: esfera(P(0.85, 0.585, 0.15 * s), [0.06, 0.07, 0.055]), tipo: "ojo" });
    const ant = new THREE.CatmullRomCurve3([P(0.86, 0.62, 0.05 * s), P(1.05, 0.85, 0.12 * s), P(1.35, 0.98, 0.28 * s), P(1.62, 0.92, 0.36 * s)]);
    cuerpo(new THREE.TubeGeometry(ant, 24, 0.008, 6));
  }

  // patas raptoras plegadas (coxa → fémur con espinas → tibia)
  for (const s of [-1, 1]) {
    const z = 0.075 * s;
    const a = P(0.62, 0.36, z), b = P(0.76, 0.06, z + 0.03 * s), c = P(0.98, 0.36, z + 0.02 * s), d = P(0.84, 0.1, z + 0.02 * s);
    cuerpo(segmento(a, b, 0.038, 0.032));
    cuerpo(segmento(b, c, 0.048, 0.03));
    cuerpo(segmento(c, d, 0.026, 0.016));
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const base = b.clone().lerp(c, t);
      const espina = new THREE.ConeGeometry(0.011, 0.07, 6);
      espina.rotateZ(Math.PI * 0.85);
      espina.translate(base.x + 0.03, base.y - 0.02, base.z);
      cuerpo(espina);
    }
  }

  // patas para andar: medias y traseras (fémur hacia fuera y arriba, tibia hasta la hoja)
  const pata = (base: THREE.Vector3, rodilla: THREE.Vector3, pie: THREE.Vector3) => {
    cuerpo(segmento(base, rodilla, 0.026, 0.022));
    cuerpo(segmento(rodilla, pie, 0.018, 0.012));
    cuerpo(segmento(pie, pie.clone().add(P(0.08, -0.01, 0)), 0.01));
  };
  for (const s of [-1, 1]) {
    pata(P(0.02, 0.0, 0.08 * s), P(0.16, 0.16, 0.42 * s), P(0.36, -0.37, 0.55 * s));
    pata(P(-0.12, -0.01, 0.09 * s), P(-0.34, 0.18, 0.46 * s), P(-0.72, -0.37, 0.6 * s));
  }
  return partes;
}

export function organos(an: Anatomia) {
  const m = matrizDe(an);
  const k = an.abdomen.largo / 1.15; // el recorrido se diseñó para un abdomen de 1,15
  const kr = an.abdomen.radio / 0.2;
  const enAbd = (x: number, y: number, z: number) => new THREE.Vector3(x * k, y * kr, z * kr).applyMatrix4(m);
  // intestino: de la boca, por el protórax, y en zigzag a lo largo del abdomen
  const ptsAbd = [] as THREE.Vector3[];
  for (let i = 0; i <= 10; i++) {
    const s = i / 10;
    ptsAbd.push(enAbd(-0.05 - s * 1.0, -0.02 + 0.05 * Math.sin(s * Math.PI * 3), 0.04 * Math.cos(s * Math.PI * 4)));
  }
  // dos tramos: fino por el tórax (en el GLB erguido sube en vertical) y más grueso en el abdomen
  const esofago = new THREE.CatmullRomCurve3([...an.frente.map((p) => new THREE.Vector3(...p)), ptsAbd[0]]);
  const intestino = new THREE.CatmullRomCurve3(ptsAbd);
  // gusano gordiano: 2-3 hebras finas enredadas a lo largo del abdomen
  const ptsGusano: THREE.Vector3[] = [];
  const pasos = 1400;
  for (let i = 0; i <= pasos; i++) {
    const s = i / pasos;
    const u = 0.5 + 0.44 * Math.sin(2 * Math.PI * 1.6 * s) + 0.04 * Math.sin(2 * Math.PI * 6.3 * s + 0.7);
    const x = -0.12 - u * 0.9;
    const env = Math.pow(Math.sin(Math.PI * (0.05 + u * 0.9)), 0.8);
    const ang = 2 * Math.PI * (4.5 * s + 0.5 * Math.sin(2 * Math.PI * 2.3 * s));
    const r = env * (0.045 + 0.065 * Math.abs(Math.sin(2 * Math.PI * 5.1 * s + 1.1)));
    ptsGusano.push(enAbd(x, 0.025 + r * Math.cos(ang) * 0.9, r * Math.sin(ang)));
  }
  const gusano = new THREE.CatmullRomCurve3(ptsGusano);
  // larva atravesando la pared del intestino: de dentro del tubo hacia la cavidad (arriba y a un lado)
  const pIn = intestino.getPointAt(0.35);
  const larva = new THREE.CatmullRomCurve3([pIn, pIn.clone().add(new THREE.Vector3(-0.05, 0.03, 0.03)), pIn.clone().add(new THREE.Vector3(-0.12, 0.06, 0.07)), pIn.clone().add(new THREE.Vector3(-0.2, 0.06, 0.08))]);
  return {
    esofago: new THREE.TubeGeometry(esofago, 120, 0.012, 10),
    intestino: new THREE.TubeGeometry(intestino, 220, 0.026, 12),
    gusano: new THREE.TubeGeometry(gusano, 2400, 0.0055, 8),
    curvaEsofago: esofago,
    curvaIntestino: intestino,
    larva,
  };
}

type Colores = { intestino: string; gusano: string };

export const MantisProcedural: React.FC<{ rayosX: boolean; materialRayos: THREE.Material; materialRayosSuave: THREE.Material }> = ({ rayosX, materialRayos, materialRayosSuave }) => {
  const partes = useMemo(construirPartes, []);
  const mats = useMemo(
    () => ({
      cuerpo: new THREE.MeshPhysicalMaterial({ color: ESTILO.cuerpo, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.18, sheen: 0.15, sheenColor: new THREE.Color("#c8f08a") }),
      ojo: new THREE.MeshPhysicalMaterial({ color: ESTILO.ojo, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
      ala: new THREE.MeshPhysicalMaterial({ color: ESTILO.ala, roughness: 0.4, clearcoat: 0.6, transparent: true, opacity: 0.9 }),
    }),
    [],
  );
  const identidad = useMemo(() => new THREE.Matrix4(), []);
  return (
    <group>
      {partes.map((p, i) => (
        <mesh
          key={i}
          geometry={p.geo}
          material={rayosX ? (p.tipo === "ala" ? materialRayosSuave : materialRayos) : mats[p.tipo]}
          matrixAutoUpdate={false}
          matrix={p.matriz ?? identidad}
          renderOrder={rayosX ? 2 : 0}
          castShadow={!rayosX}
        />
      ))}
    </group>
  );
};

/** Órganos (opacos, colores planos): solo se ven tras el corte a rayos X. */
/** Movimiento de los órganos en el vertex shader: el gusano se retuerce y el intestino late (peristalsis). */
function animarOrgano(mat: THREE.Material, rig: Rig, tipo: "gusano" | "intestino") {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uT = rig.uT;
    const mov =
      tipo === "gusano"
        ? "transformed += vec3(0.0, 0.010 * sin(uT * 3.1 + position.x * 38.0 + position.z * 21.0), 0.010 * cos(uT * 2.7 + position.x * 31.0));"
        : "transformed += normal * 0.006 * max(sin(uT * 4.0 - position.x * 26.0), 0.0);";
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uT;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${mov}`);
  };
  mat.customProgramCacheKey = () => `organo-${tipo}`;
}

export const Organos: React.FC<{
  visible: boolean;
  colores: Colores;
  glb: boolean;
  rig: Rig;
  /** fase del gusano dentro (por defecto, enrollado y crecido) */
  estado?: GusanoDentro;
  /** progreso del plano (0-1) para cápsula que baja, larva que atraviesa y gusano que crece */
  avance?: number;
  /** matriz que sigue al hueso del abdomen (los órganos nunca se salen del cuerpo al animarlo) */
  matriz?: THREE.Matrix4 | null;
}> = ({ visible, colores, glb, rig, estado, avance = 0, matriz }) => {
  const org = useMemo(() => organos(glb ? MODELO.anatomia : ANATOMIA_CODIGO), [glb]);
  const mats = useMemo(
    () => ({
      intestino: new THREE.MeshStandardMaterial({ color: colores.intestino, roughness: 0.55 }),
      // el tramo del tórax, discreto: que el protagonista sea el abdomen
      esofago: new THREE.MeshStandardMaterial({ color: colores.intestino, roughness: 0.6, transparent: true, opacity: 0.35, depthWrite: false }),
      gusano: new THREE.MeshStandardMaterial({ color: colores.gusano, roughness: 0.45, emissive: new THREE.Color(colores.gusano), emissiveIntensity: 0.12 }),
      capsula: new THREE.MeshStandardMaterial({ color: "#fff2c8", roughness: 0.3, emissive: new THREE.Color("#ffd27a"), emissiveIntensity: 0.6 }),
    }),
    [colores.intestino, colores.gusano],
  );
  useMemo(() => {
    animarOrgano(mats.gusano, rig, "gusano");
    animarOrgano(mats.intestino, rig, "intestino");
  }, [mats, rig]);
  const fase = estado?.fase ?? "enrollado";
  // gusano enrollado: se dibuja solo la fracción crecida (crece durante el plano)
  const [c0, c1] = estado?.crecer ?? [1, 1];
  const fraccion = c0 + (c1 - c0) * avance;
  const total = org.gusano.index ? org.gusano.index.count : 0;
  org.gusano.setDrawRange(0, Math.max(6, Math.floor((total * fraccion) / 6) * 6));
  // cápsula: baja por el esófago y entra en el intestino
  const posCapsula =
    avance < 0.5 ? org.curvaEsofago.getPointAt(Math.min(avance / 0.5, 1)) : org.curvaIntestino.getPointAt(Math.min(((avance - 0.5) / 0.5) * 0.35, 0.35));
  const larvaGeo = useMemo(() => new THREE.TubeGeometry(org.larva, 60, 0.008, 8), [org.larva]);
  const nLarva = larvaGeo.index ? larvaGeo.index.count : 0;
  larvaGeo.setDrawRange(0, Math.max(6, Math.floor((nLarva * Math.min(avance * 1.4, 1)) / 6) * 6));
  return (
    <group visible={visible} matrixAutoUpdate={!matriz} matrix={matriz ?? undefined}>
      <mesh geometry={org.esofago} material={mats.esofago} />
      <mesh geometry={org.intestino} material={mats.intestino} />
      {fase === "enrollado" ? <mesh geometry={org.gusano} material={mats.gusano} /> : null}
      {fase === "capsula" ? (
        <mesh position={posCapsula} material={mats.capsula}>
          <sphereGeometry args={[0.03, 16, 12]} />
        </mesh>
      ) : null}
      {fase === "larva" ? <mesh geometry={larvaGeo} material={mats.gusano} /> : null}
    </group>
  );
};
