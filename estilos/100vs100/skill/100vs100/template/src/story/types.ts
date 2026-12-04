import type { IconName } from "../hud/Icons";

export type IslandKey = "A" | "B"; // A = 100 primeros, B = 100 últimos
export type View = "both" | "A" | "B" | "A-camp" | "B-beach" | "B-hill" | "A-meet" | "B-camp" | "sky";
export type Weather = "sun" | "dusk" | "storm" | "night" | "ash"; // ash (v2.6): lluvia de ceniza gris de un volcán
// build = the goal under construction (ship, tower, city… see GOAL in config.ts) · field = open ground for any action
export type SetId = "fire" | "beach" | "meeting" | "hut" | "board" | "checklist" | "ship" | "cliff" | "build" | "field"
  // more corners of the island
  | "jungle" | "river" | "cave" | "lookout" | "village" | "garden" | "rocks" | "wreck" | "classroom" | "kitchen"
  // town sets (Exp 005): clinic, pier, workshop, town street, stone quarry, water-wheel power plant
  | "clinic" | "dock" | "workshop" | "street" | "quarry" | "powerhouse"
  // Exp 006: king's palace courtyard (hull = how built the palace is) and open-air assembly with ballot box
  | "palace" | "assembly"
  // Exp 007 (v2.5): market stalls, flooded rice paddy, tent camp, goat pasture
  | "market" | "paddy" | "camp" | "pasture"
  // Exp 009 (v2.7): bank hall (counter with bars, vault door, money sacks)
  | "bank"
  // Exp 010 (v2.8): gorge with a bridge across it (hull = planks laid, broken = collapsed; A = truss, B = logs and rope)
  | "gorge";
export type TimeOfDay = "day" | "dusk" | "night";
export type Pose =
  | "stand" | "talk" | "point" | "carry" | "lie" | "sit" | "work" | "shake" | "climb" | "cheer" | "hold" | "walk" | "deny"
  // actions to show exactly what the narrator says
  | "fish" | "chop" | "hammer" | "eat" | "fight" | "protest" | "sick" | "dead" | "sleep" | "crouch" | "throw";
// objects a character holds in the right hand (see three/props.tsx)
export type PropId =
  | "coconut" | "spear" | "axe" | "hammer" | "fish" | "torch" | "sign" | "book" | "rod" | "basket" | "log"
  | "stone" | "bowl" | "shovel" | "flag" | "saw" | "plank" | "baby" | "bottle" | "seed" | "phone" | "charger"
  | "mug" | "rope" | "flask" | "wrench" | "cable" | "stetho" | "thermo" | "clipboard" | "pot"
  // Exp 006
  | "ballot" | "scroll" | "shell" | "fan" | "whip"
  // Exp 007: hoe, shepherd crook, copper coil (dynamo), chalk, bag of coffee beans, fishing hook line
  | "hoe" | "crook" | "coil" | "chalk" | "beans" | "hook"
  // Exp 008 (v2.6): coa (digging stick with a sharpened tip), breadfruit
  | "coa" | "bread"
  // Exp 009 (v2.7): briefcase, wad of dollar bills, black credit card, big gold watch, paper IOU (vale) with a stamp, painted shell coin
  | "briefcase" | "cash" | "card" | "watch" | "voucher" | "coin"
  // Exp 010 (v2.8): unrolled blueprint, stone dumbbell
  | "blueprint" | "dumbbell";
