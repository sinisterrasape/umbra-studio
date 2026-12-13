import React, { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ESTILO } from "../guion";
import { tramoEn } from "../tiempos";
import { camaraEn } from "./camara";
import { MantisProcedural, Organos } from "./Mantis";
import { ModeloGLB, useModeloGLB } from "./ModeloGLB";
import { crearMaterialRayosX } from "./rayosx";

const CamaraRig: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    const c = camaraEn(frame);
    camera.position.copy(c.pos);
    camera.fov = c.fov;
    camera.near = 0.05;
    camera.far = 100;
    camera.lookAt(c.mira);
    camera.updateProjectionMatrix();
  }, [frame, camera]);
  return null;
};

/** Reflejos de estudio para el brillo húmedo (sin HDRI externos). */
const Entorno: React.FC = () => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.2;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

/** Hoja grande (terreno aislado del estudio): un plano deformado en forma de hoja, algo combado. */
function hojaGeo(): THREE.BufferGeometry {
  const L = 4.6;
  const g = new THREE.PlaneGeometry(L, 1.9, 80, 30);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const s = (x + L / 2) / L;
    const ancho = Math.pow(Math.sin(Math.PI * s), 0.75) * (1 - 0.25 * s);
    const z = p.getZ(i) * ancho;
    const y = -0.4 + 0.22 * Math.pow(z / 0.95, 2) - 0.12 * Math.pow((x / (L / 2)), 2) - 0.012;
    p.setXYZ(i, x - 0.3, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function sombraTextura(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(0,0,0,0.55)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

const Escenario: React.FC<{ rayosX: boolean }> = ({ rayosX }) => {
  const hoja = useMemo(hojaGeo, []);
  const nervio = useMemo(() => {
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.6, -0.43, 0), new THREE.Vector3(-0.3, -0.405, 0), new THREE.Vector3(1.95, -0.48, 0)]);
    return new THREE.TubeGeometry(curva, 60, 0.025, 8);
  }, []);
  const sombra = useMemo(sombraTextura, []);
  return (
    <group>
      <mesh geometry={hoja}>
        <meshPhysicalMaterial color={rayosX ? "#16302a" : "#24502a"} roughness={0.6} clearcoat={0.25} clearcoatRoughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={nervio}>
        <meshStandardMaterial color={rayosX ? "#2b4a3a" : "#4c7a35"} roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.395, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3, 1.6]} />
        <meshBasicMaterial map={sombra} transparent depthWrite={false} />
      </mesh>
    </group>
  );
};

export const Escena3D: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const rayosX = !!tramoEn(frame).beat.rayosX;
  const materialRayos = useMemo(() => crearMaterialRayosX(ESTILO.rayosX), []);
  const modelo = useModeloGLB();

  return (
    <ThreeCanvas
      width={width}
      height={height}
      gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
      camera={{ fov: 38, position: [0, 0.5, 4] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.setClearColor(0x000000, 0);
      }}
    >
      <CamaraRig />
      <Entorno />
      {/* luz cenital suave + contra fría (rim) + relleno bajo */}
      <ambientLight intensity={0.25} />
      <hemisphereLight args={["#bfefff", "#08202a", 0.55]} />
      <directionalLight position={[2, 6, 3]} intensity={1.8} color="#ffffff" />
      <spotLight position={[-3.5, 2.5, -4]} intensity={60} angle={0.6} penumbra={0.8} color="#6fdcff" />
      <spotLight position={[3.5, 1.2, -3.5]} intensity={30} angle={0.6} penumbra={0.8} color="#9fe8ff" />
      <pointLight position={[0, -1.5, 2.5]} intensity={2} color="#2a6f86" />
      <Escenario rayosX={rayosX} />
      {modelo.tipo === "ok" ? (
        <ModeloGLB escena={modelo.escena} rayosX={rayosX} materialRayos={materialRayos} />
      ) : modelo.tipo === "nada" ? (
        <MantisProcedural rayosX={rayosX} materialRayos={materialRayos} />
      ) : null}
      <Organos visible={rayosX} colores={{ intestino: ESTILO.intestino, gusano: ESTILO.gusano }} />
    </ThreeCanvas>
  );
};
