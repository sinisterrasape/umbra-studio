import React, { useMemo } from "react";
import * as THREE from "three";
import type { Actor } from "../guion";
import { MODELOS_TEMP, ModeloTempVista, type ModelosTemp } from "./ModelosTemp";

/*
 * Animales secundarios hechos por código (deterministas: solo dependen de `t`, el segundo del plano).
 * Escala: la mantis mide ~2,3 (7 cm) → 1 cm ≈ 0,33. Cada actor mira hacia +X en su espacio local.
 * Si en public/modelos/ hay un GLB para el animal (trucha.glb, mosquito.glb), se usará en su lugar (pendiente).
 */

const suave = (x: number) => {
  const c = Math.min(Math.max(x, 0), 1);
  return c * c * (3 - 2 * c);
};

function mulberry(semilla: number) {
  let a = semilla;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────────────────────────────────── gusano gordiano libre (saliendo o nadando)
const matGusano = new THREE.MeshStandardMaterial({ color: "#7a4d27", roughness: 0.38, emissive: new THREE.Color("#3a1d08"), emissiveIntensity: 0.25 });

export const GusanoLibre: React.FC<{ t: number; visible: number; nadando: boolean; grosor?: number }> = ({ t, visible, nadando, grosor = 0.022 }) => {
  const L = 6.2; // ≈ 3 veces la mantis
  const largo = Math.max(visible, 0.02) * L;
  const pts: THREE.Vector3[] = [];
  const N = 160;
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * largo;
    if (nadando) {
      // la cabeza va delante (s = 0) y el cuerpo ondula detrás con una onda que viaja hacia la cola
      pts.push(new THREE.Vector3(-s, 0.16 * Math.sin(s * 2.6 - t * 5.5), 0.22 * Math.sin(s * 1.7 - t * 4.1)));
    } else {
      // sale por la punta del abdomen: cuelga hacia abajo y se enrosca, la parte libre se retuerce
      const k = s - largo; // la punta libre es la que más se mueve
      const giro = s * 1.9 + t * 1.6;
      const r = 0.12 + 0.05 * s;
      pts.push(new THREE.Vector3(-0.12 * s + r * Math.sin(giro), -0.42 * s + 0.08 * Math.sin(k * 3 + t * 4), r * Math.cos(giro)));
    }
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, grosor, 10);
  return <mesh geometry={geo} material={matGusano} castShadow />;
};

// ───────────────────────────────────────── cordón de huevos
// Cordón gelatinoso translúcido con miles de huevos diminutos dentro (no un tubo liso).
const R_CORDON = 0.05;
export const Huevos: React.FC<{ t: number }> = () => {
  const { curva, tubo, huevos } = useMemo(() => {
    const r = mulberry(17);
    // camino enredado sobre la arena
    const ctrl: THREE.Vector3[] = [];
    let p = new THREE.Vector3(-0.9, 0, -0.2);
    let ang = 0;
    for (let i = 0; i < 26; i++) {
      ang += (r() - 0.5) * 1.6;
      p = p.clone().add(new THREE.Vector3(Math.cos(ang) * 0.16, 0.02 + r() * 0.05 * Math.sin(i), Math.sin(ang) * 0.16));
      if (Math.hypot(p.x, p.z) > 0.9) ang += Math.PI * 0.7;
      ctrl.push(p);
    }
    const curva = new THREE.CatmullRomCurve3(ctrl);
    const tubo = new THREE.TubeGeometry(curva, 400, R_CORDON, 14);
    // huevos: posición a lo largo (u), ángulo y radio dentro del cordón, tamaño
    const n = 2600;
    const huevos = Array.from({ length: n }, () => ({ u: r(), a: r() * Math.PI * 2, d: Math.sqrt(r()) * R_CORDON * 0.8, s: 0.75 + r() * 0.5 }));
    return { curva, tubo, huevos };
  }, []);
  const mats = useMemo(
    () => ({
      gel: new THREE.MeshPhysicalMaterial({ color: "#e8f1ec", roughness: 0.08, transparent: true, opacity: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: THREE.DoubleSide }),
      huevo: new THREE.MeshStandardMaterial({ color: "#f4ecd6", roughness: 0.45, emissive: new THREE.Color("#4a4230"), emissiveIntensity: 0.35 }),
    }),
    [],
  );
  const malla = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0105, 8, 6), mats.huevo, huevos.length);
    const col = new THREE.Color();
    huevos.forEach((h, i) => m.setColorAt(i, col.setHSL(0.12, 0.35, 0.78 + 0.16 * (h.s - 1))));
    return m;
  }, [huevos, mats.huevo]);
  const frames = useMemo(() => curva.computeFrenetFrames(800, false), [curva]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Vector3();
  huevos.forEach((h, i) => {
    const k = Math.min(Math.floor(h.u * 800), 799);
    const c = curva.getPointAt(h.u);
    const off = frames.normals[k].clone().multiplyScalar(Math.cos(h.a) * h.d).addScaledVector(frames.binormals[k], Math.sin(h.a) * h.d);
    m.compose(e.set(c.x + off.x, c.y + off.y + 0.05, c.z + off.z), q, new THREE.Vector3(h.s, h.s * 0.85, h.s));
    malla.setMatrixAt(i, m);
  });
  malla.instanceMatrix.needsUpdate = true;
  return (
    <group>
      <primitive object={malla} />
      <mesh geometry={tubo} material={mats.gel} position={[0, 0.05, 0]} renderOrder={2} />
    </group>
  );
};

