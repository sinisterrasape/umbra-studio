import type { Expr, Pose, PropId } from "../story/types";
import { HeldProp } from "./props";

export type KidLook = {
  shirt: string;
  pants: string;
  hair: string;
  skin: string;
  long?: boolean; // long hair (same as hairStyle "long")
  glasses?: boolean;
  // body diversity
  height?: number; // 0.8 (short) … 1.25 (tall)
  build?: number; // 0.8 (thin) … 1.5 (heavy)
  hairStyle?: "short" | "long" | "bun" | "bald" | "curly";
  beard?: boolean;
  // clothing details so the narration can be shown literally
  pattern?: "plaid" | "stripes" | "floral"; // drawn on the shirt with `pattern2` (floral = camisa de flores, v2.6)
  pattern2?: string;
  hood?: boolean; // hoodie: hood behind the head, kangaroo pocket, drawstrings
  shoes?: string; // shoe colour (e.g. white sneakers)
  flare?: boolean; // bell-bottom trousers
  bag?: string; // tote bag colour, hanging on the left hip
  sidePart?: boolean; // 70s side parting
  collar?: string; // shirt collar colour
  mustache?: boolean;
  // work clothes (Exp 005)
  helmet?: string; // hard hat colour
  cap?: string; // baseball cap colour
  coat?: boolean; // long white lab coat with sleeves
  stetho?: boolean; // stethoscope around the neck
  vest?: string; // hi-vis work vest colour (with reflective stripes)
  mask?: boolean; // surgical mask
  // royalty and offices (Exp 006)
  crown?: string; // gold crown with points and gems (colour of the gold)
  cape?: string; // long royal cape down the back with white ermine trim
  sash?: string; // diagonal sash across the chest (elected leader)
  guard?: string; // guard: helmet with a crest in this colour + chest plate
  // Exp 007 (v2.5)
  hat?: string; // wide straw hat (sombrero de paja) colour
  apron?: string; // barista / cook apron colour (front panel + neck strap + pocket)
  toolbelt?: string; // work belt with tools hanging (technician, carpenter)
  // Exp 009 (v2.7): money
  suit?: string; // suit jacket colour (open jacket with lapels over the shirt, jacket sleeves)
  tie?: string; // necktie colour
  patches?: string; // patched, worn clothes: square patches on shirt and trousers (colour of the patches)
  shades?: boolean; // dark sunglasses (influencer, tycoon)
  goldChain?: boolean;
  // v2.8 (Exp 010): muscles = thick arms with a biceps bump · headband = sweatband colour · pens = shirt pocket with pens
  muscles?: boolean;
  headband?: string;
  pens?: boolean; // thick gold chain around the neck
};

const Box = ({ p, s, c, r }: { p: [number, number, number]; s: [number, number, number]; c: string; r?: number }) => (
  <mesh position={p} rotation={[0, 0, r ?? 0]} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.85} />
  </mesh>
);

// Default expression for each pose when the script does not set one
const exprFor = (pose: Pose): Expr => {
  if (pose === "cheer" || pose === "eat") return "happy";
  if (pose === "shake" || pose === "sit" || pose === "sick") return "sad";
  if (pose === "deny" || pose === "fight" || pose === "protest") return "angry";
  return "neutral";
};

// Default object in the hand for action poses (the script can override it with `prop`)
const propFor = (pose: Pose): PropId | undefined =>
  ({ fish: "spear", chop: "axe", hammer: "hammer", eat: "coconut", protest: "sign", throw: "stone" } as Partial<Record<Pose, PropId>>)[pose];

const MOUTH = "#4a1414";
const mix = (a: string, b: string, k: number) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
};

