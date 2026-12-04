import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";

export type Voxel = {
  x: number;
  y: number; // centre height
  z: number;
  sx?: number;
  sy?: number;
  sz?: number;
  color: string;
};

// Draws many coloured boxes in one draw call
export const VoxelSet = ({
  voxels,
  castShadow = true,
  receiveShadow = true,
  transparent = false,
  opacity = 1,
  emissive,
}: {
  voxels: Voxel[];
  castShadow?: boolean;
  receiveShadow?: boolean;
  transparent?: boolean;
  opacity?: number;
  emissive?: string;
}) => {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    voxels.forEach((v, i) => {
      m.compose(
        new THREE.Vector3(v.x, v.y, v.z),
        q,
        new THREE.Vector3(v.sx ?? 1, v.sy ?? 1, v.sz ?? 1),
      );
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(v.color));
    });
    mesh.count = voxels.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [voxels]);

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, Math.max(1, voxels.length)]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        roughness={0.9}
        transparent={transparent}
        opacity={opacity}
        emissive={emissive ?? "#000000"}
        emissiveIntensity={emissive ? 1 : 0}
      />
    </instancedMesh>
  );
};
