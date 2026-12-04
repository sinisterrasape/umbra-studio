// Small hand-drawn pictograms for the stat chips (emoji fonts are not available when rendering).
export type IconName =
  | "fire" | "people" | "vote" | "crown" | "fish" | "plate" | "swap" | "trophy" | "down" | "palm" | "boat"
  | "wave" | "stone" | "radio" | "ruler" | "log" | "warning" | "storm" | "mountain" | "list" | "check"
  | "pencil" | "hand" | "x" | "clock" | "dizzy" | "hide" | "lock"
  | "phone" | "nosignal" | "baby" | "school" | "hammer" | "grave" | "house" | "heart"
  // Exp 005 (v2.3)
  | "coffee" | "drop" | "fever" | "bulb" | "bolt" | "cross" | "bug" | "sleep" | "filter" | "pill" | "exit"
  | "anchor" | "gear" | "stetho" | "button" | "plant" | "torch" | "brick" | "wood"
  // Exp 006
  | "palace" | "shield" | "shell" | "scroll" | "meeting" | "skull" | "well" | "granary"
  // Exp 008 (v2.6): coa (digging stick), volcano, hammock, sword (war), ship (foreign sails), chain (servitude)
  | "coa" | "volcano" | "hammock" | "sword" | "ship" | "chain"
  // Exp 009 (v2.7): money (banknote), bank, card (credit card), voucher (paper IOU), up (rising price), briefcase
  | "money" | "bank" | "card" | "voucher" | "up" | "briefcase" | "book"
  // Exp 010 (v2.8): brain (cerebritos), muscle (flexed arm), bridge, lever, blueprint
  | "brain" | "muscle" | "bridge" | "lever" | "blueprint";

