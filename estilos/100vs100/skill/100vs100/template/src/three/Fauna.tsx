import { useMemo } from "react";
import { mulberry32 } from "../random";
import { CROWD_STYLE, EXTRA_HAIR, EXTRA_SHIRTS, EXTRA_SKINS } from "../story/cast";
import type { IslandKey, Pose } from "../story/types";
import { centerOf, groundAt, HEIGHTS } from "./islandsLayout";
import { Kid } from "./Kid";

// Everything here is a pure function of `t` (seconds), so renders stay deterministic.

// ---------- seagulls circling ----------
export const Birds = ({
  t,
  centers,
  count = 10,
  height = [9, 14],
  radius = [5, 13],
  scale = 1,
  seed = 5,
}: {
  t: number;
  centers: [number, number][];
  count?: number;
  height?: [number, number];
  radius?: [number, number];
  scale?: number;
  seed?: number;
}) => {
  const birds = useMemo(() => {
    const r = mulberry32(seed);
    return Array.from({ length: count }, (_, i) => ({
      c: centers[i % centers.length],
      rad: radius[0] + r() * (radius[1] - radius[0]),
      h: height[0] + r() * (height[1] - height[0]),
      w: (0.25 + r() * 0.25) * (r() > 0.5 ? 1 : -1),
      ph: r() * Math.PI * 2,
      flap: 9 + r() * 4,
    }));
  }, [centers, count, height, radius, seed]);
  return (
    <>
      {birds.map((b, i) => {
        const a = b.ph + t * b.w;
        const x = b.c[0] + Math.cos(a) * b.rad;
        const z = b.c[1] + Math.sin(a) * b.rad * 0.7;
        const y = b.h + 0.4 * Math.sin(t * 0.9 + b.ph);
        const wing = 0.55 * Math.sin(t * b.flap + b.ph);
        const heading = -a - (b.w > 0 ? 0 : Math.PI);
        return (
          <group key={i} position={[x, y, z]} rotation={[0, heading, 0]} scale={scale}>
            <mesh>
              <boxGeometry args={[0.28, 0.22, 0.7]} />
              <meshStandardMaterial color="#f4f6f8" />
            </mesh>
            <group position={[0.12, 0.05, 0]} rotation={[0, 0, wing]}>
              <mesh position={[0.5, 0, 0]}>
                <boxGeometry args={[1, 0.06, 0.36]} />
                <meshStandardMaterial color="#e3e7ea" />
              </mesh>
            </group>
            <group position={[-0.12, 0.05, 0]} rotation={[0, 0, -wing]}>
              <mesh position={[-0.5, 0, 0]}>
                <boxGeometry args={[1, 0.06, 0.36]} />
                <meshStandardMaterial color="#e3e7ea" />
              </mesh>
            </group>
          </group>
        );
      })}
    </>
  );
};

// ---------- fish jumping out of the water ----------
export const Fish = ({
  t,
  spots,
  seed = 11,
  scale = 1,
  waterY = -0.2,
}: {
  t: number;
  spots: [number, number][];
  seed?: number;
  scale?: number;
  waterY?: number;
}) => {
  const fish = useMemo(() => {
    const r = mulberry32(seed);
    return spots.map((s) => ({
      s,
      period: 2.6 + r() * 3,
      ph: r() * 10,
      dir: r() * Math.PI * 2,
      color: r() > 0.5 ? "#ff9f43" : "#cfd8dc",
    }));
  }, [spots, seed]);
  return (
    <>
      {fish.map((f, i) => {
        const u = (((t + f.ph) % f.period) + f.period) % f.period / 0.8;
        if (u >= 1) return null;
        const dx = Math.cos(f.dir);
        const dz = Math.sin(f.dir);
        const along = (u - 0.5) * 2.4 * scale;
        const y = waterY + 4 * u * (1 - u) * 1.3 * scale;
        const pitch = Math.atan2(4 * (1 - 2 * u) * 1.3, 2.4);
        return (
          <group key={i} position={[f.s[0] + dx * along, y, f.s[1] + dz * along]} rotation={[0, -f.dir, 0]} scale={scale}>
            <group rotation={[0, 0, pitch]}>
              <mesh>
                <boxGeometry args={[0.6, 0.24, 0.14]} />
                <meshStandardMaterial color={f.color} />
              </mesh>
              <mesh position={[-0.38, 0, 0]}>
                <boxGeometry args={[0.18, 0.3, 0.06]} />
                <meshStandardMaterial color={f.color} />
              </mesh>
            </group>
          </group>
        );
      })}
    </>
  );
};

