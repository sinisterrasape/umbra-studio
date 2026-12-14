import React, { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MODELO } from "../guion";
import { aplicarRig, type Rig } from "./rig";

export type Estado =
  | { tipo: "cargando" }
  | { tipo: "nada" }
  | { tipo: "ok"; escena: THREE.Group; clips: THREE.AnimationClip[] };

/** Carga public/modelos/<archivo> si existe. Devuelve null mientras carga y "nada" si no hay archivo. */
export function useModeloGLB(): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const [handle] = useState(() => delayRender("Cargando el modelo 3D"));
  useEffect(() => {
    const url = staticFile(`modelos/${MODELO.archivo}`);
    let vivo = true;
    const fin = (e: Estado) => {
      if (vivo) setEstado(e);
    };
    fetch(url, { method: "HEAD" })
      .then((r) => {
        if (!r.ok) return fin({ tipo: "nada" });
        new GLTFLoader().load(
          url,
          (gltf) => fin({ tipo: "ok", escena: normalizar(gltf.scene), clips: gltf.animations }),
          undefined,
          (err) => {
            console.warn("No se pudo cargar el GLB; uso la mantis por código", err);
            fin({ tipo: "nada" });
          },
        );
      })
      .catch(() => fin({ tipo: "nada" }));
    return () => {
      vivo = false;
    };
  }, [handle]);
  // se libera el render cuando el estado ya está aplicado (si no, el primer fotograma sale sin el modelo)
  useEffect(() => {
    if (estado.tipo !== "cargando") continueRender(handle);
  }, [estado, handle]);
  return estado;
}

function normalizar(escena: THREE.Group): THREE.Group {
  const raiz = new THREE.Group();
  if (MODELO.normalizado) {
    // el GLB animado sale de Blender ya normalizado (cabeza a +X, suelo en -0.4, largo 2.3)
    raiz.add(escena);
    return raiz;
  }
  escena.rotation.set(...MODELO.rotacion);
  raiz.add(escena);
  raiz.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(raiz, true);
  const tam = caja.getSize(new THREE.Vector3());
  const esc = MODELO.largo / Math.max(tam.x, 0.0001);
  raiz.scale.setScalar(esc);
  raiz.updateMatrixWorld(true);
  const c2 = new THREE.Box3().setFromObject(raiz, true);
  const centro = c2.getCenter(new THREE.Vector3());
  raiz.position.set(-centro.x + MODELO.ajuste[0], -0.4 - c2.min.y + MODELO.ajuste[1], -centro.z + MODELO.ajuste[2]);
  return raiz;
}

/** Pinta el GLB con sus materiales o con el de rayos X (corte seco). */
import type { Pose } from "./estado";
export type { Pose };

export const ModeloGLB: React.FC<{
  escena: THREE.Group;
  clips: THREE.AnimationClip[];
  pose: Pose;
  rayosX: boolean;
  materialRayos: THREE.Material;
  rig: Rig;
  avance: number;
  /** se rellena con la matriz del hueso del abdomen (para que los órganos lo sigan) */
  matrizOrganos?: THREE.Matrix4;
}> = ({ escena, clips, pose, rayosX, materialRayos, rig, avance, matrizOrganos }) => {
  const animado = clips.length > 0;
  const mixer = useMemo(() => (animado ? new THREE.AnimationMixer(escena) : null), [escena, animado]);
  const cabeza = useMemo(() => escena.getObjectByName("cabeza") ?? null, [escena]);
  const piel = useMemo(() => {
    let sm: THREE.SkinnedMesh | null = null;
    escena.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh && !sm) sm = o as THREE.SkinnedMesh;
    });
    if (!sm) return null;
    const malla = sm as THREE.SkinnedMesh;
    const i = malla.skeleton.bones.findIndex((b) => b.name === "abdomen_2");
    return i >= 0 ? { malla, i } : null;
  }, [escena]);
  if (mixer) {
    const clip = clips.find((c) => c.name === pose.clip) ?? clips[0];
    mixer.stopAllAction();
    const accion = mixer.clipAction(clip);
    accion.reset();
    accion.play();
    accion.time = Math.min(Math.max(pose.t, 0), clip.duration);
    mixer.update(0);
    if (cabeza && pose.cabeza) {
      // giro extra de la cabeza (mirar a cámara / a un lado) sobre el eje vertical del mundo
      escena.updateMatrixWorld(true);
      const q = new THREE.Quaternion();
      cabeza.parent!.getWorldQuaternion(q);
      const eje = new THREE.Vector3(0, 1, 0).applyQuaternion(q.invert());
      cabeza.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(eje, pose.cabeza));
    }
    if (matrizOrganos && piel) {
      // órganos = hueso del abdomen (pose actual × inversa de la de enlace), relativo a la raíz del modelo
      escena.updateMatrixWorld(true);
      const hueso = piel.malla.skeleton.bones[piel.i];
      matrizOrganos
        .copy(escena.matrixWorld)
        .invert()
        .multiply(hueso.matrixWorld)
        .multiply(piel.malla.skeleton.boneInverses[piel.i])
        .multiply(piel.malla.bindMatrix);
    }
  }
  const originales = useMemo(() => {
    const m = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    escena.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        m.set(mesh, mesh.material);
        // brillo «húmedo» de las referencias
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          const std = mat as THREE.MeshStandardMaterial;
          if (std.isMeshStandardMaterial) {
            std.roughness = Math.min(std.roughness, 0.45);
            // sin reflejos metálicos: el entorno teñía de rosa/violeta la cabeza en el plano cenital
            std.metalness = 0;
            std.envMapIntensity = 0.4;
            // tinte verdoso suave: quita el rosa/violeta de la textura de la cabeza
            std.color.set("#cfe6bf");
            if (!animado) aplicarRig(std, rig);
          }
        }
      }
    });
    return m;
  }, [escena, rig, animado]);
  for (const [mesh, mat] of originales) {
    mesh.material = rayosX ? materialRayos : mat;
    mesh.renderOrder = rayosX ? 2 : 0;
    mesh.castShadow = !rayosX;
  }
  // al caminar, todo el cuerpo avanza hacia +X (las patas dan los pasos en el shader)
  return (
    <group position={[avance, 0, 0]}>
      <primitive object={escena} />
    </group>
  );
};
