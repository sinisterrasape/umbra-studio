import React, { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * Escenarios 3D del estilo (todo por código, sin texturas externas, determinista: depende solo de `t`).
 *   orilla          piedra mojada en la orilla de un río, agua con destellos, cielo y otra orilla en la niebla
 *   fondo_rio       arena ocre con cáusticas, cantos rodados, rayos de luz, partículas y niebla turquesa
 *   bajo_superficie bajo el agua mirando arriba: la superficie (ventana de Snell) y el fondo en la niebla
 * Medidas: la mantis mide ~2,3. En la orilla la piedra acaba en y = -0.4 y el agua está en y = -1.6.
 */

export type Luz = "atardecer" | "mediodia";

const LUCES = {
  atardecer: { arriba: "#1f3354", horizonte: "#f0a466", sol: new THREE.Vector3(-0.55, 0.22, -0.8).normalize(), colorSol: "#ffc38a", intSol: 3.0, cieloHemi: "#ffd9b0", sueloHemi: "#14202a", hemi: 0.65, agua: "#0a2630" },
  mediodia: { arriba: "#2f6fb8", horizonte: "#cfe5f2", sol: new THREE.Vector3(0.25, 0.92, -0.3).normalize(), colorSol: "#ffffff", intSol: 3.4, cieloHemi: "#e2f2ff", sueloHemi: "#26392a", hemi: 0.8, agua: "#0b3440" },
} as const;

// ───────────────────────────────────────── ruido determinista (valor 3D)
function hash(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
export function ruido(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}
const fbm = (x: number, y: number, z: number) => ruido(x, y, z) * 0.6 + ruido(x * 2.1, y * 2.1, z * 2.1) * 0.28 + ruido(x * 4.3, y * 4.3, z * 4.3) * 0.12;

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

/** Canto rodado o piedra: icosaedro deformado con ruido; `plano` aplasta la cima (para que la mantis se apoye). */
function geoPiedra(semilla: number, escala: THREE.Vector3, plano = false, colorBase = "#5b5248", colorHumedo = "#2b2723"): THREE.BufferGeometry {
  // indexada: así las normales se suavizan (sin indexar, la piedra se ve facetada)
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 5).deleteAttribute("normal").deleteAttribute("uv"));
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Color(colorBase), b = new THREE.Color(colorHumedo), c = new THREE.Color();
  const v = new THREE.Vector3();
  // fracturas: planos de corte que dejan caras planas y aristas, como una piedra partida
  const rr = mulberry(Math.floor(semilla * 1000) + 7);
  const cortes = Array.from({ length: 7 }, () => {
    const n = new THREE.Vector3(rr() - 0.5, (rr() - 0.5) * 1.2, rr() - 0.5).normalize();
    return { n, d: 0.78 + rr() * 0.16 };
  });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const dir = v.clone().normalize();
    const r = 1 + 0.16 * (fbm(v.x * 1.4 + semilla, v.y * 1.4, v.z * 1.4) - 0.5) * 2 + 0.05 * (fbm(v.x * 4.5, v.y * 4.5 + semilla, v.z * 4.5) - 0.5) + 0.025 * (ruido(v.x * 14, v.y * 14 + semilla, v.z * 14) - 0.5);
    v.multiplyScalar(r);
    // recorta contra cada plano (si el punto queda fuera, se lleva al plano por su dirección radial)
    for (const c of cortes) {
      const k = dir.dot(c.n);
      if (k > 0.05) {
        const lim = c.d / k;
        if (v.length() > lim) v.setLength(lim + 0.012 * (ruido(v.x * 11, v.y * 11, v.z * 11 + semilla) - 0.5));
      }
    }
    v.multiply(escala);
    if (plano && v.y > escala.y * 0.78) v.y = escala.y * 0.78 + (v.y - escala.y * 0.78) * 0.18;
    p.setXYZ(i, v.x, v.y, v.z);
    // más oscura y húmeda abajo; vetas
    const altura = THREE.MathUtils.clamp((v.y / escala.y + 1) / 2, 0, 1);
    const veta = ruido(v.x * 3.5 + semilla, v.y * 7, v.z * 3.5);
    const grano = ruido(v.x * 22, v.y * 22 + semilla, v.z * 22);
    c.copy(b).lerp(a, THREE.MathUtils.smoothstep(altura, 0.15, 0.75) * (0.6 + 0.5 * veta) * (0.85 + 0.3 * grano));
    // manchas de liquen/musgo
    const grieta = 1 - THREE.MathUtils.smoothstep(Math.abs(ruido(v.x * 5 + semilla, v.y * 5, v.z * 5) - 0.5), 0.0, 0.035);
    c.multiplyScalar(1 - 0.45 * grieta);
    const liquen = THREE.MathUtils.smoothstep(ruido(v.x * 2.2 + 9, v.y * 2.2, v.z * 2.2 + semilla), 0.68, 0.8);
    c.lerp(new THREE.Color("#4d5a35"), liquen * 0.55 * altura);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Material de roca con relieve procedural en el shader: rugosidad fina (bump por derivadas de un ruido 3D en
 * coordenadas del objeto), granulado de color y poros. Así la piedra no se ve como una masa lisa de cerca.
 */
function materialRoca(rugosidad: number, relieve = 1): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rugosidad, metalness: 0, envMapIntensity: 0.25 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRelieve = { value: relieve };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPObj = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vPObj; uniform float uRelieve;
        float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
        float relieveRoca(vec3 p){ return n3(p*4.0)*0.55 + n3(p*11.0)*0.3 + n3(p*26.0)*0.15 - smoothstep(0.8, 0.92, n3(p*18.0))*0.35; }
        vec3 perturbaRoca(vec3 pos, vec3 n, vec2 dH, float fd){
          vec3 sx = dFdx(pos), sy = dFdy(pos); vec3 r1 = cross(sy, n), r2 = cross(n, sx);
          float det = dot(sx, r1) * fd; vec3 g = sign(det) * (dH.x * r1 + dH.y * r2);
          return normalize(abs(det) * n - g); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float hR = relieveRoca(vPObj);
        diffuseColor.rgb *= 0.86 + 0.28 * hR;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec2 dHR = vec2(dFdx(hR), dFdy(hR)) * 0.22 * uRelieve;
        normal = perturbaRoca(-vViewPosition, normal, dHR, faceDirection);`,
      );
  };
  return m;
}

/** Cielo: esfera con degradado (cénit → horizonte) y halo del sol. */
const Cielo: React.FC<{ luz: Luz }> = ({ luz }) => {
  const L = LUCES[luz];
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uArriba: { value: new THREE.Color(L.arriba) }, uHorizonte: { value: new THREE.Color(L.horizonte) }, uSol: { value: L.sol }, uColorSol: { value: new THREE.Color(L.colorSol) } },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uArriba; uniform vec3 uHorizonte; uniform vec3 uSol; uniform vec3 uColorSol; varying vec3 vDir;
          void main(){ float h = clamp(vDir.y, -0.2, 1.0); vec3 c = mix(uHorizonte, uArriba, pow(max(h,0.0), 0.55));
            float s = max(dot(normalize(vDir), uSol), 0.0); c += uColorSol * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35);
            gl_FragColor = vec4(c, 1.0); }`,
      }),
    [L],
  );
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[70, 32, 16]} />
    </mesh>
  );
};

