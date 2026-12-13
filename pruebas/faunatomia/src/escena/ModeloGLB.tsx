import React, { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MODELO } from "../guion";
import { aplicarRig, type Rig } from "./rig";

export type Estado = { tipo: "cargando" } | { tipo: "nada" } | { tipo: "ok"; escena: THREE.Group };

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
          (gltf) => fin({ tipo: "ok", escena: normalizar(gltf.scene) }),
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
export const ModeloGLB: React.FC<{ escena: THREE.Group; rayosX: boolean; materialRayos: THREE.Material; rig: Rig; avance: number }> = ({
  escena,
  rayosX,
  materialRayos,
  rig,
  avance,
}) => {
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
            aplicarRig(std, rig);
          }
        }
      }
    });
    return m;
  }, [escena, rig]);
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
