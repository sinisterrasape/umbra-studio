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
import { ActorEscena } from "./Animales";
import { Escenario } from "./Escenarios";
import { estadoMantis } from "./estado";
import type { ModelosTemp } from "./ModelosTemp";
import { ModeloGLB, type Estado } from "./ModeloGLB";
import { crearMaterialRayosX } from "./rayosx";
import { crearRig, curvaGolpe } from "./rig";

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

/** Sombra de contacto: mancha oscura suave justo bajo el cuerpo, para que las patas «pisen». */
const texturaContacto = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(0,0,0,0.75)");
  r.addColorStop(0.5, "rgba(0,0,0,0.35)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

const SombraContacto: React.FC = () =>
  texturaContacto ? (
    <mesh position={[-0.1, -0.398, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[1.9, 0.75]} />
      <meshBasicMaterial map={texturaContacto} transparent depthWrite={false} />
    </mesh>
  ) : null;

export const Escena3D: React.FC<{ modelo: Estado; temp?: ModelosTemp }> = ({ modelo, temp }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const tramo = tramoEn(frame);
  const beat = tramo.beat;
  const rayosX = !!beat.rayosX;
  const escenario = beat.escenario ?? "estudio";
  const rig = useMemo(crearRig, []);
  const glb = modelo.tipo === "ok";
  const animado = modelo.tipo === "ok" && modelo.clips.length > 0;
  const materialRayos = useMemo(
    () => crearMaterialRayosX(ESTILO.rayosX, 1, glb && !animado ? rig : undefined, animado),
    [glb, animado, rig],
  );
  const materialRayosSuave = useMemo(() => crearMaterialRayosX(ESTILO.rayosX, 0.3), []);
  const matrizOrganos = useMemo(() => new THREE.Matrix4(), []);

  const m = estadoMantis(frame);
  const anim = beat.anim ?? {};
  // rig por shader (solo para el GLB sin esqueleto o la mantis por código)
  rig.uT.value = frame / fps;
  rig.uGolpe.value = anim.ataque !== undefined ? curvaGolpe(m.tAnim - anim.ataque) : 0;
  rig.uPaso.value = anim.caminar ? 1 : 0;
  rig.uCabeza.value = m.pose.cabeza;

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
      <Escenario tipo={escenario} luz={beat.luz} t={frame / fps} />
      {escenario === "estudio" && m.visible ? <SombraContacto /> : null}
      {m.visible ? (
        <group position={m.pos} rotation={[0, m.rot, m.inclina, "YXZ"]}>
          {modelo.tipo === "ok" ? (
            <ModeloGLB
              escena={modelo.escena}
              clips={modelo.clips}
              pose={m.pose}
              rayosX={rayosX}
              materialRayos={materialRayos}
              rig={rig}
              avance={0}
              matrizOrganos={matrizOrganos}
            />
          ) : (
            <MantisProcedural rayosX={rayosX} materialRayos={materialRayos} materialRayosSuave={materialRayosSuave} />
          )}
          <Organos
            visible={rayosX}
            glb={glb}
            rig={rig}
            estado={beat.gusano}
            avance={m.avance}
            matriz={animado ? matrizOrganos : null}
            colores={{ intestino: ESTILO.intestino, gusano: ESTILO.gusano }}
          />
        </group>
      ) : null}
      {beat.actores?.map((a, i) => {
        // el gusano que sale por la punta del abdomen va pegado a la mantis
        const pegado = a.tipo === "gusano" && a.dura !== undefined;
        return pegado ? (
          <group key={i} position={m.pos} rotation={[0, m.rot, m.inclina, "YXZ"]}>
            <ActorEscena a={{ ...a, pos: [-1.15, 0.05, 0.05] }} t={m.tAnim} dur={m.dur} temp={temp} />
          </group>
        ) : (
          <ActorEscena key={i} a={a} t={m.tAnim} dur={m.dur} temp={temp} />
        );
      })}
    </ThreeCanvas>
  );
};
