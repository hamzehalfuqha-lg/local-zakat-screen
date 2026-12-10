import { useId } from "react";
import type { NeedCategory } from "@workspace/api-client-react";

/*
 * Islamic tile illustrations: each one is a pointed arch (mihrab) filled with an
 * eight-point star lattice, with a simple line drawing of the need in the middle.
 * Objects and places only, never people.
 */
const IVORY = "#fbf6ea";
const GOLD = "#e6b85c";
const GOLD_D = "#c89434";

type P = { className?: string; style?: React.CSSProperties };

/** Eight-point star (two overlapping squares) as a polygon. */
function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  const ri = r * 0.765;
  for (let k = 0; k < 16; k++) {
    const a = (Math.PI / 8) * k - Math.PI / 2;
    const rr = k % 2 === 0 ? r : ri;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

const ARCH = "M8 148V70C8 40 32 22 60 6c28 16 52 34 52 64v78Z";
const ARCH_IN = "M15 141V71c0-26 21-42 45-56.5C84 29 105 45 105 71v70Z";

/** The arch tile. `tone` is the tile colour; children are drawn in ivory/gold on top. */
function Tile({ tone, children, className, style }: P & { tone: string; children: React.ReactNode }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 120 152" className={className} style={style} aria-hidden>
      <defs>
        <pattern id={`lat${id}`} width="20" height="20" patternUnits="userSpaceOnUse" x="0" y="2">
          <polygon points={star(10, 10, 7)} fill="none" stroke={IVORY} strokeWidth=".8" />
          <polygon points={star(0, 0, 7)} fill="none" stroke={IVORY} strokeWidth=".8" />
          <polygon points={star(20, 0, 7)} fill="none" stroke={IVORY} strokeWidth=".8" />
          <polygon points={star(0, 20, 7)} fill="none" stroke={IVORY} strokeWidth=".8" />
          <polygon points={star(20, 20, 7)} fill="none" stroke={IVORY} strokeWidth=".8" />
          <circle cx="10" cy="10" r="1.4" fill={IVORY} />
        </pattern>
        <radialGradient id={`glow${id}`} cx="50%" cy="62%" r="55%">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`clip${id}`}><path d={ARCH} /></clipPath>
      </defs>
      <path d={ARCH} fill={tone} />
      <g clipPath={`url(#clip${id})`}>
        <rect width="120" height="152" fill={`url(#lat${id})`} opacity=".16" />
        <rect width="120" height="152" fill={`url(#glow${id})`} />
      </g>
      <path d={ARCH_IN} fill="none" stroke={GOLD} strokeWidth="1.6" />
      <polygon points={star(60, 30, 6.5)} fill={GOLD} />
      <polygon points={star(60, 30, 2.6)} fill={tone} />
      <path d="M8 148h104" stroke={GOLD_D} strokeWidth="3" />
      <g fill="none" stroke={IVORY} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">{children}</g>
    </svg>
  );
}

export function RentArt(p: P) {
  return (
    <Tile tone="#1e5b45" {...p}>
      <path d="M32 98 60 72l28 26" />
      <path d="M38 93v35h44V93" />
      <path d="M53 128v-15a7 7 0 0 1 14 0v15" stroke={GOLD} />
      <path d="M44 101h7M69 101h7" />
    </Tile>
  );
}

export function UtilitiesArt(p: P) {
  return (
    <Tile tone="#a3452d" {...p}>
      <rect x="34" y="96" width="52" height="30" rx="5" />
      <path d="M45 102v18M55 102v18M65 102v18M75 102v18" strokeWidth="2.6" />
      <path d="M60 89c-9 0-12-8-8-15 2-4 5-6 4-12 6 3 10 9 9 15 3-1 4-4 4-6 3 5 2 18-9 18Z" stroke={GOLD} fill={GOLD} fillOpacity=".25" />
    </Tile>
  );
}

export function FoodArt(p: P) {
  return (
    <Tile tone="#a8701c" {...p}>
      <path d="M30 104h60c0 14-12 24-30 24s-30-10-30-24Z" />
      <path d="M52 128h16" />
      <ellipse cx="48" cy="97" rx="6" ry="4" stroke={GOLD} fill={GOLD} fillOpacity=".3" />
      <ellipse cx="62" cy="95" rx="6" ry="4" stroke={GOLD} fill={GOLD} fillOpacity=".3" />
      <ellipse cx="74" cy="98" rx="5.5" ry="3.6" stroke={GOLD} fill={GOLD} fillOpacity=".3" />
      <path d="M50 82c-3-4 3-6 0-10M62 80c-3-4 3-6 0-10M72 82c-3-4 3-6 0-10" strokeWidth="2.4" opacity=".75" />
    </Tile>
  );
}