// Fish spots in the sea around both islands
export const SEA_SPOTS: [number, number][] = (() => {
  const r = mulberry32(77);
  const out: [number, number][] = [];
  for (const c of [centerOf("A"), centerOf("B")])
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2;
      const d = 17 + r() * 6;
      out.push([c[0] + Math.cos(a) * d, c[2] + Math.sin(a) * d * 0.9]);
    }
  return out;
})();

// ---------- tiny islanders on the map ----------
type Walker = { from: [number, number]; to: [number, number]; y: number; speed: number; ph: number; look: Parameters<typeof Kid>[0]["look"] };

const lookFrom = (r: () => number, k?: IslandKey) => ({
  ...(k && r() < CROWD_STYLE[k].share ? CROWD_STYLE[k].look : {}),
  shirt: EXTRA_SHIRTS[Math.floor(r() * EXTRA_SHIRTS.length)],
  pants: "#3b4252",
  hair: EXTRA_HAIR[Math.floor(r() * EXTRA_HAIR.length)],
  skin: EXTRA_SKINS[Math.floor(r() * EXTRA_SKINS.length)],
  long: r() > 0.6,
});

const buildWalkers = (k: IslandKey, n: number): Walker[] => {
  const r = mulberry32(k === "A" ? 501 : 777);
  const cells = [...HEIGHTS[k].entries()].filter(([, h]) => h <= 1.7);
  const out: Walker[] = [];
  let guard = 0;
  while (out.length < n && guard++ < 2000) {
    const [key, h] = cells[Math.floor(r() * cells.length)];
    const [x, z] = key.split(",").map(Number);
    const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(r() * 4)];
    let len = 0;
    while (len < 6 && groundAt(k, x + dx * (len + 1), z + dz * (len + 1)) === h) len++;
    if (len < 3) continue;
    out.push({ from: [x, z], to: [x + dx * len, z + dz * len], y: h, speed: 0.9 + r() * 0.6, ph: r() * 10, look: lookFrom(r, k) });
  }
  return out;
};

const WALKERS = { A: buildWalkers("A", 18), B: buildWalkers("B", 18) };

// people gathered at each camp (around the huts)
// on dry land around the huts (never in the lagoon), front-most spots first so the camera sees them
const CAMP = (k: IslandKey) => {
  const c = centerOf(k);
  const r = mulberry32(k === "A" ? 31 : 37);
  const cx = c[0] - 1.4;
  const cz = c[2] - 7.5;
  const spots: { x: number; z: number; y: number }[] = [];
  for (let x = cx - 5; x <= cx + 5; x += 1.1)
    for (let z = cz - 4; z <= cz + 3; z += 1.1) {
      const jx = x + (r() - 0.5) * 0.4;
      const jz = z + (r() - 0.5) * 0.4;
      const inHut = jx > c[0] - 3.8 && jx < c[0] + 1 && jz > c[2] - 8.8 && jz < c[2] - 7.2;
      const y = groundAt(k, jx, jz);
      if (y === undefined || inHut || Math.hypot(jx - cx, (jz - cz) * 1.4) > 5.5) continue;
      spots.push({ x: jx, z: jz, y });
    }
  spots.sort((a, b) => b.z - a.z);
  // the campfire takes the front-most spot; everyone faces it
  const fire = spots[0];
  const people = spots.slice(1, 13).map((s, i) => ({ ...s, rot: Math.atan2(fire.x - s.x, fire.z - s.z), look: lookFrom(r, k), seed: i }));
  return { fire, people };
};
const CAMPS = { A: CAMP("A"), B: CAMP("B") };