// Face drawn on the front of the head (head-local coords, head centre at y 0, front at z 0.43)
const Face = ({ expr, t, ph, talking, glasses, dead }: { expr: Expr; t: number; ph: number; talking: boolean; glasses?: boolean; dead?: boolean }) => {
  if (dead) {
    // X eyes
    return (
      <group>
        {[-0.2, 0.2].map((x) => (
          <group key={x}>
            <Box p={[x, 0.05, 0.43]} s={[0.2, 0.05, 0.02]} c="#111" r={0.8} />
            <Box p={[x, 0.05, 0.43]} s={[0.2, 0.05, 0.02]} c="#111" r={-0.8} />
          </group>
        ))}
        <Box p={[0, -0.2, 0.43]} s={[0.24, 0.05, 0.02]} c={MOUTH} />
      </group>
    );
  }
  const blink = (t + ph) % 3.4 < 0.12 ? 0.15 : 1;
  const eyeH = expr === "surprised" ? 0.22 : expr === "happy" ? 0.12 : 0.16;
  const browY = expr === "surprised" ? 0.27 : expr === "angry" ? 0.17 : 0.21;
  const browTilt = expr === "angry" ? 0.45 : expr === "sad" ? -0.4 : 0;
  const talk = talking ? Math.abs(Math.sin(t * 13 + ph)) : 0;
  return (
    <group>
      <Box p={[-0.2, 0.05, 0.43]} s={[0.13, eyeH * blink, 0.02]} c="#111111" />
      <Box p={[0.2, 0.05, 0.43]} s={[0.13, eyeH * blink, 0.02]} c="#111111" />
      <Box p={[-0.2, browY, 0.44]} s={[0.22, 0.05, 0.02]} c="#2a1a10" r={-browTilt} />
      <Box p={[0.2, browY, 0.44]} s={[0.22, 0.05, 0.02]} c="#2a1a10" r={browTilt} />
      {glasses ? <Box p={[0, 0.05, 0.45]} s={[0.7, 0.06, 0.02]} c="#222222" /> : null}
      {expr === "happy" ? (
        <>
          <Box p={[0, -0.2, 0.43]} s={[0.3, 0.1 + 0.08 * talk, 0.02]} c={MOUTH} />
          <Box p={[-0.17, -0.15, 0.43]} s={[0.07, 0.07, 0.02]} c={MOUTH} />
          <Box p={[0.17, -0.15, 0.43]} s={[0.07, 0.07, 0.02]} c={MOUTH} />
          <Box p={[-0.3, -0.08, 0.43]} s={[0.12, 0.07, 0.02]} c="#f28b8b" />
          <Box p={[0.3, -0.08, 0.43]} s={[0.12, 0.07, 0.02]} c="#f28b8b" />
        </>
      ) : expr === "sad" ? (
        <>
          <Box p={[0, -0.18, 0.43]} s={[0.22, 0.05 + 0.05 * talk, 0.02]} c={MOUTH} />
          <Box p={[-0.14, -0.23, 0.43]} s={[0.07, 0.06, 0.02]} c={MOUTH} />
          <Box p={[0.14, -0.23, 0.43]} s={[0.07, 0.06, 0.02]} c={MOUTH} />
          <Box p={[0.22, -0.06 - ((t * 0.4 + ph) % 0.25), 0.44]} s={[0.05, 0.08, 0.02]} c="#7fc8ff" />
        </>
      ) : expr === "surprised" ? (
        <Box p={[0, -0.2, 0.43]} s={[0.15, 0.17, 0.02]} c={MOUTH} />
      ) : expr === "angry" ? (
        <>
          <Box p={[0, -0.2, 0.43]} s={[0.32, 0.07 + 0.1 * talk, 0.02]} c={MOUTH} />
          <Box p={[0, -0.18 + 0.03 * talk, 0.44]} s={[0.26, 0.03, 0.02]} c="#ffffff" />
        </>
      ) : (
        <Box p={[0, -0.2, 0.43]} s={[0.24, 0.05 + 0.09 * talk, 0.02]} c={MOUTH} />
      )}
    </group>
  );
};

