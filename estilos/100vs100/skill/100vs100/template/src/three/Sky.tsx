import { useMemo } from "react";
import { mulberry32 } from "../random";
import type { TimeOfDay } from "../story/types";

// Sky dressing. Everything is a pure function of `t` (seconds). Materials ignore fog so the
// sun, moon and stars stay crisp far away.

type Cloud = { x: number; y: number; z: number; parts: [number, number, number, number][]; speed: number };

const makeClouds = (seed: number, n: number, area: { x: [number, number]; y: [number, number]; z: [number, number] }): Cloud[] => {
  const r = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const parts: [number, number, number, number][] = [];
    const blobs = 3 + Math.floor(r() * 4);
    for (let i = 0; i < blobs; i++) parts.push([(i - blobs / 2) * 1.6 + r() * 0.8, r() * 1.2, (r() - 0.5) * 2, 1.6 + r() * 1.6]);
    return {
      x: area.x[0] + r() * (area.x[1] - area.x[0]),
      y: area.y[0] + r() * (area.y[1] - area.y[0]),
      z: area.z[0] + r() * (area.z[1] - area.z[0]),
      parts,
      speed: 0.3 + r() * 0.4,
    };
  });
};

const CloudSet = ({ clouds, t, color, opacity, span, scale = 1, shadows = false }: { clouds: Cloud[]; t: number; color: string; opacity: number; span: [number, number]; scale?: number; shadows?: boolean }) => (
  <>
    {clouds.map((c, i) => {
      const w = span[1] - span[0];
      const x = ((((c.x + t * c.speed - span[0]) % w) + w) % w) + span[0];
      return (
        <group key={i} position={[x, c.y, c.z]} scale={scale}>
          {c.parts.map(([px, py, pz, s], j) => (
            <mesh key={j} position={[px, py, pz]} castShadow={shadows}>
              <boxGeometry args={[s * 1.4, s * 0.8, s]} />
              <meshStandardMaterial color={color} transparent opacity={opacity} fog={false} roughness={1} />
            </mesh>
          ))}
        </group>
      );
    })}
  </>
);

// Background sky for the close-up sets (camera looks towards -z)
export const SetSky = ({ time, t }: { time: TimeOfDay; t: number }) => {
  const clouds = useMemo(() => makeClouds(9, 7, { x: [-70, 70], y: [7, 15], z: [-75, -55] }), []);
  const stars = useMemo(() => {
    const r = mulberry32(21);
    return Array.from({ length: 140 }, () => ({ x: (r() - 0.5) * 220, y: 6 + r() * 60, s: 0.25 + r() * 0.45, ph: r() * 6 }));
  }, []);
  return (
    <group>
      {time === "day" ? (
        <group position={[36, 12, -90]}>
          <mesh>
            <circleGeometry args={[9, 32]} />
            <meshBasicMaterial color="#fff1a8" transparent opacity={0.35} fog={false} />
          </mesh>
          <mesh position={[0, 0, 0.1]} rotation={[0, 0, t * 0.1]}>
            <circleGeometry args={[6, 8]} />
            <meshBasicMaterial color="#ffe066" fog={false} />
          </mesh>
        </group>
      ) : null}
      {time === "dusk" ? (
        <group position={[-22, 7, -90]}>
          <mesh>
            <circleGeometry args={[14, 32]} />
            <meshBasicMaterial color="#ffb36b" transparent opacity={0.35} fog={false} />
          </mesh>
          <mesh position={[0, 0, 0.1]}>
            <circleGeometry args={[9, 32]} />
            <meshBasicMaterial color="#ff7b39" fog={false} />
          </mesh>
        </group>
      ) : null}
      {time === "night" ? (
        <>
          <group position={[32, 17, -90]}>
            <mesh>
              <circleGeometry args={[9, 32]} />
              <meshBasicMaterial color="#c8d6ff" transparent opacity={0.18} fog={false} />
            </mesh>
            <mesh position={[0, 0, 0.1]}>
              <circleGeometry args={[5.5, 32]} />
              <meshBasicMaterial color="#f1f3ff" fog={false} />
            </mesh>
            {[[-1.8, 1.2, 1.1], [1.6, -1.4, 0.8], [0.6, 2.2, 0.5]].map(([x, y, r], i) => (
              <mesh key={i} position={[x, y, 0.2]}>
                <circleGeometry args={[r, 16]} />
                <meshBasicMaterial color="#cfd5ea" fog={false} />
              </mesh>
            ))}
          </group>
          {stars.map((s, i) => {
            const tw = 0.6 + 0.4 * Math.sin(t * 2.5 + s.ph);
            return (
              <mesh key={i} position={[s.x, s.y, -95]} rotation={[0, 0, Math.PI / 4]} scale={s.s * tw}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial color="#ffffff" fog={false} />
              </mesh>
            );
          })}
        </>
      ) : null}
      <CloudSet
        clouds={time === "night" ? clouds.slice(0, 3) : clouds}
        t={t}
        color={time === "day" ? "#ffffff" : time === "dusk" ? "#ffc9a8" : "#5a6a96"}
        opacity={time === "night" ? 0.6 : 0.92}
        span={[-90, 90]}
      />
    </group>
  );
};

// Drifting clouds over the map, casting soft shadows on the sea and the islands
const MAP_CLOUDS = makeClouds(33, 9, { x: [-60, 60], y: [13, 16], z: [-22, 26] });

export const MapClouds = ({ t, storm, dusk, night }: { t: number; storm: number; dusk: number; night: number }) => {
  const grey = Math.min(1, storm + night * 0.7);
  const c = (a: number, b: number) => Math.round(a + (b - a) * grey);
  const base = dusk > 0.5 ? [255, 214, 190] : [255, 255, 255];
  const color = `rgb(${c(base[0], 90)},${c(base[1], 98)},${c(base[2], 120)})`;
  return <CloudSet clouds={storm > 0.5 ? MAP_CLOUDS : MAP_CLOUDS.slice(0, 6)} t={t} color={color} opacity={0.82} span={[-70, 70]} scale={1.1} shadows />;
};
