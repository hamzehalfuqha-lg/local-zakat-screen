import type { NeedCategory } from "@workspace/api-client-react";

/*
 * Warm flat illustrations. Objects and places only, never people.
 * Shared palette: deep teal, gold, cream, terracotta, sage.
 */
const T = "#2f7a4b"; // LaunchGood green
const T2 = "#62a87a";
const G = "#f28c28"; // orange
const G2 = "#ffc68c";
const C = "#f4f5f2"; // light grey
const R = "#e2603f"; // terracotta
const S = "#a9d6b6"; // sage
const D = "#1f2622"; // ink

type P = { className?: string; style?: React.CSSProperties };

function Base({ children, className, style }: P & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 200 150" className={className} style={style} aria-hidden>
      <ellipse cx="100" cy="136" rx="82" ry="9" fill={G2} opacity=".35" />
      {children}
    </svg>
  );
}

export function RentArt(p: P) {
  return (
    <Base {...p}>
      <circle cx="152" cy="34" r="16" fill={G2} />
      <path d="M40 72 100 28l60 44v62H40Z" fill={C} />
      <path d="M30 76 100 22l70 54" fill="none" stroke={R} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="128" y="36" width="12" height="24" fill={R} />
      <rect x="86" y="92" width="28" height="42" rx="3" fill={T} />
      <circle cx="108" cy="114" r="2.4" fill={G2} />
      <rect x="52" y="86" width="22" height="20" rx="2" fill={G2} />
      <path d="M63 86v20M52 96h22" stroke={C} strokeWidth="2.5" />
      <rect x="126" y="86" width="22" height="20" rx="2" fill={G2} />
      <path d="M137 86v20M126 96h22" stroke={C} strokeWidth="2.5" />
      <path d="M22 134c4-14 14-14 16 0M160 134c3-12 13-14 18 0" fill={S} />
    </Base>
  );
}

export function UtilitiesArt(p: P) {
  return (
    <Base {...p}>
      <rect x="34" y="52" width="92" height="78" rx="8" fill={C} stroke={T} strokeWidth="4" />
      {[48, 62, 76, 90, 104].map((x) => <rect key={x} x={x} y="62" width="8" height="58" rx="4" fill={T2} />)}
      <path d="M40 48c-4-10 6-14 2-24M62 46c-4-10 6-14 2-24M84 48c-4-10 6-14 2-24" fill="none" stroke={G} strokeWidth="3.5" strokeLinecap="round" opacity=".8" />
      <path d="M150 128c-16 0-22-14-16-28 4-9 12-12 10-24 12 6 20 18 18 32 6-2 8-8 8-12 6 10 6 32-20 32Z" fill={R} />
      <path d="M152 128c-7 0-10-6-7-12 2-5 7-6 6-12 6 4 9 9 8 15 4 0 5-3 5-5 2 6 0 14-12 14Z" fill={G2} />
    </Base>
  );
}

export function FoodArt(p: P) {
  return (
    <Base {...p}>
      <path d="M58 30c10 0 14 8 10 18" fill="none" stroke={S} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="74" cy="32" rx="10" ry="5" fill={S} transform="rotate(-25 74 32)" />
      <circle cx="122" cy="44" r="14" fill={R} />
      <path d="M122 30c0-6 4-8 6-8" stroke={T} strokeWidth="3" fill="none" />
      <ellipse cx="88" cy="50" rx="18" ry="11" fill={G2} />
      <path d="M38 62h124l-12 66a8 8 0 0 1-8 6H58a8 8 0 0 1-8-6Z" fill={G} />
      <path d="M48 76h104M52 94h96M56 112h88" stroke={C} strokeWidth="3" opacity=".55" />
      <path d="M78 62 70 134M100 62v72M122 62l8 72" stroke={C} strokeWidth="3" opacity=".55" />
      <rect x="32" y="56" width="136" height="12" rx="6" fill={T} />
    </Base>
  );
}

export function MedicalArt(p: P) {
  return (
    <Base {...p}>
      <rect x="40" y="48" width="96" height="80" rx="12" fill={T} />
      <path d="M72 48V38a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v10" fill="none" stroke={D} strokeWidth="6" />
      <rect x="76" y="66" width="24" height="46" rx="3" fill={C} />
      <rect x="65" y="77" width="46" height="24" rx="3" fill={C} />
      <rect x="138" y="70" width="22" height="58" rx="8" fill={G2} />
      <rect x="138" y="70" width="22" height="22" rx="8" fill={R} />
      <rect x="135" y="62" width="28" height="12" rx="3" fill={D} />
      <circle cx="160" cy="40" r="9" fill={S} />
      <rect x="152" y="38" width="16" height="4" rx="2" fill={C} />
    </Base>
  );
}

export function TransportArt(p: P) {
  return (
    <Base {...p}>
      <path d="M8 134h184" stroke={T2} strokeWidth="2" strokeDasharray="10 8" opacity=".5" />
      <path d="M30 98c0-8 6-12 14-14l18-24c4-5 9-8 16-8h44c7 0 12 3 16 8l16 24c10 2 16 6 16 14v16a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6Z" fill={R} />
      <path d="M70 62h24v22H56Zm32 0h20c3 0 6 2 8 4l12 18h-40Z" fill={C} />
      <rect x="34" y="96" width="14" height="7" rx="3" fill={G2} />
      <rect x="152" y="96" width="14" height="7" rx="3" fill={G2} />
      <circle cx="64" cy="118" r="15" fill={D} /><circle cx="64" cy="118" r="6" fill={C} />
      <circle cx="138" cy="118" r="15" fill={D} /><circle cx="138" cy="118" r="6" fill={C} />
    </Base>
  );
}

