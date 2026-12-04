import { mulberry32 } from "../random";
import { CAST, EXTRA_HAIR, EXTRA_SHIRTS, EXTRA_SKINS } from "../story/cast";
import type { CharId, IslandKey } from "../story/types";
import { groundAt } from "./islandsLayout";
import { Kid, type KidLook } from "./Kid";

// Before sailing, the crew walks up a gangplank from the east shore onto the deck, one by one.
// Pure function of `lf` = frames since the sail beat started.

export const BOARD_FRAMES = 150; // the ship casts off after this
const CREW = 8;
const SPEED = 0.11; // world units per frame
const KID_SCALE = 0.42;
export const DECK_Y = 1.22; // standing height on the deck (world)
const WALL_Y = 1.8; // top of the gunwale, where the plank lands

const NAMED: Record<IslandKey, CharId[]> = {
  A: Object.keys(CAST).filter((k) => CAST[k].island === "A" && !CAST[k].noCrew).slice(0, CREW),
  B: Object.keys(CAST).filter((k) => CAST[k].island === "B" && !CAST[k].noCrew).slice(0, CREW),
};

type V3 = [number, number, number];

const shoreX = (k: IslandKey, shipX: number) => {
  for (let dx = 2; dx <= 9; dx++) if (groundAt(k, shipX + dx, 9) !== undefined) return shipX + dx;
  return shipX + 5;
};

const crewLooks = (k: IslandKey): KidLook[] => {
  const r = mulberry32(k === "A" ? 91 : 93);
  return Array.from({ length: CREW }, (_, i) => {
    const id = NAMED[k][i];
    if (id) return CAST[id];
    return {
      shirt: EXTRA_SHIRTS[Math.floor(r() * EXTRA_SHIRTS.length)],
      pants: "#3b4252",
      hair: EXTRA_HAIR[Math.floor(r() * EXTRA_HAIR.length)],
      skin: EXTRA_SKINS[Math.floor(r() * EXTRA_SKINS.length)],
      long: r() > 0.6,
    };
  });
};
const LOOKS = { A: crewLooks("A"), B: crewLooks("B") };

// position along a polyline after travelling `d`
const along = (pts: V3[], d: number): { p: V3; dir: [number, number]; done: boolean } => {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (d <= len) {
      const k = d / len;
      return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], dir: [b[0] - a[0], b[2] - a[2]], done: false };
    }
    d -= len;
  }
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  return { p: b, dir: [b[0] - a[0], b[2] - a[2]], done: true };
};

export const Boarding = ({ island, lf, shipX, shipZ, t }: { island: IslandKey; lf: number; shipX: number; shipZ: number; t: number }) => {
  const sx = shoreX(island, shipX);
  const p0: V3 = [sx - 0.3, groundAt(island, sx, 9) ?? 0.8, 9];
  const p1: V3 = [shipX + 1.9, WALL_Y, 9];
  const plankLen = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]);
  const plankAngle = Math.atan2(p0[1] - p1[1], p0[0] - p1[0]);
  const showPlank = lf < BOARD_FRAMES;
  return (
    <>
      {showPlank ? (
        <mesh position={[(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 9]} rotation={[0, 0, plankAngle]} castShadow receiveShadow>
          <boxGeometry args={[plankLen + 0.4, 0.12, 0.9]} />
          <meshStandardMaterial color="#9a6a3c" />
        </mesh>
      ) : null}
      {LOOKS[island].map((look, i) => {
        // waiting spot on the beach, then shore -> plank -> deck slot (two rows along the ship)
        const wx = sx + 1.2 + (i % 4) * 0.9;
        const wz = 8.2 + Math.floor(i / 4) * 1.6;
        const wait: V3 = [wx, groundAt(island, wx, wz) ?? p0[1], wz];
        const slot: V3 = [shipX + (i % 2 ? -0.45 : 0.45), DECK_Y, shipZ - 2.4 + Math.floor(i / 2) * 1.6];
        const slotAtMooring: V3 = [slot[0], slot[1], 9 - 2.4 + Math.floor(i / 2) * 1.6];
        const start = 8 + i * 9;
        const moving = lf >= start;
        const { p, dir, done } = along([wait, p0, p1, slotAtMooring], Math.max(0, lf - start) * SPEED);
        // once aboard, ride along with the ship
        const pos: V3 = done ? slot : p;
        const heading = done ? Math.PI / 2 : Math.atan2(dir[0], dir[1]);
        const pose = done ? "cheer" : moving ? "walk" : "stand";
        return (
          <Kid
            key={i}
            look={look}
            pose={pose}
            t={t}
            seed={i + 40}
            position={pos}
            rotation={moving ? heading : -Math.PI / 2}
            scale={KID_SCALE}
            face={false}
          />
        );
      })}
    </>
  );
};
