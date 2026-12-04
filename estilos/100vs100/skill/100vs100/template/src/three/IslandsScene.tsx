import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { mulberry32 } from "../random";
import type { CamPose } from "./camera";
import type { IslandKey, Pose } from "../story/types";
import { Boarding } from "./Boarding";
import { Birds, Fish, MapPeople, SEA_SPOTS } from "./Fauna";
import { MapClouds } from "./Sky";
import { GOAL_SPOT, ISLAND_A, ISLAND_B, ISLANDS, maxGround, SHIP_HILL } from "./islandsLayout";
import { goalVoxels } from "./goal";
import { GOAL } from "../story/config";
import { Fireworks } from "./Fauna";
import { VoxelSet, type Voxel } from "./voxels";
import { shipVoxels } from "./ship";
import { palaceVoxels } from "./palace";
import { townVoxels } from "./town";
import type { TownState } from "../sim";

export { ISLAND_A, ISLAND_B };

export type MapShip = { island: "A" | "B"; x: number; z: number; progress: number; visible: boolean; onHill?: boolean; rock?: number };
const SHIP_SCALE = 0.85;
const HILL_Y = maxGround("B", SHIP_HILL[0], SHIP_HILL[1], 1, 4);

const CameraRig = ({ pose }: { pose: CamPose }) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = pose.fov;
    cam.near = 0.1;
    cam.far = 1000;
    cam.position.set(...pose.pos);
    cam.lookAt(...pose.target);
    cam.updateProjectionMatrix();
  }, [camera, pose]);
  return null;
};

const RAIN_DROPS = 900;

const Rain = ({ center, intensity, color = "#cfe6ff" }: { center: [number, number, number]; intensity: number; color?: string }) => {
  const frame = useCurrentFrame();
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = mulberry32(99);
    return Array.from({ length: RAIN_DROPS }, () => [r(), r(), r()] as const);
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, 0.12));
    const shown = Math.floor(RAIN_DROPS * intensity);
    seeds.forEach(([a, b, c], i) => {
      const y = 28 - ((frame * 1.6 + c * 28) % 28);
      m.compose(
        new THREE.Vector3(center[0] + (a - 0.5) * 90, y, center[2] + (b - 0.5) * 60),
        q,
        new THREE.Vector3(i < shown ? 0.06 : 0, i < shown ? 1.6 : 0, 0.06),
      );
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [frame, seeds, center, intensity]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, RAIN_DROPS]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color={color} transparent opacity={0.55} />
    </instancedMesh>
  );
};

const Ship = ({ ship }: { ship: MapShip }) => {
  const vox = useMemo(() => goalVoxels(ship.progress, { scale: SHIP_SCALE }), [ship.progress]);
  if (!ship.visible) return null;
  if (GOAL.kind !== "ship") {
    // land structure (tower, city…) on its spot of dry land
    const [gx, gz, gy] = GOAL_SPOT[ship.island];
    return (
      <group position={[gx, gy - 0.05, gz]}>
        <VoxelSet voxels={vox} />
      </group>
    );
  }
  const y = ship.onHill ? HILL_Y - 0.1 : -0.35;
  return (
    <group position={[ship.x, y, ship.z]} rotation={[ship.rock ?? 0, -Math.PI / 2, 0]}>
      <VoxelSet voxels={vox} />
    </group>
  );
};