/** Niebla y color de fondo de la escena (se fijan en cada render: el lienzo es transparente en el estudio). */
const Atmosfera: React.FC<{ color: string; densidad: number }> = ({ color, densidad }) => {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    scene.fog = new THREE.FogExp2(color, densidad);
    scene.background = new THREE.Color(color);
    return () => {
      scene.fog = null;
      scene.background = null;
    };
  }, [scene, color, densidad]);
  return null;
};

// ───────────────────────────────────────── agua de la orilla
const FOG_GLSL = `
  #include <fog_pars_fragment>
`;

function materialAgua(luz: Luz) {
  const L = LUCES[luz];
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: false,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uT: { value: 0 }, uSol: { value: L.sol }, uColorSol: { value: new THREE.Color(L.colorSol) }, uCielo: { value: new THREE.Color(L.horizonte) }, uProfundo: { value: new THREE.Color(L.agua) } },
    ]),
    vertexShader: `varying vec3 vMundo;
#include <fog_pars_vertex>
      void main(){ vec4 m = modelMatrix * vec4(position,1.0); vMundo = m.xyz; vec4 mvPosition = viewMatrix * m; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
      }`,
    fragmentShader: `uniform float uT; uniform vec3 uSol; uniform vec3 uColorSol; uniform vec3 uCielo; uniform vec3 uProfundo; varying vec3 vMundo;
${FOG_GLSL}
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
      void main(){
        vec2 p = vMundo.xz;
        // normal de ondas: varias direcciones y escalas que se desplazan con el tiempo
        float e = 0.02; vec2 q = p * 1.6;
        float a = n(q + vec2(uT*0.35, uT*0.12)) + 0.5*n(q*2.3 - vec2(uT*0.5, -uT*0.2)) + 0.25*n(q*5.1 + vec2(uT*0.9, uT*0.6));
        float ax = n(q + vec2(e,0) + vec2(uT*0.35, uT*0.12)) + 0.5*n((q+vec2(e,0))*2.3 - vec2(uT*0.5, -uT*0.2)) + 0.25*n((q+vec2(e,0))*5.1 + vec2(uT*0.9, uT*0.6));
        float az = n(q + vec2(0,e) + vec2(uT*0.35, uT*0.12)) + 0.5*n((q+vec2(0,e))*2.3 - vec2(uT*0.5, -uT*0.2)) + 0.25*n((q+vec2(0,e))*5.1 + vec2(uT*0.9, uT*0.6));
        vec3 N = normalize(vec3(-(ax-a)/e*0.035, 1.0, -(az-a)/e*0.035));
        vec3 V = normalize(cameraPosition - vMundo);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 c = mix(uProfundo, uCielo * 0.85, 0.08 + 0.75 * fres);
        vec3 R = reflect(-V, N);
        float spec = pow(max(dot(R, uSol), 0.0), 220.0);
        // destellos: puntos brillantes que parpadean (luz polarizada del reflejo)
        float chispa = step(0.9, n(p * 22.0 + vec2(uT * 2.0, -uT * 1.3))) * pow(max(dot(R, uSol), 0.0), 18.0);
        c += uColorSol * (spec * 3.0 + chispa * 2.2);
        gl_FragColor = vec4(c, 1.0);
#include <fog_fragment>
      }`,
  });
}