// ───────────────────────────────────────── larva del gordiano (con ganchos y estilete)
export const LarvaGordiano: React.FC<{ t: number }> = ({ t }) => {
  const mats = useMemo(
    () => ({
      cuerpo: new THREE.MeshPhysicalMaterial({ color: "#e9dcc0", roughness: 0.3, transmission: 0.35, thickness: 0.05 }),
      gancho: new THREE.MeshStandardMaterial({ color: "#5a3a1c", roughness: 0.4 }),
    }),
    [],
  );
  const ganchos = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
  const ondula = 0.15 * Math.sin(t * 7);
  return (
    <group rotation={[0, 0, ondula * 0.3]}>
      <mesh material={mats.cuerpo} rotation={[0, 0, Math.PI / 2]} position={[-0.17, 0, 0]}>
        <capsuleGeometry args={[0.035, 0.3, 8, 16]} />
      </mesh>
      {ganchos.map((a, i) => (
        <mesh key={i} material={mats.gancho} position={[0.03, 0.035 * Math.cos(a), 0.035 * Math.sin(a)]} rotation={[a, 0, -Math.PI / 2 - 0.5]}>
          <coneGeometry args={[0.008, 0.05, 6]} />
        </mesh>
      ))}
      <mesh material={mats.gancho} position={[0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.006, 0.08, 6]} />
      </mesh>
    </group>
  );
};

// ───────────────────────────────────────── larva roja de quironómido
export const LarvaQuironomido: React.FC<{ t: number }> = ({ t }) => {
  const mats = useMemo(
    () => ({
      cuerpo: new THREE.MeshPhysicalMaterial({ color: "#b3121b", roughness: 0.3, clearcoat: 0.6, sheen: 0.4, sheenColor: new THREE.Color("#ff6060") }),
      cabeza: new THREE.MeshStandardMaterial({ color: "#3b2414", roughness: 0.4 }),
    }),
    [],
  );
  const segs = 13;
  const L = 0.95;
  const piezas = Array.from({ length: segs }, (_, i) => {
    const u = i / (segs - 1);
    // ondulación en «8» típica de estas larvas
    const fase = t * 5.5;
    const x = -u * L;
    const y = 0.06 * Math.sin(u * 6 - fase) * u;
    const z = 0.12 * Math.sin(u * 4 - fase * 0.8) * u;
    return { pos: [x, y, z] as [number, number, number], r: 0.045 * (1 - 0.25 * Math.abs(u - 0.4)) };
  });
  return (
    <group>
      {piezas.map((p, i) => (
        <mesh key={i} material={mats.cuerpo} position={p.pos} scale={[1.35, 1, 1]} castShadow>
          <sphereGeometry args={[p.r, 14, 10]} />
        </mesh>
      ))}
      <mesh material={mats.cabeza} position={[0.055, 0, 0]} castShadow>
        <sphereGeometry args={[0.035, 12, 10]} />
      </mesh>
      {[-1, 1].map((l) => (
        <mesh key={l} material={mats.cuerpo} position={[piezas[segs - 1].pos[0] - 0.04, piezas[segs - 1].pos[1], piezas[segs - 1].pos[2] + l * 0.02]} rotation={[0, 0, Math.PI / 2 + l * 0.4]}>
          <coneGeometry args={[0.012, 0.09, 6]} />
        </mesh>
      ))}
    </group>
  );
};