// Blocky character. All motion is a pure function of `t` (seconds) so renders are deterministic.
export const Kid = ({
  look,
  pose = "stand",
  expr,
  prop,
  t,
  seed = 0,
  position,
  rotation = 0,
  scale = 1,
  face = true,
}: {
  look: KidLook;
  pose?: Pose;
  expr?: Expr;
  prop?: PropId;
  t: number;
  seed?: number;
  position: [number, number, number];
  rotation?: number;
  scale?: number;
  face?: boolean; // tiny map figures skip the face details
}) => {
  const H = look.height ?? 1;
  const W = look.build ?? 1;
  const legH = 0.9 * H;
  const ph = seed * 1.7;
  const bob = 0.03 * Math.sin(t * 3.2 + ph);
  let armL = 0; // rotation about x (negative = forward/up)
  let armR = 0;
  let armLz = 0;
  let armRz = 0;
  let bodyX = 0;
  let bodyZ = 0;
  let offset: [number, number, number] = [0, bob, 0];
  let groupRotX = 0;
  let legBend = 0;
  let legSwing = 0;
  let headY = 0.08 * Math.sin(t * 0.9 + ph); // idle look-around
  let headX = 0;
  let skin = look.skin;
  let lying = false;

  switch (pose) {
    case "walk":
      legSwing = 0.55 * Math.sin(t * 9 + ph);
      armL = 0.5 * Math.sin(t * 9 + ph);
      armR = -armL;
      offset = [0, Math.abs(Math.sin(t * 9 + ph)) * 0.08, 0];
      break;
    case "deny":
      headY = 0.55 * Math.sin(t * 11 + ph);
      armL = -1.1;
      armR = -1.1;
      armLz = -0.6;
      armRz = 0.6;
      break;
    case "talk":
      armR = -0.5 - 0.45 * Math.abs(Math.sin(t * 4 + ph));
      headX = 0.06 * Math.sin(t * 5 + ph);
      break;
    case "point":
      armR = -1.5;
      break;
    case "carry":
    case "hold":
      armL = -1.2;
      armR = -1.2;
      break;
    case "cheer":
      armL = -2.8 + 0.25 * Math.sin(t * 6 + ph);
      armR = -2.8 + 0.25 * Math.sin(t * 6 + ph + 1);
      offset = [0, Math.abs(Math.sin(t * 5 + ph)) * 0.18, 0];
      headX = -0.15;
      break;
    case "work":
      armR = -0.9 - 0.6 * Math.sin(t * 9 + ph);
      armL = -0.9 - 0.6 * Math.sin(t * 9 + ph + Math.PI);
      bodyX = 0.25;
      headX = 0.2;
      break;
    case "shake":
      offset = [0.025 * Math.sin(t * 40 + ph), 0, 0];
      armL = -0.3;
      armR = -0.3;
      bodyX = 0.15;
      headX = 0.25;
      break;
    case "climb":
      armL = -2.9;
      armR = -2.6 + 0.3 * Math.sin(t * 4);
      headX = -0.3;
      break;
    case "sit":
      legBend = 1;
      offset = [0, -0.45 * H, 0];
      headX = 0.3;
      break;
    case "lie":
    case "sleep":
      groupRotX = -Math.PI / 2;
      offset = [0, 0.25, 1.2 * H];
      armLz = 0.4;
      armRz = -0.4;
      headY = 0;
      lying = true;
      break;
    case "dead":
      groupRotX = -Math.PI / 2;
      offset = [0, 0.25, 1.2 * H];
      armLz = 0.9;
      armRz = -0.9;
      headY = 0.3;
      skin = mix(look.skin, "#9a9a9a", 0.55);
      lying = true;
      break;
    case "sick": {
      // hunched, swaying, greenish skin, hand on belly
      const sway = 0.08 * Math.sin(t * 2.2 + ph);
      bodyX = 0.45;
      bodyZ = sway;
      armL = -0.8;
      armR = -0.6;
      armLz = -0.4;
      headX = 0.35;
      skin = mix(look.skin, "#8fbf6a", 0.45);
      break;
    }
    case "fish": {
      // spear jab / rod cast forward and down
      const jab = Math.max(0, Math.sin(t * 4 + ph));
      armR = -1.0 - 0.6 * jab;
      armL = -0.9 - 0.4 * jab;
      bodyX = 0.3 + 0.15 * jab;
      headX = 0.35;
      break;
    }
    case "chop": {
      // overhead swing with an axe
      const sw = (Math.sin(t * 5 + ph) + 1) / 2;
      armR = -3.0 + 2.2 * sw;
      armL = -3.0 + 2.2 * sw;
      bodyX = 0.35 * sw;
      break;
    }
    case "hammer": {
      const k = Math.abs(Math.sin(t * 7 + ph));
      armR = -2.0 + 1.1 * k;
      armL = -0.9;
      bodyX = 0.3;
      headX = 0.3;
      break;
    }
    case "eat":
      armR = -2.2 - 0.25 * Math.abs(Math.sin(t * 5 + ph));
      armRz = 0.35;
      headX = -0.05;
      break;
    case "fight": {
      // alternating punches, bouncing
      const a = Math.sin(t * 10 + ph);
      armR = a > 0 ? -1.6 : -0.9;
      armL = a > 0 ? -0.9 : -1.6;
      bodyZ = 0.08 * a;
      offset = [0, Math.abs(Math.sin(t * 5 + ph)) * 0.12, 0.08 * a];
      break;
    }
    case "protest": {
      // sign held high, pumping
      const up = Math.abs(Math.sin(t * 4 + ph));
      armR = -2.9 + 0.2 * up;
      armL = -2.4 - 0.4 * up;
      offset = [0, up * 0.12, 0];
      break;
    }
    case "crouch":
      legBend = 0.55;
      offset = [0, -0.3 * H, 0];
      bodyX = 0.55;
      armR = -0.6 - 0.3 * Math.sin(t * 6 + ph);
      armL = -0.5;
      headX = 0.3;
      break;
    case "throw": {
      const k = (t * 1.2 + ph) % 1;
      armR = k < 0.7 ? -2.6 + 0.6 * k : -2.2 + 3.5 * (k - 0.7);
      bodyX = k < 0.7 ? -0.15 : 0.3;
      break;
    }
    default:
      armLz = 0.05 * Math.sin(t * 2 + ph);
  }
  const e = expr ?? exprFor(pose);
  const held = prop ?? propFor(pose);
  const hair = look.hairStyle ?? (look.long ? "long" : "short");
  const torsoW = 0.95 * W;
  const torsoD = 0.5 * Math.min(1.4, W);
  const armX = torsoW / 2 + 0.15;

  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <group position={offset} rotation={[groupRotX, 0, 0]}>
        {/* legs */}
        <group position={[0, legH, 0]} rotation={[legBend * -1.4, 0, 0]}>
          {[-1, 1].map((side) => (
            <group key={side} rotation={[side * -legSwing, 0, 0]}>
              <Box p={[side * 0.25 * W, -legH / 2, 0]} s={[0.38 * Math.min(W, 1.3), legH, 0.4]} c={look.pants} />
              {look.flare ? <Box p={[side * 0.25 * W, -legH + 0.17, 0]} s={[0.56 * Math.min(W, 1.3), 0.34, 0.56]} c={look.pants} /> : null}
              {look.patches && side === 1 ? <Box p={[side * 0.25 * W, -legH * 0.42, 0.21]} s={[0.24, 0.22, 0.02]} c={look.patches} /> : null}
              {look.shoes ? <Box p={[side * 0.25 * W, -legH + 0.06, 0.08]} s={[0.42 * Math.min(W, 1.3), 0.14, 0.56]} c={look.shoes} /> : null}
            </group>
          ))}
        </group>
        <group position={[0, legH, 0]} rotation={[bodyX, 0, bodyZ]}>
          <Box p={[0, 0.45 * H, 0]} s={[torsoW, 0.95 * H, torsoD]} c={look.shirt} />
          {look.pattern === "plaid"
            ? [0.2, 0.5, 0.8].map((y) => <Box key={`h${y}`} p={[0, y * H, torsoD / 2 + 0.005]} s={[torsoW + 0.01, 0.07, 0.02]} c={look.pattern2 ?? "#222"} />)
                .concat([-0.25, 0, 0.25].map((x) => <Box key={`v${x}`} p={[x * torsoW, 0.45 * H, torsoD / 2 + 0.01]} s={[0.07, 0.95 * H, 0.02]} c={look.pattern2 ?? "#222"} />))
                .concat([-0.25, 0, 0.25].map((x) => <Box key={`b${x}`} p={[x * torsoW, 0.45 * H, -torsoD / 2 - 0.01]} s={[0.07, 0.95 * H, 0.02]} c={look.pattern2 ?? "#222"} />))
            : null}
          {look.pattern === "floral"
            ? ([[-0.28, 0.2], [0.22, 0.32], [-0.05, 0.6], [0.3, 0.78], [-0.3, 0.82]] as const).flatMap(([x, y], i) =>
                [1, -1].flatMap((side) => [
                  <Box key={`f${i}${side}`} p={[x * torsoW, y * H, side * (torsoD / 2 + 0.01)]} s={[0.2, 0.2, 0.02]} c={look.pattern2 ?? "#ffffff"} />,
                  <Box key={`c${i}${side}`} p={[x * torsoW, y * H, side * (torsoD / 2 + 0.02)]} s={[0.08, 0.08, 0.02]} c="#ffd23f" />,
                ]))
            : null}
          {look.pattern === "stripes"
            ? [0.12, 0.32, 0.52, 0.72].map((y) => <Box key={y} p={[0, y * H, 0]} s={[torsoW + 0.02, 0.09, torsoD + 0.02]} c={look.pattern2 ?? "#fff"} />)
            : null}
          {look.hood ? (
            <>
              <Box p={[0, 0.25 * H, torsoD / 2 + 0.01]} s={[0.55 * torsoW, 0.22, 0.03]} c={mix(look.shirt, "#000000", 0.25)} />
              <Box p={[-0.12, 0.72 * H, torsoD / 2 + 0.01]} s={[0.04, 0.3, 0.03]} c="#f2f2f2" />
              <Box p={[0.12, 0.72 * H, torsoD / 2 + 0.01]} s={[0.04, 0.3, 0.03]} c="#f2f2f2" />
              <Box p={[0, 0.95 * H + 0.05, -0.32]} s={[0.8, 0.45, 0.3]} c={mix(look.shirt, "#000000", 0.12)} />
            </>
          ) : null}
          {look.collar ? (
            <>
              <Box p={[-0.17, 0.9 * H, torsoD / 2 + 0.02]} s={[0.26, 0.12, 0.04]} c={look.collar} r={0.5} />
              <Box p={[0.17, 0.9 * H, torsoD / 2 + 0.02]} s={[0.26, 0.12, 0.04]} c={look.collar} r={-0.5} />
            </>
          ) : null}
          {look.bag ? (
            <>
              <Box p={[-torsoW / 2 + 0.05, 0.6 * H, torsoD / 2 + 0.02]} s={[0.06, 0.75 * H, 0.03]} c={look.bag} r={-0.35} />
              <Box p={[-torsoW / 2 - 0.12, 0.08 * H, 0.05]} s={[0.12, 0.5, 0.48]} c={look.bag} />
            </>
          ) : null}
          {look.vest ? (
            <>
              <Box p={[-torsoW * 0.27, 0.5 * H, 0]} s={[torsoW * 0.5, 0.82 * H, torsoD + 0.05]} c={look.vest} />
              <Box p={[torsoW * 0.27, 0.5 * H, 0]} s={[torsoW * 0.5, 0.82 * H, torsoD + 0.05]} c={look.vest} />
              {[0.32, 0.6].map((y) => <Box key={y} p={[0, y * H, 0]} s={[torsoW + 0.07, 0.07, torsoD + 0.07]} c="#e8e8e8" />)}
              <Box p={[0, 0.55 * H, torsoD / 2 + 0.035]} s={[0.12, 0.75 * H, 0.02]} c={look.shirt} />
            </>
          ) : null}
          {look.cape ? (
            <>
              <Box p={[0, 0.2 * H, -torsoD / 2 - 0.08]} s={[torsoW + 0.3, 1.5 * H, 0.1]} c={look.cape} />
              <Box p={[0, -0.52 * H, -torsoD / 2 - 0.08]} s={[torsoW + 0.34, 0.14, 0.12]} c="#f4f1ea" />
              <Box p={[0, 0.92 * H, 0]} s={[torsoW + 0.36, 0.16, torsoD + 0.2]} c="#f4f1ea" />
              {[-0.25, 0.05, 0.3].map((x) => <Box key={x} p={[x, 0.92 * H, torsoD / 2 + 0.11]} s={[0.06, 0.08, 0.02]} c="#1b1b1b" />)}
            </>
          ) : null}
          {look.sash ? (
            <>
              {[0, 1, 2, 3, 4].map((i) => <Box key={i} p={[-0.3 + i * 0.15, 0.85 * H - i * 0.15 * H, torsoD / 2 + 0.03]} s={[0.2, 0.2, 0.03]} c={look.sash!} r={0.8} />)}
              <Box p={[0.32, 0.18 * H, torsoD / 2 + 0.05]} s={[0.18, 0.18, 0.03]} c="#ffd23f" r={0.8} />
            </>
          ) : null}
          {look.apron ? (
            <>
              <Box p={[0, 0.25 * H, torsoD / 2 + 0.03]} s={[torsoW * 0.78, 1.0 * H, 0.04]} c={look.apron} />
              <Box p={[0, 0.88 * H, torsoD / 2 + 0.035]} s={[torsoW * 0.5, 0.06, 0.03]} c={look.apron} />
              <Box p={[0, 0.05 * H, torsoD / 2 + 0.06]} s={[torsoW * 0.4, 0.22 * H, 0.02]} c={mix(look.apron, "#000000", 0.2)} />
              <Box p={[0, -0.25 * H, torsoD / 2 + 0.03]} s={[torsoW * 0.78, 0.5 * H, 0.04]} c={look.apron} />
            </>
          ) : null}
          {look.toolbelt ? (
            <>
              <Box p={[0, -0.02 * H, 0]} s={[torsoW + 0.08, 0.14, torsoD + 0.08]} c={look.toolbelt} />
              <Box p={[torsoW / 2 - 0.05, -0.18 * H, torsoD / 2 + 0.04]} s={[0.22, 0.28, 0.1]} c={mix(look.toolbelt, "#000000", 0.2)} />
              <Box p={[torsoW / 2 - 0.05, -0.05 * H, torsoD / 2 + 0.1]} s={[0.05, 0.36, 0.05]} c="#9aa3ad" />
              <Box p={[-torsoW / 2 + 0.08, -0.2 * H, torsoD / 2 + 0.04]} s={[0.14, 0.3, 0.08]} c="#d62828" />
            </>
          ) : null}
          {look.guard ? (
            <>
              <Box p={[0, 0.55 * H, torsoD / 2 + 0.03]} s={[torsoW * 0.85, 0.7 * H, 0.05]} c="#9aa3ad" />
              <Box p={[0, 0.55 * H, torsoD / 2 + 0.06]} s={[0.12, 0.6 * H, 0.03]} c={look.guard} />
            </>
          ) : null}
          {look.patches ? (
            <>
              <Box p={[-0.22 * torsoW, 0.3 * H, torsoD / 2 + 0.015]} s={[0.26, 0.24, 0.02]} c={look.patches} />
              <Box p={[0.26 * torsoW, 0.7 * H, -torsoD / 2 - 0.015]} s={[0.22, 0.2, 0.02]} c={mix(look.patches, "#000000", 0.15)} />
              <Box p={[0.3 * torsoW, 0.2 * H, torsoD / 2 + 0.015]} s={[0.16, 0.03, 0.02]} c="#2b2f36" />
            </>
          ) : null}
          {look.pens ? (
            <>
              <Box p={[torsoW * 0.22, 0.66 * H, torsoD / 2 + 0.03]} s={[0.26, 0.2 * H, 0.03]} c="#f4f6f8" />
              <Box p={[torsoW * 0.22 - 0.06, 0.8 * H, torsoD / 2 + 0.05]} s={[0.05, 0.16 * H, 0.04]} c="#1d4fa0" />
              <Box p={[torsoW * 0.22 + 0.05, 0.8 * H, torsoD / 2 + 0.05]} s={[0.05, 0.16 * H, 0.04]} c="#d62828" />
            </>
          ) : null}
          {look.suit ? (
            <>
              <Box p={[-torsoW * 0.3, 0.42 * H, 0]} s={[torsoW * 0.42 + 0.04, 1.0 * H, torsoD + 0.05]} c={look.suit} />
              <Box p={[torsoW * 0.3, 0.42 * H, 0]} s={[torsoW * 0.42 + 0.04, 1.0 * H, torsoD + 0.05]} c={look.suit} />
              <Box p={[0, 0.42 * H, -torsoD / 2 - 0.02]} s={[torsoW + 0.04, 1.0 * H, 0.04]} c={look.suit} />
              <Box p={[-0.16, 0.74 * H, torsoD / 2 + 0.04]} s={[0.12, 0.36 * H, 0.03]} c={mix(look.suit, "#000000", 0.3)} r={-0.35} />
              <Box p={[0.16, 0.74 * H, torsoD / 2 + 0.04]} s={[0.12, 0.36 * H, 0.03]} c={mix(look.suit, "#000000", 0.3)} r={0.35} />
              <Box p={[-torsoW * 0.3, 0.3 * H, torsoD / 2 + 0.045]} s={[0.2, 0.03, 0.02]} c="#f2f2f2" />
            </>
          ) : null}
          {look.tie ? (
            <>
              <Box p={[0, 0.88 * H, torsoD / 2 + 0.05]} s={[0.16, 0.12, 0.04]} c={look.tie} />
              <Box p={[0, 0.55 * H, torsoD / 2 + 0.05]} s={[0.13, 0.56 * H, 0.03]} c={look.tie} />
              <Box p={[0, 0.25 * H, torsoD / 2 + 0.05]} s={[0.17, 0.12, 0.03]} c={look.tie} r={0.78} />
            </>
          ) : null}
          {look.goldChain ? (
            <>
              <Box p={[-0.17, 0.78 * H, torsoD / 2 + 0.06]} s={[0.07, 0.3 * H, 0.05]} c="#ffcc33" r={0.5} />
              <Box p={[0.17, 0.78 * H, torsoD / 2 + 0.06]} s={[0.07, 0.3 * H, 0.05]} c="#ffcc33" r={-0.5} />
              <Box p={[0, 0.62 * H, torsoD / 2 + 0.07]} s={[0.2, 0.2, 0.05]} c="#ffcc33" />
            </>
          ) : null}
          {look.coat ? (
            <>
              <Box p={[-torsoW * 0.26, 0.28 * H, 0]} s={[torsoW * 0.52 + 0.04, 1.3 * H, torsoD + 0.06]} c="#f4f6f8" />
              <Box p={[torsoW * 0.26, 0.28 * H, 0]} s={[torsoW * 0.52 + 0.04, 1.3 * H, torsoD + 0.06]} c="#f4f6f8" />
              <Box p={[0, 0.62 * H, torsoD / 2 + 0.04]} s={[0.16, 0.62 * H, 0.02]} c={look.shirt} />
              <Box p={[-0.2, 0.25 * H, torsoD / 2 + 0.05]} s={[0.18, 0.14, 0.02]} c="#d4d9de" />
            </>
          ) : null}
          {look.stetho ? (
            <>
              <Box p={[-0.17, 0.72 * H, torsoD / 2 + 0.07]} s={[0.05, 0.4 * H, 0.04]} c="#2b2f36" />
              <Box p={[0.17, 0.72 * H, torsoD / 2 + 0.07]} s={[0.05, 0.4 * H, 0.04]} c="#2b2f36" />
              <Box p={[0, 0.93 * H, torsoD / 2 + 0.07]} s={[0.4, 0.05, 0.04]} c="#2b2f36" />
              <Box p={[0.17, 0.48 * H, torsoD / 2 + 0.09]} s={[0.17, 0.17, 0.05]} c="#c8ced6" />
            </>
          ) : null}
          <group position={[-armX - (look.muscles ? 0.06 : 0), 0.85 * H, 0]} rotation={[armL, 0, armLz]}>
            <Box p={[0, -0.4 * H, 0]} s={[look.muscles ? 0.4 : 0.28, 0.85 * H, look.muscles ? 0.42 : 0.32]} c={skin} />
            {look.muscles ? <Box p={[0, -0.25 * H, 0.12]} s={[0.36, 0.3 * H, 0.3]} c={skin} /> : null}
            {look.coat ? <Box p={[0, -0.28 * H, 0]} s={[0.33, 0.62 * H, 0.37]} c="#f4f6f8" /> : null}
            {look.suit ? <Box p={[0, -0.3 * H, 0]} s={[0.33, 0.66 * H, 0.37]} c={look.suit} /> : null}
          </group>
          <group position={[armX + (look.muscles ? 0.06 : 0), 0.85 * H, 0]} rotation={[armR, 0, armRz]}>
            <Box p={[0, -0.4 * H, 0]} s={[look.muscles ? 0.4 : 0.28, 0.85 * H, look.muscles ? 0.42 : 0.32]} c={skin} />
            {look.muscles ? <Box p={[0, -0.25 * H, 0.12]} s={[0.36, 0.3 * H, 0.3]} c={skin} /> : null}
            {look.coat ? <Box p={[0, -0.28 * H, 0]} s={[0.33, 0.62 * H, 0.37]} c="#f4f6f8" /> : null}
            {look.suit ? <Box p={[0, -0.3 * H, 0]} s={[0.33, 0.66 * H, 0.37]} c={look.suit} /> : null}
            {held ? (
              <group position={[0, -0.85 * H, 0]}>
                <HeldProp id={held} />
              </group>
            ) : null}
          </group>
          {/* head: pivots at the neck so it can nod and shake */}
          <group position={[0, 0.95 * H, 0]} rotation={[headX, headY, 0]}>
            <group position={[0, 0.4, 0]}>
              <Box p={[0, 0, 0]} s={[0.85, 0.85, 0.85]} c={skin} />
              {hair !== "bald" ? <Box p={[0, 0.47, -0.05]} s={[0.92, hair === "curly" ? 0.38 : 0.25, 0.95]} c={look.hair} /> : null}
              {hair !== "bald" ? <Box p={[0, 0.2, -0.43]} s={[0.92, hair === "long" ? 1.1 : 0.5, 0.12]} c={look.hair} /> : null}
              {hair === "long" ? <Box p={[-0.45, -0.15, -0.1]} s={[0.1, 0.9, 0.7]} c={look.hair} /> : null}
              {hair === "long" ? <Box p={[0.45, -0.15, -0.1]} s={[0.1, 0.9, 0.7]} c={look.hair} /> : null}
              {hair === "bun" ? <Box p={[0, 0.65, -0.3]} s={[0.4, 0.35, 0.4]} c={look.hair} /> : null}
              {look.beard ? <Box p={[0, -0.3, 0.38]} s={[0.8, 0.3, 0.14]} c={look.hair} /> : null}
              {look.mustache ? <Box p={[0, -0.12, 0.44]} s={[0.4, 0.08, 0.03]} c={look.hair} /> : null}
              {look.headband ? <Box p={[0, 0.3, 0]} s={[0.9, 0.14, 0.9]} c={look.headband} /> : null}
              {look.shades ? (
                <>
                  <Box p={[-0.2, 0.05, 0.46]} s={[0.3, 0.2, 0.03]} c="#0d0d12" />
                  <Box p={[0.2, 0.05, 0.46]} s={[0.3, 0.2, 0.03]} c="#0d0d12" />
                  <Box p={[0, 0.11, 0.46]} s={[0.72, 0.05, 0.03]} c="#0d0d12" />
                </>
              ) : null}
              {look.sidePart && hair !== "bald" ? (
                <>
                  <Box p={[-0.18, 0.6, 0.02]} s={[0.06, 0.03, 0.9]} c={mix(look.skin, "#000000", 0.1)} />
                  <Box p={[0.15, 0.64, 0.05]} s={[0.6, 0.12, 0.85]} c={look.hair} />
                  <Box p={[0.1, 0.38, 0.43]} s={[0.55, 0.16, 0.06]} c={look.hair} r={-0.15} />
                </>
              ) : null}
              {look.helmet ? (
                <>
                  <Box p={[0, 0.58, 0]} s={[1.0, 0.34, 1.0]} c={look.helmet} />
                  <Box p={[0, 0.43, 0.08]} s={[1.18, 0.07, 1.22]} c={look.helmet} />
                  <Box p={[0, 0.78, 0]} s={[0.22, 0.08, 0.9]} c={mix(look.helmet, "#000000", 0.15)} />
                </>
              ) : null}
              {look.hat ? (
                <>
                  <Box p={[0, 0.52, 0]} s={[1.38, 0.06, 1.38]} c={look.hat} />
                  <Box p={[0, 0.68, -0.02]} s={[0.88, 0.3, 0.88]} c={look.hat} />
                  <Box p={[0, 0.57, -0.02]} s={[0.9, 0.07, 0.9]} c="#8a5a33" />
                </>
              ) : null}
              {look.cap ? (
                <>
                  <Box p={[0, 0.55, -0.02]} s={[0.96, 0.24, 0.96]} c={look.cap} />
                  <Box p={[0, 0.46, 0.6]} s={[0.72, 0.06, 0.42]} c={look.cap} />
                </>
              ) : null}
              {look.crown ? (
                <>
                  <Box p={[0, 0.6, 0]} s={[0.92, 0.22, 0.92]} c={look.crown} />
                  {[-0.36, 0, 0.36].map((x) => <Box key={x} p={[x, 0.8, 0.38]} s={[0.16, 0.24, 0.12]} c={look.crown!} />)}
                  {[-0.36, 0, 0.36].map((x) => <Box key={x} p={[x, 0.8, -0.38]} s={[0.16, 0.24, 0.12]} c={look.crown!} />)}
                  {[-0.38, 0.38].map((x) => <Box key={x} p={[x, 0.8, 0]} s={[0.12, 0.24, 0.16]} c={look.crown!} />)}
                  <Box p={[0, 0.6, 0.47]} s={[0.14, 0.12, 0.03]} c="#e63946" />
                  <Box p={[-0.26, 0.6, 0.47]} s={[0.1, 0.1, 0.03]} c="#2a9d8f" />
                  <Box p={[0.26, 0.6, 0.47]} s={[0.1, 0.1, 0.03]} c="#2a9d8f" />
                </>
              ) : null}
              {look.guard ? (
                <>
                  <Box p={[0, 0.56, 0]} s={[0.98, 0.32, 0.98]} c="#8d969f" />
                  <Box p={[0, 0.42, 0.1]} s={[1.08, 0.07, 1.1]} c="#7d858f" />
                  <Box p={[0, 0.86, -0.05]} s={[0.14, 0.3, 0.9]} c={look.guard} />
                </>
              ) : null}
              {look.mask && pose !== "dead" ? <Box p={[0, -0.18, 0.45]} s={[0.62, 0.28, 0.03]} c="#9fd3ea" /> : null}
              {face ? (
                <Face expr={e} t={t} ph={ph} talking={!lying && (pose === "talk" || pose === "deny" || pose === "point" || pose === "protest")} glasses={look.glasses} dead={pose === "dead"} />
              ) : (
                <>
                  <Box p={[-0.2, 0.05, 0.43]} s={[0.13, 0.16, 0.02]} c="#111111" />
                  <Box p={[0.2, 0.05, 0.43]} s={[0.13, 0.16, 0.02]} c="#111111" />
                </>
              )}
            </group>
          </group>
          {pose === "carry" && !prop ? (
            <>
              <Box p={[-0.2, 0.35, 0.75]} s={[0.25, 0.12, 0.6]} c="#7fb3d5" />
              <Box p={[0.2, 0.4, 0.75]} s={[0.25, 0.12, 0.6]} c="#9cc9e3" />
            </>
          ) : null}
          {pose === "hold" && !prop ? <Box p={[0, 0.5, 0.85]} s={[1.1, 0.18, 0.18]} c="#5b6b3a" /> : null}
        </group>
      </group>
    </group>
  );
};