/** Árbol lejano: tronco + copa por capas con ramas desiguales (conífera) o nube de bultos (frondoso). */
function geoArbol(semilla: number, conifera: boolean): THREE.BufferGeometry {
  const r = mulberry(semilla);
  const partes: THREE.BufferGeometry[] = [];
  const tronco = new THREE.CylinderGeometry(0.04, 0.07, 0.35, 6).translate(0, 0.175, 0);
  partes.push(tronco);
  if (conifera) {
    const capas = 5;
    for (let i = 0; i < capas; i++) {
      const u = i / capas;
      const g = new THREE.ConeGeometry(0.5 * (1 - u * 0.75) * (0.85 + r() * 0.3), 0.42, 11, 2, true).translate(0, 0.42 + u * 0.62, 0);
      partes.push(g);
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const g = new THREE.IcosahedronGeometry(0.22 + r() * 0.12, 1).translate((r() - 0.5) * 0.45, 0.55 + r() * 0.45, (r() - 0.5) * 0.45);
      partes.push(g);
    }
  }
  const sinIndice = partes.map((g) => (g.index ? g.toNonIndexed() : g));
  sinIndice.forEach((g) => {
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
  });
  const geo = mergeGeometries(sinIndice)!;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  const verde = new THREE.Color(conifera ? "#1d3324" : "#2a3c22"), claro = new THREE.Color(conifera ? "#3c5a35" : "#55663a"), madera = new THREE.Color("#2d2219");
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const esTronco = v.y < 0.3 && Math.hypot(v.x, v.z) < 0.08;
    if (!esTronco) {
      // copa irregular: ruido radial + puntas de ramas
      const n = ruido(v.x * 9 + semilla, v.y * 9, v.z * 9);
      const k = 1 + 0.35 * (n - 0.5);
      v.x *= k;
      v.z *= k;
      v.y += 0.04 * (ruido(v.x * 13, v.y * 13 + semilla, v.z * 13) - 0.5);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    c.copy(esTronco ? madera : verde).lerp(claro, esTronco ? 0 : THREE.MathUtils.clamp(ruido(v.x * 6, v.y * 6, v.z * 6 + semilla) * (0.4 + v.x * 0.5), 0, 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

const Orilla: React.FC<{ luz: Luz; t: number }> = ({ luz, t }) => {
  const L = LUCES[luz];
  const roca = useMemo(() => {
    const g = geoPiedra(3.1, new THREE.Vector3(1.9, 1.05, 1.5), true);
    g.computeBoundingBox();
    return { g, y: -0.402 - g.boundingBox!.max.y };
  }, []);
  const piedras = useMemo(() => {
    const r = mulberry(11);
    return Array.from({ length: 9 }, (_, i) => {
      const ang = r() * Math.PI * 2, d = 2.4 + r() * 4;
      const s = 0.25 + r() * 0.5;
      return { g: geoPiedra(i * 1.7 + 5, new THREE.Vector3(s * 1.3, s * 0.6, s), false), pos: [Math.cos(ang) * d, -1.62, Math.sin(ang) * d] as [number, number, number] };
    });
  }, []);
  const otraOrilla = useMemo(() => {
    const r = mulberry(5);
    const lista = Array.from({ length: 14 }, () => ({ pos: [-30 + r() * 60, -1.6, -26 - r() * 10] as [number, number, number], esc: [4 + r() * 6, 1.2 + r() * 2, 3] as [number, number, number], arbol: false }));
    for (let i = 0; i < 90; i++) {
      const alto = 1.9 + r() * 2.4;
      lista.push({ pos: [-34 + r() * 68, -1.6 + r() * 1.2, -22 - r() * 12], esc: [alto * (0.7 + r() * 0.3), alto, alto * (0.7 + r() * 0.3)], arbol: true });
    }
    return lista;
  }, []);
  const arboles = useMemo(() => [geoArbol(1, true), geoArbol(2, true), geoArbol(3, false), geoArbol(4, true), geoArbol(5, false)], []);
  const matArbol = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, color: luz === "atardecer" ? "#9aa08a" : "#ffffff" }), [luz]);
  const agua = useMemo(() => materialAgua(luz), [luz]);
  agua.uniforms.uT.value = t;
  const matRoca = useMemo(() => materialRoca(0.92, 1), []);
  const matOrilla = useMemo(() => new THREE.MeshStandardMaterial({ color: luz === "atardecer" ? "#1c2a22" : "#3b5a3a", roughness: 1 }), [luz]);
  return (
    <>
      <Atmosfera color={L.horizonte} densidad={0.028} />
      <Cielo luz={luz} />
      <hemisphereLight args={[L.cieloHemi, L.sueloHemi, L.hemi]} />
      <directionalLight
        position={L.sol.clone().multiplyScalar(12).toArray() as [number, number, number]}
        intensity={L.intSol}
        color={L.colorSol}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0005}
      />
      <mesh geometry={roca.g} material={matRoca} position={[0, roca.y, 0]} castShadow receiveShadow />
      {piedras.map((p, i) => (
        <mesh key={i} geometry={p.g} material={matRoca} position={p.pos} receiveShadow />
      ))}
      {otraOrilla.map((o, i) =>
        o.arbol ? (
          <mesh key={i} position={o.pos} scale={o.esc} rotation={[0, i * 1.7, 0]} geometry={arboles[i % arboles.length]} material={matArbol} />
        ) : (
          <mesh key={i} position={o.pos} scale={o.esc} material={matOrilla}>
            <sphereGeometry args={[1, 24, 14]} />
          </mesh>
        ),
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, 0]} material={agua}>
        <planeGeometry args={[160, 160, 1, 1]} />
      </mesh>
    </>
  );
};