// ───────────────────────────────────────── quironómido adulto (mosquito no picador)
/** Par de alas transparentes que baten (se usa en el mosquito por código y sobre el modelo descargado). */
export const AlasMosquito: React.FC<{ t: number; escala?: number }> = ({ t, escala = 1 }) => {
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#dfefff", roughness: 0.1, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), []);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.04, 0.03, 0.2, 0.035, 0.24, 0.005);
    s.bezierCurveTo(0.2, -0.02, 0.05, -0.012, 0, 0);
    return new THREE.ShapeGeometry(s, 12);
  }, []);
  // batido rápido: a 30 fps se ve como un temblor de las alas, más un halo borroso del barrido
  const aleteo = Math.sin(t * 2 * Math.PI * 9.3);
  return (
    <group scale={escala}>
      {[-1, 1].map((l) => (
        <group key={l}>
          <mesh geometry={geo} material={mat} rotation={[-Math.PI / 2 + l * (0.3 + aleteo * 0.9), l * 0.25, Math.PI]} scale={[1, l, 1]} />
          <mesh geometry={geo} material={mat} rotation={[-Math.PI / 2 + l * (0.3 - aleteo * 0.5), l * 0.35, Math.PI]} scale={[1, l, 1]} />
        </group>
      ))}
    </group>
  );
};

export const Mosquito: React.FC<{ t: number }> = ({ t }) => {
  const mats = useMemo(
    () => ({
      cuerpo: new THREE.MeshStandardMaterial({ color: "#5a5a3a", roughness: 0.5 }),
      pata: new THREE.MeshStandardMaterial({ color: "#3d3a28", roughness: 0.6 }),
      ala: new THREE.MeshPhysicalMaterial({ color: "#dfefff", roughness: 0.1, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
      antena: new THREE.MeshStandardMaterial({ color: "#8a8460", roughness: 0.8 }),
    }),
    [],
  );
  const alaGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.04, 0.03, 0.2, 0.035, 0.24, 0.005);
    s.bezierCurveTo(0.2, -0.02, 0.05, -0.012, 0, 0);
    return new THREE.ShapeGeometry(s, 12);
  }, []);
  const aleteo = 0.9 * Math.sin(t * 2 * Math.PI * 9); // a 30 fps se ve como un batido rápido
  const patas = [-1, 0, 1].flatMap((i) => [-1, 1].map((l) => ({ x: 0.02 * i, l })));
  return (
    <group scale={1.3}>
      {/* tórax, cabeza y abdomen fino */}
      <mesh material={mats.cuerpo} scale={[1.2, 1, 0.9]}>
        <sphereGeometry args={[0.04, 14, 10]} />
      </mesh>
      <mesh material={mats.cuerpo} position={[0.055, -0.005, 0]}>
        <sphereGeometry args={[0.022, 12, 10]} />
      </mesh>
      <mesh material={mats.cuerpo} position={[-0.12, -0.01, 0]} rotation={[0, 0, Math.PI / 2 + 0.08]}>
        <capsuleGeometry args={[0.014, 0.15, 6, 10]} />
      </mesh>
      {/* antenas plumosas */}
      {[-1, 1].map((l) => (
        <mesh key={l} material={mats.antena} position={[0.08, 0.01, l * 0.012]} rotation={[l * 0.5, 0, -Math.PI / 2 + 0.6]}>
          <coneGeometry args={[0.012, 0.06, 8]} />
        </mesh>
      ))}
      {/* patas largas */}
      {patas.map((p, i) => (
        <group key={i} position={[p.x, -0.02, p.l * 0.02]} rotation={[p.l * 1.0, 0, 0.2 * p.x * 20]}>
          <mesh material={mats.pata} position={[0, -0.07, 0]}>
            <cylinderGeometry args={[0.003, 0.002, 0.14, 4]} />
          </mesh>
        </group>
      ))}
      {/* alas */}
      {[-1, 1].map((l) => (
        <mesh key={l} geometry={alaGeo} material={mats.ala} position={[0.0, 0.03, l * 0.01]} rotation={[-Math.PI / 2 + l * (0.3 + aleteo * 0.6), l * 0.25, Math.PI]} scale={[1, l, 1]} />
      ))}
    </group>
  );
};

