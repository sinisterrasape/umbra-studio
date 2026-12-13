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

/** Suelo invisible: solo recibe la sombra (la mantis «flota» sobre el fondo del estudio, como en la referencia). */
const Suelo: React.FC = () => (
  <mesh position={[0, -0.4, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[14, 14]} />
    <shadowMaterial opacity={0.65} color="#00070b" />
  </mesh>
);

/** Agua delante de la mantis (plano «hoy caminas hacia el agua»): superficie oscura y brillante con ondas. */
function texturaBorde(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const gr = ctx.createRadialGradient(128, 128, 40, 128, 128, 128);
  gr.addColorStop(0, "#ffffff");
  gr.addColorStop(1, "#000000");
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

const Agua: React.FC = () => {
  const frame = useCurrentFrame();
  const bordeSuave = useMemo(texturaBorde, []);
  const ondas = [0, 1, 2, 3];
  return (
    <group position={[3.2, -0.41, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.4, 96]} />
        <meshPhysicalMaterial color="#04202b" roughness={0.12} metalness={0} clearcoat={1} envMapIntensity={0.25} transparent alphaMap={bordeSuave} depthWrite={false} />
      </mesh>
      {ondas.map((i) => {
        const fase = ((frame / 30) * 0.35 + i / ondas.length) % 1;
        const r = 0.2 + fase * 2.0;
        return (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-0.4, 0.004, 0]}>
            <ringGeometry args={[r, r + 0.018, 96]} />
            <meshBasicMaterial color="#7fe3ff" transparent opacity={0.35 * (1 - fase)} />
          </mesh>
        );
      })}
    </group>
  );
};

export const Escena3D: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const beat = tramoEn(frame).beat;
  const rayosX = !!beat.rayosX;
  const materialRayos = useMemo(() => crearMaterialRayosX(ESTILO.rayosX), []);
  const materialRayosSuave = useMemo(() => crearMaterialRayosX(ESTILO.rayosX, 0.3), []);
  const modelo = useModeloGLB();
  // el lienzo se monta cuando ya se sabe qué modelo usar: ThreeCanvas solo vuelve a pintar al cambiar de
  // fotograma, así que si el GLB llegara después, el primer fotograma de cada página saldría sin mantis
  if (modelo.tipo === "cargando") return null;

  return (
    <ThreeCanvas
      width={width}
      height={height}
      gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
      shadows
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
      {beat.agua ? <Agua /> : null}
      {modelo.tipo === "ok" ? (
        <ModeloGLB escena={modelo.escena} rayosX={rayosX} materialRayos={materialRayos} />
      ) : (
        <MantisProcedural rayosX={rayosX} materialRayos={materialRayos} materialRayosSuave={materialRayosSuave} />
      )}
      <Organos visible={rayosX} glb={modelo.tipo === "ok"} colores={{ intestino: ESTILO.intestino, gusano: ESTILO.gusano }} />
    </ThreeCanvas>
  );
};