// objects placed on the ground of a close-up set (see three/props.tsx)
export type SceneObjId =
  | "grave" | "tent" | "crate" | "fishpile" | "cocopile" | "woodpile" | "rockpile" | "campfire" | "well" | "crop"
  | "banner" | "cradle" | "bed" | "table" | "tower" | "house" | "wall" | "flagpole" | "barrel" | "boat" | "phone" | "palm"
  // Exp 005
  | "lamp" | "lampOff" | "pole" | "poleDown" | "stove" | "latrine" | "antenna" | "filter" | "fusebox" | "rubble"
  | "stonehouse" | "woodhut" | "herbs" | "jars" | "coffeepot" | "blocks" | "stakes" | "pipe" | "generator" | "sickbed" | "alarm" | "crossflag"
  // Exp 006
  | "ballotbox" | "throne" | "granary" | "podium" | "canoe" | "shellpile" | "quarantine"
  // Exp 007
  | "goat" | "wheelbarrow" | "pulley" | "brickmold" | "bricks" | "stall" | "dynamo" | "noria" | "rice" | "chalkpc" | "rulesboard" | "supplies" | "window"
  // Exp 008 (v2.6): coa leaning on a wall, relic (the coa hung on a wall with a red cloth), yuca pile, breadfruit pile,
  //   empty hammock between two posts, foreign fort (palisade + flag), dead/withered tree, sacks of grain, ash heap
  | "coa" | "relic" | "yucapile" | "breadpile" | "hammock" | "fort" | "deadtree" | "sacks" | "ashpile"
  // Exp 009 (v2.7): stacks of cash, campfire burning banknotes, open briefcase full of bills, safe, bank counter,
  //   pile of IOUs (vales), bowl of painted shell coins, price board, «SE VENDE» sign
  | "cashpile" | "cashfire" | "cashcase" | "safe" | "bankdesk" | "voucherpile" | "coinbowl" | "pricesign" | "salesign"
  // Exp 010 (v2.8): 200 kg boulder, lever on a fulcrum lifting a boulder, drafting table with a blueprint, rack of stone
  //   weights with a bench, stretch of sea wall, fish trap (nasa), rolled blueprint on the ground
  | "boulder" | "lever" | "drafttable" | "weightrack" | "seawall" | "fishtrap" | "blueprint"
  // Exp 011 (v2.9): solar panel with a phone charging · the same panel knocked over by the storm
  | "solar" | "solarDown";
export type SceneProp = { id: SceneObjId; x: number; z: number; rot?: number; s?: number; text?: string };
// any key of CAST in cast.ts (as many named characters as the story needs)
export type CharId = string;
export type Mood = "normal" | "tense" | "calm" | "triumph";
export type LabelColor = "A" | "B" | "red" | "yellow" | "white";

export type Expr = "neutral" | "happy" | "sad" | "angry" | "surprised";
// prop = object in the hand · sign = text on a protest sign · size = scale (babies ≈ 0.55)
// hammock (v2.6): with pose lie/sleep, the character lies in a hammock hung between two posts
export type CastRef = { id: CharId; pose?: Pose; tag?: string; expr?: Expr; prop?: PropId; sign?: string; size?: number; hammock?: boolean };

// campPose: what the crowd gathered at the camp of the island in view is doing
// finish = fireworks over that island's finished goal (tower, city…); sail = only when the goal is a ship
// arrive = the yearly boat of newcomers sails into that island's lagoon
export type MapScene = { kind: "map"; view: View; weather?: Weather; sail?: IslandKey[]; campPose?: Pose; finish?: IslandKey; arrive?: IslandKey[] };
export type SetScene = {
  kind: "set";
  set: SetId;
  island: IslandKey;
  time?: TimeOfDay;
  cast: CastRef[];
  crowd?: number;
  hull?: number; // ship set: 0..1 how built the hull is
  rotten?: boolean; // ship set: highlight the rotten rudder
  broken?: boolean; // ship set: cracked hull
  props?: SceneProp[]; // objects on the ground: graves, piles, tents, banners…
  dirty?: boolean; // river/powerhouse/dock: green, murky water
  ruined?: boolean; // street: houses knocked down by the storm
  lit?: boolean; // street/dock/powerhouse/clinic: street lights on
  flooded?: boolean; // paddy: flooded by the storm (v2.5)
  stone?: boolean; // street/village: stone houses (default: stone on A, wood on B)
  // v2.6 (Exp 008): blight = plague on the trees (yellow/brown leaves, rotten fruit) · ash = volcanic ash (everything green turns grey)
  //   dry = drought (grass turns straw-coloured)
  blight?: boolean;
  ash?: boolean;
  dry?: boolean;
  crowdPose?: Pose; // v2.6: what all the extras of the set are doing (sleep, sit, work, eat, cheer, protest…)
};
export type CardScene = { kind: "card"; title: string; sub?: string; tone?: "dark" | "red" | "gold" };
export type ChartScene = { kind: "chart" };
export type SweepScene = { kind: "sweep"; reveal: [number, number]; showResult?: boolean };
export type PopupScene = { kind: "popup" };
export type Scene = MapScene | SetScene | CardScene | ChartScene | SweepScene | PopupScene;