// ───────────────────────────────────────── fondo del río
const TURQUESA = "#1b5f68";

function materialArena(profundidadFog = true) {
  return new THREE.ShaderMaterial({
    fog: profundidadFog,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 } }]),
    vertexShader: `varying vec3 vMundo;
#include <fog_pars_vertex>
      void main(){ vec4 m = modelMatrix * vec4(position,1.0); vMundo = m.xyz; vec4 mvPosition = viewMatrix * m; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
      }`,
    fragmentShader: `uniform float uT; varying vec3 vMundo;
#include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
      float caus(vec2 p, float t){ vec2 q = p; float c = 0.0;
        for (int i = 0; i < 3; i++) { q += vec2(sin(q.y*1.7 + t*0.9 + float(i)), cos(q.x*1.9 - t*0.7 + float(i)*1.3)) * 0.35; c += 1.0 / (1.0 + 18.0 * abs(sin(q.x*2.1) * sin(q.y*2.3))); }
        return c / 3.0; }
      void main(){
        vec2 p = vMundo.xz;
        float g = n(p*3.0)*0.5 + n(p*11.0)*0.3 + n(p*37.0)*0.2;
        float ondas = 0.5 + 0.5*sin(p.x*5.0 + n(p*1.3)*4.0);
        vec3 base = mix(vec3(0.42,0.34,0.21), vec3(0.62,0.52,0.34), g*0.8 + ondas*0.2);
        float c = caus(p*1.4, uT);
        vec3 col = base * (0.55 + 1.25 * pow(c, 2.2)) * vec3(0.85, 1.0, 0.95);
        gl_FragColor = vec4(col, 1.0);
#include <fog_fragment>
      }`,
  });
}