// ───────────────────────────────────────── trucha de arroyo (salvelino)
function geoPez(): THREE.BufferGeometry {
  // cuerpo: perfil fusiforme a lo largo de X (cabeza en +X), aplanado de lado
  const segX = 64, segR = 24, L = 3.2;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segX; i++) {
    const u = i / segX; // 0 = hocico, 1 = cola
    const r = 0.4 * Math.pow(Math.sin(Math.PI * Math.min(u * 1.02, 1)), 0.8) * (1 - 0.6 * u) + 0.025;
    for (let j = 0; j <= segR; j++) {
      const a = (j / segR) * Math.PI * 2;
      pos.push(L * (0.45 - u), r * Math.cos(a) * 1.1, r * Math.sin(a) * 0.48);
      uv.push(u, j / segR);
    }
  }
  for (let i = 0; i < segX; i++)
    for (let j = 0; j < segR; j++) {
      const a = i * (segR + 1) + j, b = a + segR + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function materialPez(t: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.15 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = t;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uT; varying vec2 vUvPez; varying float vAlto;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float u = clamp((1.44 - position.x) / 3.2, 0.0, 1.0);
         transformed.z += 0.28 * u * u * sin(u * 5.0 - uT * 7.0);
         vUvPez = uv; vAlto = position.y;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vUvPez; varying float vAlto;\nfloat hp(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }")
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        `float lomo = smoothstep(-0.28, 0.12, vAlto);
         vec3 c = mix(vec3(0.78, 0.70, 0.55), vec3(0.12, 0.17, 0.10), lomo);
         c = mix(c, vec3(0.72, 0.30, 0.20), smoothstep(0.07, 0.0, abs(vAlto + 0.08)) * 0.6);
         vec2 celda = floor(vec2(vUvPez.x * 40.0, vUvPez.y * 26.0));
         vec2 f = fract(vec2(vUvPez.x * 40.0, vUvPez.y * 26.0)) - 0.5;
         float mancha = step(0.62, hp(celda)) * smoothstep(0.32, 0.18, length(f)) * lomo;
         c = mix(c, vec3(0.95, 0.88, 0.7), mancha);
         vec4 diffuseColor = vec4(c, opacity);`,
      );
  };
  return m;
}

export const Trucha: React.FC<{ t: number; boca: number }> = ({ t, boca }) => {
  const reloj = useMemo(() => ({ value: 0 }), []);
  reloj.value = t;
  const geo = useMemo(geoPez, []);
  const mat = useMemo(() => materialPez(reloj), [reloj]);
  const aleta = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3a3f2a", roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }), []);
  const ojo = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0b0b08", roughness: 0.1, metalness: 0.3 }), []);
  const cola = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(-0.55, 0.42);
    s.quadraticCurveTo(-0.42, 0, -0.55, -0.42);
    s.lineTo(0, 0);
    return new THREE.ShapeGeometry(s, 8);
  }, []);
  const dorsal = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.12, 0.32);
    s.lineTo(-0.3, 0.05);
    s.lineTo(0, 0);
    return new THREE.ShapeGeometry(s, 4);
  }, []);
  const colaZ = 0.28 * Math.sin(5 - t * 7);
  return (
    <group>
      <mesh geometry={geo} material={mat} castShadow />
      <mesh geometry={cola} material={aleta} position={[-1.72, 0, colaZ]} rotation={[0, -colaZ * 0.8, 0]} />
      <mesh geometry={dorsal} material={aleta} position={[0.1, 0.4, 0.02 * Math.sin(t * 7)]} />
      {[-1, 1].map((l) => (
        <mesh key={l} material={ojo} position={[1.15, 0.12, l * 0.17]}>
          <sphereGeometry args={[0.045, 12, 10]} />
        </mesh>
      ))}
      {/* mandíbula: la boca se abre al atacar */}
      <mesh material={aleta} position={[1.3, -0.1 - 0.12 * boca, 0]} rotation={[0, 0, -0.5 * boca]} scale={[0.25, 0.05, 0.16]}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
    </group>
  );
};