const S = { fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PATHS: Record<IconName, React.ReactNode> = {
  fire: <path {...S} fill="currentColor" d="M16 4c1 5 7 7 7 14a7 7 0 0 1-14 0c0-4 2-6 4-8 0 3 1 4 2 4 0-4-1-7 1-10z" />,
  people: (
    <g {...S}>
      <circle cx="11" cy="11" r="4" />
      <circle cx="22" cy="12" r="3" />
      <path d="M4 26c0-5 3-8 7-8s7 3 7 8M18 25c0-3 2-6 5-6s5 2 5 6" />
    </g>
  ),
  vote: (
    <g {...S}>
      <rect x="5" y="15" width="22" height="12" rx="2" />
      <path d="M10 15V5h12v10M13 10l2 2 4-4" />
    </g>
  ),
  crown: <path {...S} d="M5 24h22M6 21 4 9l7 6 5-9 5 9 7-6-2 12z" />,
  fish: (
    <g {...S}>
      <path d="M4 16c4-6 13-8 20 0-7 8-16 6-20 0zM24 16l5-5v10z" />
      <circle cx="10" cy="15" r="1" fill="currentColor" />
    </g>
  ),
  plate: (
    <g {...S}>
      <circle cx="16" cy="17" r="9" />
      <circle cx="16" cy="17" r="4" />
      <path d="M3 5v8M5 5v8M3 9h2M29 5c-2 0-3 3-3 7h3v14" />
    </g>
  ),
  swap: <path {...S} d="M6 11h19l-5-5M26 21H7l5 5" />,
  trophy: <path {...S} d="M10 5h12v7a6 6 0 0 1-12 0zM10 8H5c0 4 2 6 5 6M22 8h5c0 4-2 6-5 6M16 18v5M11 27h10M13 23h6" />,
  down: <path {...S} d="M4 8l9 9 5-5 10 10M28 15v7h-7" />,
  palm: <path {...S} d="M16 28c0-8 1-14 3-18M19 10c-4-4-10-3-12 0M19 10c3-4 8-4 10-1M19 10c-1 4-5 6-8 6M19 10c2 3 3 6 2 9M4 28h24" />,
  boat: <path {...S} d="M4 20h24l-4 6H8zM15 4v16M15 5l9 12h-9M15 8l-7 9h7" />,
  wave: <path {...S} d="M3 12c3-3 5-3 8 0s5 3 8 0 5-3 8 0M3 20c3-3 5-3 8 0s5 3 8 0 5-3 8 0" />,
  stone: <path {...S} d="M6 24 9 12l8-5 8 6 2 11zM11 17l4 2M17 13l1 5" />,
  radio: (
    <g {...S}>
      <rect x="5" y="12" width="22" height="14" rx="2" />
      <circle cx="12" cy="19" r="3" />
      <path d="M20 17h4M20 21h4M9 12l14-7" />
    </g>
  ),
  ruler: <path {...S} d="M5 27 27 5M5 27V17M5 27h10M10 22l-2-2M14 18l-2-2M18 14l-2-2M22 10l-2-2" />,
  log: (
    <g {...S}>
      <rect x="4" y="11" width="22" height="10" rx="5" />
      <circle cx="26" cy="16" r="4" />
      <path d="M9 14h8M11 18h7" />
    </g>
  ),
  warning: <path {...S} d="M16 4 29 27H3zM16 12v7M16 23v.5" />,
  storm: <path {...S} d="M9 19a6 6 0 0 1 1-12 7 7 0 0 1 13 2 5 5 0 0 1 0 10M15 17l-3 6h5l-3 6" />,
  mountain: <path {...S} d="M3 26 12 10l5 8 3-4 9 12zM12 10l2 5" />,
  list: <path {...S} d="M12 8h15M12 16h15M12 24h15M5 8h1M5 16h1M5 24h1" />,
  check: (
    <g {...S}>
      <rect x="4" y="4" width="24" height="24" rx="5" />
      <path d="M9 16l5 5 9-10" />
    </g>
  ),
  pencil: <path {...S} d="M6 26l2-7L21 6l5 5-13 13zM18 9l5 5M4 28h10" />,
  hand: <path {...S} d="M10 16V7a2 2 0 0 1 4 0v8M14 14V5a2 2 0 0 1 4 0v10M18 14V7a2 2 0 0 1 4 0v11c0 6-3 10-8 10-4 0-6-3-8-6l-2-4a2 2 0 0 1 4-2l2 3" />,
  x: <path {...S} strokeWidth={3.4} d="M8 8l16 16M24 8 8 24" />,
  clock: (
    <g {...S}>
      <circle cx="16" cy="16" r="12" />
      <path d="M16 9v7l-5 4" />
    </g>
  ),
  dizzy: <path {...S} d="M16 16a2 2 0 1 1 3 0 5 5 0 0 1-8 1 7 7 0 0 1 12-5 9 9 0 0 1-3 13 11 11 0 0 1-14-6" />,
  hide: <path {...S} d="M3 16c4-6 9-8 13-8s9 2 13 8c-4 6-9 8-13 8s-9-2-13-8zM5 27 27 5M13 16a3 3 0 0 1 3-3" />,
  phone: (
    <g {...S}>
      <rect x="9" y="3" width="14" height="26" rx="3" />
      <path d="M14 25h4M12 9l8 10M20 9l-8 10" />
    </g>
  ),
  nosignal: <path {...S} d="M5 26v-2M10 26v-6M15 26v-10M20 26V12M25 26V8M4 6l24 22" />,
  baby: (
    <g {...S}>
      <circle cx="16" cy="11" r="6" />
      <path d="M8 28c0-6 3-10 8-10s8 4 8 10M14 11h.5M18 11h.5M16 5c1-2 3-2 3 0" />
    </g>
  ),
  school: <path {...S} d="M3 12 16 6l13 6-13 6zM9 15v7c4 3 10 3 14 0v-7M28 12v8" />,
  hammer: <path {...S} d="M17 15 6 26l-2-2 11-11M13 7l6-3 9 9-3 4-4-4-3 2-4-4z" />,
  grave: <path {...S} d="M9 28V11a7 7 0 0 1 14 0v17M5 28h22M16 12v8M13 15h6" />,
  house: <path {...S} d="M4 15 16 5l12 10M7 13v14h18V13M13 27v-7h6v7" />,
  heart: <path {...S} fill="currentColor" d="M16 27S4 20 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 15-12 15z" />,
  // ---- Exp 005 (v2.3) ----
  coffee: <path {...S} d="M6 12h17v8a7 7 0 0 1-7 7h-3a7 7 0 0 1-7-7zM23 14h2a3 3 0 0 1 0 6h-2M11 4c-1 2 1 3 0 5M16 4c-1 2 1 3 0 5" />,
  drop: <path {...S} d="M16 4c5 7 9 11 9 16a9 9 0 0 1-18 0c0-5 4-9 9-16z" />,
  fever: (
    <g {...S}>
      <path d="M13 19V6a3 3 0 0 1 6 0v13a6 6 0 1 1-6 0z" />
      <circle cx="16" cy="23" r="2.5" fill="currentColor" />
      <path d="M16 21v-9M22 8h4M22 12h3" />
    </g>
  ),
  bulb: <path {...S} d="M11 21c0-3-4-5-4-10a9 9 0 0 1 18 0c0 5-4 7-4 10zM12 25h8M13 29h6M16 21v-6l-2-2M16 15l2-2" />,
  bolt: <path {...S} fill="currentColor" d="M18 3 7 18h8l-2 11 12-16h-8z" />,
  cross: <path {...S} fill="currentColor" d="M12 4h8v8h8v8h-8v8h-8v-8H4v-8h8z" />,
  bug: (
    <g {...S}>
      <ellipse cx="16" cy="18" rx="4" ry="7" />
      <path d="M16 11V6M13 5l3 1 3-1M12 15l-7-4M12 19H4M12 23l-6 4M20 15l7-4M20 19h8M20 23l6 4" />
    </g>
  ),
  sleep: <path {...S} d="M20 5a11 11 0 1 0 7 16A9 9 0 0 1 20 5zM20 9h5l-5 6h5" />,
  filter: <path {...S} d="M4 5h24l-9 11v9l-6 3V16zM8 9h16" />,
  pill: (
    <g {...S}>
      <rect x="4" y="11" width="24" height="10" rx="5" transform="rotate(-35 16 16)" />
      <path d="M12 10l7 11" />
    </g>
  ),
  exit: <path {...S} d="M14 5H6v22h8M12 16h16M23 11l5 5-5 5" />,
  anchor: <path {...S} d="M16 9v19M10 14h12M5 19c0 5 5 9 11 9s11-4 11-9M5 19l3 2M27 19l-3 2M16 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />,
  gear: (
    <g {...S}>
      <circle cx="16" cy="16" r="5" />
      <path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.5 3.5M21.5 21.5 25 25M7 25l3.5-3.5M21.5 10.5 25 7" />
    </g>
  ),
  stetho: <path {...S} d="M8 4v8a6 6 0 0 0 12 0V4M14 18v4a5 5 0 0 0 10 0v-3M24 15a2.5 2.5 0 1 1 0 .1" />,
  button: (
    <g {...S}>
      <rect x="4" y="20" width="24" height="8" rx="2" />
      <path fill="currentColor" d="M9 20v-5a7 4 0 0 1 14 0v5z" />
    </g>
  ),
  plant: <path {...S} d="M16 28V12M16 18c-6 0-9-4-9-9 6 0 9 4 9 9zM16 14c0-5 3-9 9-9 0 5-3 9-9 9zM9 28h14" />,
  torch: <path {...S} d="M13 14h6l-2 14h-2zM16 3c3 4 5 5 5 8a5 5 0 0 1-10 0c0-3 2-4 5-8z" />,
  brick: <path {...S} d="M4 8h24v16H4zM4 16h24M12 8v8M20 16v8M8 24v0" />,
  wood: <path {...S} d="M4 8h24M4 16h24M4 24h24M8 8l-2 16M26 8l-2 16" />,
  lock: (
    <g {...S}>
      <rect x="7" y="14" width="18" height="13" rx="2" />
      <path d="M11 14V10a5 5 0 0 1 10 0v4M16 19v3" />
    </g>
  ),
  // ---- Exp 006 ----
  palace: <path {...S} d="M4 28V14h4v-4h3v4h3V8h4v6h3v-4h3v4h4v14zM14 28v-6h4v6M16 8V3l4 1.5L16 6" />,
  shield: <path {...S} d="M16 4 6 8v7c0 7 5 11 10 13 5-2 10-6 10-13V8zM16 9v14M11 15h10" />,
  shell: <path {...S} d="M4 20c0-8 5-14 12-14s12 6 12 14zM4 20h24M16 6v14M10 8l3 12M22 8l-3 12M12 24h8" />,
  scroll: <path {...S} d="M8 6h16v20H8zM5 6h6M21 26h6M12 11h8M12 15h8M12 19h5" />,
  meeting: (
    <g {...S}>
      <circle cx="16" cy="9" r="3" /><circle cx="7" cy="14" r="2.5" /><circle cx="25" cy="14" r="2.5" />
      <path d="M11 22c0-4 2-7 5-7s5 3 5 7M3 26c0-3 2-6 4-6s4 3 4 6M21 26c0-3 2-6 4-6s4 3 4 6" />
    </g>
  ),
  skull: <path {...S} d="M8 20c-2-2-3-5-3-8a11 11 0 0 1 22 0c0 3-1 6-3 8v5H8zM12 14h1M19 14h1M13 25v-3M16 25v-3M19 25v-3" />,
  well: <path {...S} d="M6 18h20v10H6zM6 22h20M8 18V8M24 18V8M5 8h22M16 8v6M14 14h4v3h-4z" />,
  granary: <path {...S} d="M8 14h16v12H8zM5 15 16 5l11 10M14 26v-6h4v6M8 26l-2 3M24 26l2 3" />,
  coa: <path {...S} d="M9 4 22 27M22 27l1.5 2.5M7 5.5l3.5-2M4 29h24M17 25c2-2 5-2 7 0" />,
  volcano: <path {...S} d="M3 28 12 12h8l9 16zM12 12l2 4 2-3 2 3 2-4M14 9c-1-3 1-5 3-5M18 8c1-2 3-3 5-2" />,
  hammock: <path {...S} d="M4 6v22M28 6v22M4 10c4 10 20 10 24 0M9 15h14" />,
  sword: <path {...S} d="M24 4 10 18M26 6l-2-2M8 16l8 8M9 23l-5 5M12 20l-3 3" />,
  ship: <path {...S} d="M4 22h24l-4 6H8zM16 4v18M16 5l9 13h-9M16 8l-8 10h8" />,
  chain: <path {...S} d="M6 14a5 5 0 0 1 7-7l3 3M26 18a5 5 0 0 1-7 7l-3-3M12 20l8-8" />,
  money: (
    <g {...S}>
      <rect x="3" y="9" width="26" height="14" rx="2" />
      <circle cx="16" cy="16" r="3.5" />
      <path d="M7 13v.5M25 19v.5" />
    </g>
  ),
  bank: <path {...S} d="M4 12 16 5l12 7zM6 12v11M11 12v11M16 12v11M21 12v11M26 12v11M3 27h26M4 24h24" />,
  card: (
    <g {...S}>
      <rect x="3" y="8" width="26" height="17" rx="3" />
      <path d="M3 13h26M7 20h6" />
    </g>
  ),
  voucher: <path {...S} d="M5 7h22v18H5zM9 12h10M9 16h8M21 19a2.5 2.5 0 1 0 0.1 0" />,
  up: <path {...S} d="M4 24l9-9 5 5 10-10M28 17v-7h-7" />,
  briefcase: <path {...S} d="M4 11h24v15H4zM12 11V7h8v4M4 17h24M15 17v3h2v-3" />,
  book: <path {...S} d="M16 8c-3-2-7-3-12-3v19c5 0 9 1 12 3 3-2 7-3 12-3V5c-5 0-9 1-12 3zM16 8v19M8 10h4M8 14h4M20 10h4M20 14h4" />,
  brain: <path {...S} d="M16 6v20M16 6c-2-2-6-2-7 1-3 0-5 3-4 6-2 2-2 5 0 7 0 3 3 5 6 4 1 2 4 3 5 2M16 6c2-2 6-2 7 1 3 0 5 3 4 6 2 2 2 5 0 7 0 3-3 5-6 4-1 2-4 3-5 2M10 13c2 0 3 1 3 3M22 13c-2 0-3 1-3 3M9 20c2-1 4 0 4 2M23 20c-2-1-4 0-4 2" />,
  muscle: <path {...S} d="M5 26c1-6 3-10 6-12l3-6c1-2 4-2 5 0l-1 4-3 3c3-1 7-1 10 2 3 3 3 7 0 9-3 1-6 0-8-1-3 1-8 1-12 1z" />,
  bridge: <path {...S} d="M3 14h26M3 20h26M5 14v10M27 14v10M3 14l7-6 6 6 6-6 7 6M10 8v6M22 8v6M10 20v4M22 20v4" />,
  lever: <path {...S} d="M3 22l26-8M13 22l3-6 3 6zM24 9a3 3 0 1 0 0.1 0M6 17v-5M4 14l2-2 2 2" />,
  blueprint: (
    <g {...S}>
      <rect x="4" y="6" width="24" height="20" rx="2" />
      <path d="M8 21h16M8 21l4-8 4 8 4-8 4 8M8 13h16" />
    </g>
  ),
};

export const Icon = ({ name, size = 34, color = "white" }: { name: IconName; size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" style={{ color, display: "block" }}>
    {PATHS[name]}
  </svg>
);