export function SchoolArt(p: P) {
  return (
    <Base {...p}>
      <path d="M58 56c0-20 12-30 32-30h20c20 0 32 10 32 30v68a10 10 0 0 1-10 10H68a10 10 0 0 1-10-10Z" fill={T} />
      <path d="M84 26v-6a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v6" fill="none" stroke={D} strokeWidth="5" />
      <rect x="70" y="80" width="60" height="38" rx="6" fill={T2} />
      <rect x="92" y="76" width="16" height="10" rx="2" fill={G2} />
      <path d="M58 70h84" stroke={D} strokeWidth="3" opacity=".4" />
      <g transform="rotate(-18 160 104)"><rect x="154" y="62" width="11" height="64" rx="2" fill={G} /><path d="m154 126 5.5 12 5.5-12Z" fill={C} /><rect x="154" y="62" width="11" height="8" fill={R} /></g>
      <rect x="22" y="112" width="40" height="10" rx="2" fill={R} />
      <rect x="26" y="102" width="36" height="10" rx="2" fill={S} />
      <rect x="20" y="122" width="44" height="10" rx="2" fill={G2} />
    </Base>
  );
}

export function NewcomersArt(p: P) {
  return (
    <Base {...p}>
      <circle cx="146" cy="42" r="22" fill={G2} />
      <path d="M134 42h24M146 22v40M137 30c6 8 6 16 0 24M155 30c-6 8-6 16 0 24" fill="none" stroke={C} strokeWidth="2.5" />
      <rect x="44" y="60" width="72" height="70" rx="10" fill={R} />
      <path d="M66 60V48a6 6 0 0 1 6-6h16a6 6 0 0 1 6 6v12" fill="none" stroke={D} strokeWidth="6" />
      <path d="M44 84h72" stroke={D} strokeWidth="4" opacity=".25" />
      <rect x="72" y="78" width="16" height="12" rx="2" fill={G2} />
      <circle cx="58" cy="132" r="5" fill={D} /><circle cx="102" cy="132" r="5" fill={D} />
      <path d="M126 134v-38c0-6 4-10 10-10h12" fill="none" stroke={T} strokeWidth="5" strokeLinecap="round" />
      <path d="M140 76h24l6 6-6 6h-24Z" fill={T} />
    </Base>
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

/** Empty state: a quiet street lamp and bench at dusk. */
export function EmptyArt(p: P) {
  return (
    <Base {...p}>
      <circle cx="150" cy="36" r="14" fill={G2} />
      <circle cx="144" cy="32" r="12" fill={C} />
      <rect x="54" y="40" width="6" height="94" rx="3" fill={T} />
      <path d="M44 40h26l-5-14H49Z" fill={D} />
      <circle cx="57" cy="44" r="7" fill={G2} />
      <rect x="86" y="100" width="76" height="8" rx="3" fill={R} />
      <rect x="86" y="88" width="76" height="7" rx="3" fill={R} opacity=".8" />
      <path d="M92 108v26M156 108v26" stroke={D} strokeWidth="5" strokeLinecap="round" />
      <path d="M170 134c2-12 12-14 16 0" fill={S} />
    </Base>
  );
}

/** Celebration: a lit lantern with stars. */
export function CelebrateArt(p: P) {
  return (
    <Base {...p}>
      {[[40, 40], [160, 30], [150, 92], [48, 100], [100, 14]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y! - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z`} fill={G} />
      ))}
      <path d="M100 18v14" stroke={D} strokeWidth="3" />
      <circle cx="100" cy="16" r="5" fill="none" stroke={D} strokeWidth="3" />
      <path d="M82 40h36l-4-8H86Z" fill={T} />
      <path d="M80 42h40c4 20 4 52 0 72H80c-4-20-4-52 0-72Z" fill={G} />
      <path d="M90 46h20c3 18 3 46 0 64H90c-3-18-3-46 0-64Z" fill={G2} />
      <ellipse cx="100" cy="82" rx="6" ry="12" fill={C} />
      <path d="M78 114h44l-6 10H84Z" fill={T} />
    </Base>
  );
}

/** Dashboard: a small bar chart on a clipboard. */
export function DashboardArt(p: P) {
  return (
    <Base {...p}>
      <rect x="44" y="22" width="112" height="112" rx="10" fill={C} stroke={T} strokeWidth="4" />
      <rect x="78" y="16" width="44" height="14" rx="4" fill={T} />
      <rect x="64" y="94" width="14" height="24" rx="2" fill={S} />
      <rect x="86" y="76" width="14" height="42" rx="2" fill={G} />
      <rect x="108" y="60" width="14" height="58" rx="2" fill={R} />
      <rect x="130" y="46" width="14" height="72" rx="2" fill={T2} />
      <path d="M60 118h90" stroke={D} strokeWidth="3" />
    </Base>
  );
}

/** Small zakat mark: a coin with a crescent. */
export function ZakatIcon({ size }: { size: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className="shrink-0">
      <circle cx="12" cy="12" r="11" fill={G} />
      <circle cx="12" cy="12" r="8.4" fill="none" stroke={G2} strokeWidth="1.2" />
      <path d="M14.6 7.2a5.2 5.2 0 1 0 0 9.6 4.2 4.2 0 1 1 0-9.6Z" fill={C} />
    </svg>
  );
}
