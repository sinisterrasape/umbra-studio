import * as THREE from "three";

export type CamPose = { pos: [number, number, number]; target: [number, number, number]; fov: number };

// Vertical (9:16) renders open the lens so the same scenes still fit sideways
export let FOV_SCALE = 1;
export const setFovScale = (k: number) => {
  FOV_SCALE = k;
};
export const lensed = (p: CamPose): CamPose => (FOV_SCALE === 1 ? p : { ...p, fov: p.fov * FOV_SCALE });

export const lerpPose = (a: CamPose, b: CamPose, t: number): CamPose => {
  const l = (x: number, y: number) => x + (y - x) * t;
  return {
    pos: [l(a.pos[0], b.pos[0]), l(a.pos[1], b.pos[1]), l(a.pos[2], b.pos[2])],
    target: [l(a.target[0], b.target[0]), l(a.target[1], b.target[1]), l(a.target[2], b.target[2])],
    fov: l(a.fov, b.fov),
  };
};

// Orbit the camera around its target (radians about the vertical axis) and push it in (0..1)
export const orbitPose = (p: CamPose, angle: number, push: number): CamPose => {
  const dx = p.pos[0] - p.target[0];
  const dz = p.pos[2] - p.target[2];
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const k = 1 - push;
  return {
    ...p,
    pos: [p.target[0] + (dx * c - dz * s) * k, p.target[1] + (p.pos[1] - p.target[1]) * k, p.target[2] + (dx * s + dz * c) * k],
  };
};

// Where the four screen corners hit the sea (y = 0): the patch of world the camera shows
export const groundFootprint = (pose: CamPose, width: number, height: number): [number, number][] => {
  const cam = new THREE.PerspectiveCamera(pose.fov, width / height, 0.1, 1000);
  cam.position.set(...pose.pos);
  cam.lookAt(...pose.target);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([x, y]) => {
    const dir = new THREE.Vector3(x, y, 0.5).unproject(cam).sub(cam.position).normalize();
    const t = dir.y < -0.05 ? Math.min(140, -cam.position.y / dir.y) : 140;
    const hit = cam.position.clone().addScaledVector(dir, t);
    return [hit.x, hit.z];
  });
};

// Project a world point to screen pixels with the same camera the 3D scene uses,
// so HTML labels stick to the islands.
export const projectToScreen = (
  pose: CamPose,
  point: [number, number, number],
  width: number,
  height: number,
) => {
  const cam = new THREE.PerspectiveCamera(pose.fov, width / height, 0.1, 1000);
  cam.position.set(...pose.pos);
  cam.lookAt(...pose.target);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const v = new THREE.Vector3(...point).project(cam);
  return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
};