// v2.6 (Exp 008): the forest on the map follows TownState.forest (share of trees still standing), turns
// yellow/brown with a plague (blight) and grey under volcanic ash; the island's grass turns grey with ash too.
const BLIGHT = ["#c9a227", "#b5651d", "#d4a017"];
const Trees = ({ k, s }: { k: IslandKey; s?: TownState }) => {
  const share = Math.round((s?.forest ?? 1) * 40) / 40;
  const blight = !!s?.blight;
  const ash = !!s?.ash;
  const vox = useMemo(() => {
    const all = ISLANDS[k].trees;
    const out: Voxel[] = [];
    for (let i = 0; i + 1 < all.length; i += 2) {
      const h = (Math.sin((i + (k === "A" ? 1 : 7)) * 12.9898) * 43758.5453) % 1;
      if (Math.abs(h) > share) continue; // felled for the fields
      const leaf = all[i + 1];
      out.push(all[i], ash ? { ...leaf, color: i % 4 ? "#8a8a8a" : "#9a9a9a" } : blight ? { ...leaf, color: BLIGHT[(i / 2) % 3] } : leaf);
    }
    return out;
  }, [k, share, blight, ash]);
  return <VoxelSet voxels={vox} />;
};
const Ground = ({ k, ash }: { k: IslandKey; ash: boolean }) => {
  const vox = useMemo(
    () => (ash ? ISLANDS[k].ground.map((g, i) => (/^#(5fa83f|79bd4b|3f8a35)$/.test(g.color ?? "") ? { ...g, color: i % 2 ? "#8d8d8d" : "#9a9a9a" } : g)) : ISLANDS[k].ground),
    [k, ash],
  );
  return <VoxelSet voxels={vox} />;
};

const Town = ({ k, s, night }: { k: IslandKey; s: TownState; night: boolean }) => {
  const key = JSON.stringify(s) + night;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const built = useMemo(() => townVoxels(k, s, night), [key, k]);
  return (
    <>
      <VoxelSet voxels={built.v} />
      {built.glow.length ? <VoxelSet voxels={built.glow} castShadow={false} emissive="#ffc04d" /> : null}
    </>
  );
};

// Exp 006: the king's palace grows on the east arm of the island (GOAL_SPOT is free when the goal is a ship)
const Palace = ({ k, p }: { k: IslandKey; p: number }) => {
  const q = Math.round(p * 40) / 40;
  const vox = useMemo(() => palaceVoxels(q), [q]);
  if (q <= 0.005) return null;
  const [gx, gz, gy] = GOAL_SPOT[k];
  return (
    <group position={[gx, gy, gz]}>
      <VoxelSet voxels={vox} />
    </group>
  );
};

// newcomers' boat: a finished ship sailing into the lagoon, rocking on the waves
const ARRIVAL_VOX = shipVoxels(1, {});
const ArrivalBoat = ({ x, z, t }: { x: number; z: number; t: number }) => (
  <group position={[x, -0.35, z]} rotation={[0.03 * Math.sin(t * 2), -Math.PI / 2, 0]} scale={0.75}>
    <VoxelSet voxels={ARRIVAL_VOX} />
  </group>
);

export const IslandsScene = ({
  pose,
  storm,
  dusk,
  night,
  flash,
  rainCenter,
  ships,
  campPose,
  boarding,
  alive = { A: 1, B: 1 },
  finish,
  town,
  arrival,
  palace,
  ash = 0,
}: {
  pose: CamPose;
  storm: number;
  dusk: number;
  night: number;
  flash: number;
  rainCenter: [number, number, number];
  ships: MapShip[];
  campPose: { A: Pose; B: Pose };
  boarding?: { island: IslandKey; lf: number; shipX: number; shipZ: number };
  alive?: { A: number; B: number }; // share of islanders still alive (population goal)
  finish?: IslandKey; // fireworks over that island
  town?: { A: TownState; B: TownState }; // GOAL.kind "town": each island's city this month
  arrival?: { x: number; z: number }; // the yearly boat of newcomers sailing in
  palace?: { A: number; B: number }; // Exp 006: how built each island's palace is (0..1, from palaceAt in sim.ts)
  ash?: number; // v2.6: falling volcanic ash (0..1)
}) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const t = frame / 30;
  const { A: a, B: b } = ISLANDS;

  const dark = Math.min(1, storm * 0.65 + night * 0.55 + dusk * 0.2 + ash * 0.35);
  const still = storm > 0.5 || night > 0.5;
  const sun = 1.6 * (1 - dark) + flash * 2.5;
  const ambient = 0.9 * (1 - dark * 0.7) + flash * 1.5;
  const sunColor = new THREE.Color("#ffffff").lerp(new THREE.Color("#ff9a5a"), dusk);
  const ocean = new THREE.Color("#2b67b0").lerp(new THREE.Color("#1d3d63"), Math.min(1, storm + night * 0.8));
  const shallow = new THREE.Color("#3f8fd0").lerp(new THREE.Color("#2a5a86"), Math.min(1, storm + night * 0.8));
  const shimmer = 0.03 * Math.sin(frame / 18);

  return (
    <ThreeCanvas width={width} height={height} shadows style={{ backgroundColor: "#1d4f8f" }}>
      <CameraRig pose={pose} />
      <ambientLight intensity={ambient} />
      <hemisphereLight args={["#bfe3ff", "#2b4a2b", 0.5 * (1 - dark * 0.6)]} />
      <directionalLight
        position={[-30, 60, 25]}
        intensity={sun}
        color={sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.25, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color={ocean} roughness={0.6} />
      </mesh>
      {[ISLAND_A, ISLAND_B].map((c, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[c[0], -0.2, c[2]]} receiveShadow>
          <circleGeometry args={[19 + shimmer * 10, 48]} />
          <meshStandardMaterial color={shallow} roughness={0.5} transparent opacity={0.85} />
        </mesh>
      ))}

      <VoxelSet voxels={a.lagoon} castShadow={false} />
      <VoxelSet voxels={b.lagoon} castShadow={false} />
      <Ground k="A" ash={!!town?.A.ash} />
      <Ground k="B" ash={!!town?.B.ash} />
      <Trees k="A" s={town?.A} />
      <Trees k="B" s={town?.B} />
      {ships.map((s, i) => (
        <Ship key={i} ship={s} />
      ))}
      {town ? <Town k="A" s={town.A} night={night > 0.5 || dusk > 0.6} /> : null}
      {town ? <Town k="B" s={town.B} night={night > 0.5 || dusk > 0.6} /> : null}
      {palace ? <Palace k="A" p={palace.A} /> : null}
      {palace ? <Palace k="B" p={palace.B} /> : null}
      {arrival ? <ArrivalBoat x={arrival.x} z={arrival.z} t={t} /> : null}
      <MapClouds t={t} storm={storm} dusk={dusk} night={night} />
      {boarding ? <Boarding {...boarding} t={t} /> : null}
      <MapPeople t={t} island="A" campPose={campPose.A} still={still} alive={alive.A} />
      <MapPeople t={t} island="B" campPose={campPose.B} still={still} alive={alive.B} />
      {finish ? <Fireworks t={t} at={GOAL.kind === "ship" ? [finish === "A" ? ISLAND_A[0] : ISLAND_B[0], 4, 0] : [GOAL_SPOT[finish][0], GOAL_SPOT[finish][2] + 8, GOAL_SPOT[finish][1]]} /> : null}
      {storm < 0.5 && night < 0.5 ? (
        <>
          <Birds t={t} centers={[[ISLAND_A[0], ISLAND_A[2]], [ISLAND_B[0], ISLAND_B[2]]]} count={14} />
          <Fish t={t} spots={SEA_SPOTS} scale={1.3} />
        </>
      ) : null}
      {night > 0.3 ? <pointLight position={[ISLAND_A[0] - 1.4, 4, -6]} intensity={40 * night} distance={16} color="#ffb36b" /> : null}

      {storm > 0 ? <Rain center={rainCenter} intensity={storm} /> : null}
      {ash > 0 ? <Rain center={rainCenter} intensity={ash * 0.8} color="#4a4a4a" /> : null}
    </ThreeCanvas>
  );
};