const RayosLuz: React.FC<{ t: number; y: number }> = ({ t, y }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: { uA: { value: 0.08 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uA; varying vec2 vUv; void main(){ float a = smoothstep(0.0,0.5,vUv.x)*smoothstep(1.0,0.5,vUv.x) * pow(vUv.y, 1.6); gl_FragColor = vec4(vec3(0.75,1.0,0.95)*a*uA, 1.0); }`,
      }),
    [],
  );
  const rayos = useMemo(() => {
    const r = mulberry(21);
    return Array.from({ length: 9 }, () => ({ x: -6 + r() * 12, z: -6 + r() * 6, w: 0.4 + r() * 1.2, f: r() * 6 }));
  }, []);
  return (
    <>
      {rayos.map((r, i) => (
        <mesh key={i} material={mat} position={[r.x + 0.3 * Math.sin(t * 0.3 + r.f), y, r.z]} rotation={[0, 0.3 + 0.1 * Math.sin(t * 0.2 + r.f), 0.28]}>
          <planeGeometry args={[r.w, 14]} />
        </mesh>
      ))}
    </>
  );
};

const Particulas: React.FC<{ t: number; centro: [number, number, number] }> = ({ t, centro }) => {
  const { geo, base } = useMemo(() => {
    const r = mulberry(33);
    const n = 500;
    const base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) base.set([(r() - 0.5) * 12, (r() - 0.5) * 6, (r() - 0.5) * 10], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
    return { geo, base };
  }, []);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, base[i * 3] + Math.sin(t * 0.3 + i) * 0.08 + t * 0.05, base[i * 3 + 1] + Math.sin(t * 0.21 + i * 1.7) * 0.06, base[i * 3 + 2]);
  }
  p.needsUpdate = true;
  return (
    <points geometry={geo} position={centro}>
      <pointsMaterial color="#cfeee8" size={0.025} transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
};

const FondoRio: React.FC<{ t: number; ySuelo?: number; densidad?: number }> = ({ t, ySuelo = -0.4, densidad = 0.16 }) => {
  const arena = useMemo(() => materialArena(), []);
  arena.uniforms.uT.value = t;
  const cantos = useMemo(() => {
    const r = mulberry(7);
    const lista: { g: THREE.BufferGeometry; pos: [number, number, number] }[] = [];
    while (lista.length < 26) {
      const x = -7 + r() * 14, z = -7 + r() * 9;
      // libre el centro y el lado de la cámara (+Z): las piedras no tapan al protagonista
      if (Math.hypot(x, z) < 2.2 || (z > -0.6 && Math.abs(x) < 5)) continue;
      const s = 0.18 + r() * 0.6;
      lista.push({ g: geoPiedra(lista.length * 2.3, new THREE.Vector3(s * 1.4, s * 0.7, s), false, "#7d7466", "#463f36"), pos: [x, ySuelo + s * 0.25, z] });
    }
    return lista;
  }, [ySuelo]);
  const matCanto = useMemo(() => materialRoca(0.88, 0.6), []);
  return (
    <>
      <Atmosfera color={TURQUESA} densidad={densidad} />
      <hemisphereLight args={["#bff4ee", "#2a2416", 1.1]} />
      <directionalLight position={[1, 8, 2]} intensity={1.6} color="#d8fff6" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ySuelo, 0]} material={arena} receiveShadow>
        <planeGeometry args={[60, 60]} />
      </mesh>
      {cantos.map((c, i) => (
        <mesh key={i} geometry={c.g} material={matCanto} position={c.pos} castShadow receiveShadow />
      ))}
      <RayosLuz t={t} y={ySuelo + 5} />
      <Particulas t={t} centro={[0, ySuelo + 2, 0]} />
    </>
  );
};

// ───────────────────────────────────────── bajo la superficie
function materialSuperficie() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    transparent: true,
    depthWrite: false,
    uniforms: { uT: { value: 0 } },
    vertexShader: `varying vec3 vMundo; void main(){ vec4 m = modelMatrix * vec4(position,1.0); vMundo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`,
    fragmentShader: `uniform float uT; varying vec3 vMundo;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
      void main(){
        vec3 V = normalize(vMundo - cameraPosition);
        float coseno = abs(V.y);
        float ventana = smoothstep(0.62, 0.72, coseno); // ventana de Snell (~48,6°): dentro se ve el cielo
        vec2 p = vMundo.xz * 1.3;
        float o = n(p + vec2(uT*0.4, uT*0.25)) * 0.6 + n(p*2.7 - vec2(uT*0.6, -uT*0.3)) * 0.4;
        vec3 cielo = mix(vec3(0.55, 0.85, 0.85), vec3(1.0, 0.98, 0.9), pow(o, 3.0));
        vec3 reflejo = vec3(0.07, 0.25, 0.27) + vec3(0.12, 0.3, 0.28) * pow(o, 2.0);
        vec3 c = mix(reflejo, cielo, ventana);
        float d = length(vMundo - cameraPosition);
        float a = mix(0.95, 0.0, smoothstep(6.0, 22.0, d));
        // dentro de la ventana se ve lo que hay encima (la mantis flotando, a contraluz)
        float alfa = mix(0.72, 0.35, ventana);
        gl_FragColor = vec4(mix(vec3(0.106, 0.373, 0.408), c, a), alfa);
      }`,
  });
}

const BajoSuperficie: React.FC<{ t: number }> = ({ t }) => {
  const sup = useMemo(materialSuperficie, []);
  sup.uniforms.uT.value = t;
  return (
    <>
      <FondoRio t={t} ySuelo={-6} densidad={0.085} />
      <pointLight position={[0, 2.5, 1.5]} intensity={6} color="#fff6dd" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={sup} renderOrder={1}>
        <planeGeometry args={[80, 80]} />
      </mesh>
    </>
  );
};

// ───────────────────────────────────────── estudio
const Suelo: React.FC = () => (
  <mesh position={[0, -0.4, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[14, 14]} />
    <shadowMaterial opacity={0.65} color="#00070b" />
  </mesh>
);

const Estudio: React.FC = () => (
  <>
    <ambientLight intensity={0.25} />
    <hemisphereLight args={["#bfefff", "#08202a", 0.55]} />
    <directionalLight
      position={[1.2, 6, 1.6]}
      intensity={2.2}
      color="#ffffff"
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-camera-left={-3}
      shadow-camera-right={3}
      shadow-camera-top={3}
      shadow-camera-bottom={-3}
      shadow-bias={-0.0004}
      shadow-radius={4}
    />
    <spotLight position={[-3.5, 2.5, -4]} intensity={60} angle={0.6} penumbra={0.8} color="#6fdcff" />
    <spotLight position={[3.5, 1.2, -3.5]} intensity={30} angle={0.6} penumbra={0.8} color="#9fe8ff" />
    <pointLight position={[0, -1.5, 2.5]} intensity={2} color="#2a6f86" />
    <Suelo />
  </>
);

export const Escenario: React.FC<{ tipo: "estudio" | "orilla" | "fondo_rio" | "bajo_superficie"; luz?: Luz; t: number }> = ({ tipo, luz = "atardecer", t }) => {
  if (tipo === "orilla") return <Orilla luz={luz} t={t} />;
  if (tipo === "fondo_rio") return <FondoRio t={t} />;
  if (tipo === "bajo_superficie") return <BajoSuperficie t={t} />;
  return <Estudio />;
};