// ───────────────────────────────────────── actor genérico (posición, recorrido y tiempo)
/** Dónde está un actor en el segundo `t` del plano (lo usan la escena 3D y las etiquetas que lo siguen). */
export function transformActor(a: Actor, t: number, dur: number) {
  const en = a.en ?? 0;
  const visible = t >= en && (a.fin === undefined || t < a.fin);
  // el recorrido acaba en `en + dura` si se indica; si no, al desaparecer o al final del plano
  const finMov = a.dura !== undefined ? en + a.dura : a.fin ?? dur;
  const p = a.hasta ? suave((t - en) / Math.max(finMov - en, 0.01)) : 0;
  let desde = new THREE.Vector3(...a.pos);
  let hasta = a.hasta ? new THREE.Vector3(...a.hasta) : undefined;
  let pos = hasta ? desde.clone().lerp(hasta, p) : desde.clone();
  // segundo tramo: de `hasta` a `luego` entre el final del primero y el final del plano
  if (hasta && a.luego && t > finMov) {
    const q = suave((t - finMov) / Math.max(dur - finMov, 0.01));
    desde = hasta;
    hasta = new THREE.Vector3(...a.luego);
    pos = desde.clone().lerp(hasta, q);
  }
  const tl = t - en;
  // giro: hacia donde se mueve (si se mueve) o el indicado
  let rot = a.rot ?? 0;
  let incl = 0;
  if (hasta) {
    const d = hasta.clone().sub(desde);
    if (a.rot === undefined) rot = Math.atan2(-d.z, d.x);
    if (a.inclinar) incl = Math.atan2(d.y, Math.hypot(d.x, d.z));
    // al empezar el segundo tramo el giro cambia en 0,6 s (no de golpe)
    if (a.luego && a.hasta && t > finMov) {
      const d1 = new THREE.Vector3(...a.hasta).sub(new THREE.Vector3(...a.pos));
      const k = suave((t - finMov) / 0.6);
      const rot1 = a.rot ?? Math.atan2(-d1.z, d1.x);
      const incl1 = a.inclinar ? Math.atan2(d1.y, Math.hypot(d1.x, d1.z)) : 0;
      let dr = rot - rot1;
      dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      rot = rot1 + dr * k;
      incl = incl1 + (incl - incl1) * k;
    }
  }
  // vuelo/natación: pequeño balanceo vertical
  const bob = a.tipo === "mosquito" ? 0.04 * Math.sin(tl * 9) : a.tipo === "trucha" ? 0.05 * Math.sin(tl * 2) : 0;
  pos.y += bob;
  return { visible, pos, rot, incl, tl };
}

export const ActorEscena: React.FC<{ a: Actor; t: number; dur: number; temp?: ModelosTemp }> = ({ a, t, dur, temp }) => {
  const { visible, pos, rot, incl, tl } = transformActor(a, t, dur);
  if (!visible) return null;
  let cuerpo: React.ReactNode = null;
  switch (a.tipo) {
    case "gusano":
      cuerpo = <GusanoLibre t={tl} visible={a.dura !== undefined ? suave(tl / a.dura) : 1} nadando={a.dura === undefined} grosor={a.grosor} />;
      break;
    case "huevos":
      cuerpo = <Huevos t={t} />;
      break;
    case "larva_gordiano":
      cuerpo = <LarvaGordiano t={tl} />;
      break;
    case "larva_quironomido":
      cuerpo = <LarvaQuironomido t={tl} />;
      break;
    case "mosquito":
      cuerpo = <Mosquito t={tl} />;
      break;
    case "trucha": {
      const llega = a.dura !== undefined ? (tl - a.dura + 0.6) / 0.6 : 0;
      cuerpo = <Trucha t={tl} boca={Math.max(0, Math.min(1, llega)) * (llega < 1.6 ? 1 : 0)} />;
      break;
    }
    default:
      cuerpo = null;
  }
  // modelo descargado (si existe) en lugar del de código
  const mt = temp?.modelos[a.tipo];
  if (mt) {
    const cfg = MODELOS_TEMP[a.tipo];
    const atacando = a.tipo === "trucha" && a.dura !== undefined && tl > a.dura - 1.2;
    cuerpo = <ModeloTempVista m={mt} cfg={cfg} clip={atacando ? cfg.atacar : cfg.nadar} t={tl} />;
  }
  return (
    <group position={[pos.x, pos.y, pos.z]} rotation={[0, rot, incl, "YZX"]} scale={a.escala ?? 1}>
      {cuerpo}
      {a.luz ? <pointLight position={[0.3, 0.8, 0.9]} intensity={a.luz} distance={6} decay={1.5} color="#e8f4ff" /> : null}
    </group>
  );
};