export function MedicalArt(p: P) {
  return (
    <Tile tone="#2a4f86" {...p}>
      <rect x="34" y="88" width="52" height="38" rx="6" />
      <path d="M50 88v-6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v6" />
      <path d="M60 97v20M50 107h20" stroke={GOLD} strokeWidth="4" />
    </Tile>
  );
}

export function TransportArt(p: P) {
  return (
    <Tile tone="#1d6a70" {...p}>
      <path d="M28 116v-10c0-4 3-6 7-7l9-13c2-3 5-4 8-4h18c3 0 6 1 8 4l8 13c4 1 6 3 6 7v10Z" />
      <path d="M50 99l5-9h10l5 9Z" stroke={GOLD} strokeWidth="2.6" />
      <circle cx="44" cy="118" r="7" fill="#1d6a70" />
      <circle cx="78" cy="118" r="7" fill="#1d6a70" />
    </Tile>
  );
}

export function SchoolArt(p: P) {
  return (
    <Tile tone="#3a3d84" {...p}>
      <path d="M60 96c-9-6-19-7-28-5v32c9-2 19-1 28 5 9-6 19-7 28-5V91c-9-2-19-1-28 5Z" />
      <path d="M60 96v32" />
      <path d="M40 101c5-1 10 0 13 2M40 110c5-1 10 0 13 2M67 103c3-2 8-3 13-2M67 112c3-2 8-3 13-2" strokeWidth="2" stroke={GOLD} />
    </Tile>
  );
}

export function NewcomersArt(p: P) {
  return (
    <Tile tone="#743a58" {...p}>
      <rect x="36" y="94" width="48" height="32" rx="5" />
      <path d="M50 94v-7a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v7" />
      <path d="M36 106h48" strokeWidth="2.4" />
      <polygon points={star(60, 106, 5.5)} fill={GOLD} stroke="none" />
    </Tile>
  );
}

const MAP: Record<NeedCategory, (p: P) => React.ReactElement> = {
  rent: RentArt, utilities: UtilitiesArt, food: FoodArt, medical: MedicalArt,
  transport: TransportArt, school: SchoolArt, newcomers: NewcomersArt,
};

export function CategoryArt({ category, ...p }: P & { category: NeedCategory }) {
  const A = MAP[category] ?? RentArt;
  return <A {...p} />;
}

/** Empty state: a quiet night arch with a crescent moon. */
export function EmptyArt(p: P) {
  return (
    <Tile tone="#22344f" {...p}>
      <path d="M70 76a20 20 0 1 0 8 30 16 16 0 1 1-8-30Z" stroke={GOLD} fill={GOLD} fillOpacity=".25" />
      <polygon points={star(42, 86, 3)} fill={IVORY} stroke="none" />
      <polygon points={star(84, 120, 2.6)} fill={IVORY} stroke="none" />
    </Tile>
  );
}

/** Celebration: a hanging lantern (fanous). */
export function CelebrateArt(p: P) {
  return (
    <Tile tone="#1e5b45" {...p}>
      <path d="M60 37v28" strokeWidth="2" stroke={GOLD} />
      <path d="M52 72h16l-3-7H55Z" stroke={GOLD} fill={GOLD} />
      <path d="M50 74h20c4 12 4 30 0 42H50c-4-12-4-30 0-42Z" stroke={GOLD} fill={GOLD} fillOpacity=".3" />
      <path d="M60 78v34M54 76c-2 12-2 26 0 38M66 76c2 12 2 26 0 38" strokeWidth="1.6" stroke={GOLD} />
      <path d="M50 118h20l-4 6H54Z" stroke={GOLD} fill={GOLD} />
      <polygon points={star(34, 88, 3.4)} fill={IVORY} stroke="none" />
      <polygon points={star(86, 100, 3.4)} fill={IVORY} stroke="none" />
    </Tile>
  );
}

/** Dashboard: a small bar chart. */
export function DashboardArt(p: P) {
  return (
    <Tile tone="#1e5b45" {...p}>
      <path d="M34 126h52" />
      <path d="M42 120v-12M54 120v-22M66 120v-30M78 120v-40" stroke={GOLD} strokeWidth="5" />
    </Tile>
  );
}