export const MapPeople = ({
  t,
  island,
  campPose,
  still,
  alive = 1,
}: {
  t: number;
  island: IslandKey;
  campPose: Pose;
  still: boolean; // storms and nights: nobody strolls around
  alive?: number; // 0..1 share of people still alive (population goal)
}) => {
  const nW = Math.round(WALKERS[island].length * alive);
  const nC = Math.round(CAMPS[island].people.length * alive);
  const S = 0.42;
  return (
    <>
      {WALKERS[island].slice(0, nW).map((w, i) => {
        const dist = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]);
        const cyc = (t * w.speed + w.ph) % (2 * dist);
        const fwd = cyc < dist;
        const d = fwd ? cyc : 2 * dist - cyc;
        const k = d / dist;
        const x = w.from[0] + (w.to[0] - w.from[0]) * k;
        const z = w.from[1] + (w.to[1] - w.from[1]) * k;
        const heading = Math.atan2((w.to[0] - w.from[0]) * (fwd ? 1 : -1), (w.to[1] - w.from[1]) * (fwd ? 1 : -1));
        return (
          <Kid
            key={i}
            look={w.look}
            pose={still ? "shake" : "walk"}
            t={t}
            seed={i}
            position={[x, w.y, z]}
            rotation={heading}
            scale={S}
            face={false}
          />
        );
      })}
      {CAMPS[island].people.slice(0, nC).map((p, i) => (
        <Kid key={`c${i}`} look={p.look} pose={i % 3 === 0 && campPose !== "sit" ? "stand" : campPose} t={t} seed={p.seed} position={[p.x, p.y, p.z]} rotation={p.rot} scale={S} face={false} />
      ))}
      {island === "B" ? <Campfire t={t} at={CAMPS.B.fire} fish={campPose === "sit"} /> : null}
    </>
  );
};

// The ultimos' campfire (fire since day one), with fish on skewers at dinner time
const Campfire = ({ t, at, fish }: { t: number; at: { x: number; y: number; z: number }; fish: boolean }) => {
  const flick = 0.75 + 0.25 * Math.sin(t * 27) * Math.sin(t * 11 + 1);
  return (
    <group position={[at.x, at.y, at.z]}>
      <mesh position={[0, 0.08, 0]} rotation={[0, 0.5, 0]}>
        <boxGeometry args={[0.9, 0.16, 0.2]} />
        <meshStandardMaterial color="#5c3a20" />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[0, -0.6, 0]}>
        <boxGeometry args={[0.9, 0.16, 0.2]} />
        <meshStandardMaterial color="#6b4426" />
      </mesh>
      <mesh position={[0, 0.3 + 0.1 * flick, 0]} scale={[1, flick, 1]}>
        <boxGeometry args={[0.42, 0.5, 0.42]} />
        <meshStandardMaterial color="#ff7a1a" emissive="#ff6a00" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0.05, 0.55 + 0.12 * flick, 0.03]}>
        <boxGeometry args={[0.22, 0.3 * flick, 0.22]} />
        <meshStandardMaterial color="#ffd23f" emissive="#ffc400" emissiveIntensity={1.5} />
      </mesh>
      <pointLight position={[0, 1, 0]} intensity={14 * flick} distance={7} color="#ffae5c" />
      {fish
        ? [-0.5, 0.5].map((dx) => (
            <group key={dx} position={[dx, 0.55, 0.35]} rotation={[0, 0, dx > 0 ? -0.5 : 0.5]}>
              <mesh>
                <boxGeometry args={[0.05, 0.9, 0.05]} />
                <meshStandardMaterial color="#8a6a42" />
              </mesh>
              <mesh position={[0, 0.32, 0]}>
                <boxGeometry args={[0.16, 0.36, 0.08]} />
                <meshStandardMaterial color="#e0904a" />
              </mesh>
            </group>
          ))
        : null}
    </group>
  );
};

// ---------- fireworks over a finished goal ----------
const FW_COLORS = ["#ffd23f", "#ff6b6b", "#4ecdc4", "#ffffff", "#ff9a3c", "#a78bfa"];
export const Fireworks = ({ t, at }: { t: number; at: [number, number, number] }) => (
  <>
    {[0, 1, 2, 3].map((k) => {
      const period = 1.6 + k * 0.3;
      const u = ((t + k * 0.55) % period) / period; // 0..1 life of one burst
      const cx = at[0] + ((k * 37) % 7) - 3;
      const cz = at[2] + ((k * 53) % 5) - 2;
      const cy = at[1] + 4 + (k % 2) * 2;
      const r = 5 * Math.sqrt(u);
      const color = FW_COLORS[(k + Math.floor(t / period)) % FW_COLORS.length];
      return Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const e = ((i * 7) % 5) / 5 - 0.4;
        return (
          <mesh key={`${k}-${i}`} position={[cx + Math.cos(a) * r, cy + e * r - u * u * 1.5, cz + Math.sin(a) * r * 0.6]} scale={0.6 * (1 - u)}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color={color} />
          </mesh>
        );
      });
    })}
  </>
);