export type BoardSpec = {
  mode: "rank" | "check";
  crossed?: boolean; // red cross over the last name
  ikerLast?: boolean; // Íker sits at position 100
  removing?: boolean; // the numbers are being torn off
};

// Small animated stat token ("🔥 FOGATAS: 0") that backs up what the narrator says
export type Chip = { icon: IconName; text: string; color?: LabelColor };
// Character card shown when the narrator introduces someone
// stats (Exp 006): up to 3 score bars 0–100 shown on the card, e.g. [["CAPACIDAD", 92], ["AMBICIÓN", 9]]
export type Ficha = { id: CharId; line1: string; line2?: string; stats?: [string, number][] };

// Animated pictogram that acts out what the narrator says
// Exp 005: buttons (secret buttons; names = labels, count = [pressed before, pressed after]) · score (year scoreboard from sim)
//   arrivals (count = [stay, leave]) · counter (fxTitle + fxIcon + count [from, to]) · bars (fxTitle, names [A, B], count [a, b])
//   filter (water filter layers) · fuse (smoking fuse, then light) · quiz (fxTitle, names = options, count = [answer index] or none)
export type FxKind = "dinner" | "fish3" | "raft" | "tide" | "fishLost" | "deadPhone" | "babyNames" | "school" | "workers"
  | "buttons" | "score" | "arrivals" | "counter" | "bars" | "filter" | "fuse" | "quiz"
  // Exp 006: ration (two plates, count = [left, right] portions) · vote (ballot box + tally; names = candidates, count = votes)
  //   compare (two lives side by side: names = [left text, right text], fxTitle) · palaceShip (palace vs ship size; count = [palace, ship] worker-weeks)
  | "ration" | "vote" | "compare" | "palaceShip"
  // Exp 007 (v2.5): checks (the 10 town boxes of both islands, read from checksAt in sim.ts; names = boxes to flash)
  //   sequence (names appear one after another with arrows) · power (two light meters with the 75 % goal line, count = [A, B])
  | "checks" | "sequence" | "power"
  // Exp 008 (v2.6): work = how hard people work, gauges 0-100 with the "normal = 100" mark (names = up to 3 labels, count = values;
  //   fxSide colours a single gauge; more than 2 values: pass `works`)
  | "work"
  // Exp 009 (v2.7): cheque = a big cheque (names = [payee, concept, red stamp?], count = [amount in $])
  | "cheque";
// Effect drawn on a character in a close-up
export type Mark = { id: CharId; kind: "injury" | "tremble" | "dizzy" | "angry" };

export type Beat = {
  text: string; // narration; *words* are highlighted in the subtitles
  hold?: number; // minimum seconds on screen
  week: number; // simulation week shown on the counter
  mood?: Mood;
  scene: Scene;
  label?: { text: string; color: LabelColor };
  stamp?: string;
  progress?: boolean;
  board?: BoardSpec;
  chips?: Chip[];
  ficha?: Ficha;
  fx?: FxKind;
  // babyNames: names that pop up in cradles · workers: [from, to] counter
  names?: string[];
  fxSide?: "A" | "B";
  count?: [number, number] | [number];
  works?: number[]; // v2.6: values of the "work" panel when there are 3 gauges
  fxTitle?: string;
  fxIcon?: IconName;
  mark?: Mark;
};
