/**
 * Small symbolic line drawings for the system map (/demo/flow).
 * Teal ink for the product, gold thread for what passes between parts. No people are drawn.
 */
const T = "hsl(186 52% 22%)";
const G = "hsl(40 70% 50%)";
const L = "hsl(40 38% 90%)";
const C = "hsl(42 45% 98%)";
const sw = { stroke: T, strokeWidth: 2, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A tiny QR-like block: three finder squares and a few dots. */
function Qr({ x, y, s }: { x: number; y: number; s: number }) {
  const f = s * 0.32;
  return (
    <g>
      <rect x={x} y={y} width={s} height={s} rx={1.5} fill={C} stroke={T} strokeWidth={1.2} />
      {[[0, 0], [s - f, 0], [0, s - f]].map(([dx, dy], i) => (
        <rect key={i} x={x + dx! + 1.5} y={y + dy! + 1.5} width={f - 2} height={f - 2} fill={T} />
      ))}
      <rect x={x + s * 0.55} y={y + s * 0.55} width={s * 0.14} height={s * 0.14} fill={T} />
      <rect x={x + s * 0.78} y={y + s * 0.72} width={s * 0.1} height={s * 0.1} fill={T} />
    </g>
  );
}

function Tv({ children }: { children: React.ReactNode }) {
  return (
    <g>
      <rect x={14} y={6} width={92} height={52} rx={4} {...sw} fill={C} />
      <path d="M50 66h20M60 58v8" {...sw} />
      {children}
    </g>
  );
}

const ART: Record<string, React.ReactNode> = {
  setup: (
    <g>
      <path d="M8 56c18-6 30 4 52-2s34-8 52-2" stroke={G} strokeWidth={2} fill="none" strokeDasharray="5 3" />
      <path d="M60 50c-10-12-16-20-16-28a16 16 0 0 1 32 0c0 8-6 16-16 28z" {...sw} fill={C} />
      <path d="M53 26h14M55 26v-4a5 5 0 0 1 10 0v4M55 26v6h10v-6" {...sw} strokeWidth={1.6} />
    </g>
  ),
  board: (
    <Tv>
      {[20, 49, 78].map((x) => (
        <g key={x}>
          <rect x={x} y={12} width={24} height={40} rx={2} fill={L} stroke={T} strokeWidth={1} />
          <Qr x={x + 5} y={20} s={14} />
          <path d={`M${x + 4} 44h16`} stroke={G} strokeWidth={2} />
        </g>
      ))}
    </Tv>
  ),
  spotlight: (
    <Tv>
      <rect x={30} y={12} width={60} height={40} rx={2} fill={L} stroke={T} strokeWidth={1} />
      <Qr x={45} y={16} s={26} />
      <path d="M38 47h44" stroke={G} strokeWidth={2.5} />
    </Tv>
  ),
  story: (
    <Tv>
      <path d="M42 20h36" stroke={G} strokeWidth={1.6} />
      <path d="M32 30h56M40 37h40" stroke={T} strokeWidth={2.2} strokeLinecap="round" />
      <path d="M46 46h28" stroke={T} strokeWidth={1.2} opacity={0.5} />
    </Tv>
  ),
  celebrate: (
    <Tv>
      <circle cx={60} cy={30} r={11} fill="hsl(40 70% 86%)" stroke={G} strokeWidth={1.6} />
      <path d="M54.5 30l4 4 7-8" {...sw} strokeWidth={2.2} />
      {[[30, 18, G], [88, 20, T], [36, 42, T], [84, 42, G], [46, 14, G], [76, 48, T]].map(([x, y, c], i) => (
        <rect key={i} x={x as number} y={y as number} width={2.4} height={4} rx={0.6} fill={c as string} transform={`rotate(${i * 35} ${x} ${y})`} />
      ))}
    </Tv>
  ),
  poster: (
    <g>
      <rect x={38} y={4} width={44} height={60} rx={2} {...sw} fill={C} />
      <path d="M46 14h28" stroke={T} strokeWidth={2} />
      <Qr x={48} y={22} s={24} />
      <path d="M46 54h28" stroke={G} strokeWidth={1.6} strokeDasharray="3 2" />
      <path d="M24 60l14-4M96 60l-14-4" stroke={T} strokeWidth={1.2} opacity={0.4} />
    </g>
  ),
  phone: (
    <g>
      <rect x={42} y={2} width={36} height={66} rx={6} {...sw} fill={C} />
      <path d="M48 14h24M48 19h18" stroke={T} strokeWidth={1.6} />
      <rect x={48} y={25} width={24} height={3} rx={1.5} fill={L} />
      <rect x={48} y={25} width={17} height={3} rx={1.5} fill={T} />
      <rect x={47} y={34} width={26} height={9} rx={2} fill={T} />
      <path d="M57 38.5l2 2 4-4" stroke={C} strokeWidth={1.4} fill="none" />
      <path d="M48 50h24M48 55h16" stroke={T} strokeWidth={1} opacity={0.4} />
      <Qr x={8} y={27} s={18} />
      <path d="M28 36h12" stroke={G} strokeWidth={2} strokeDasharray="4 3" />
    </g>
  ),
  list: (
    <g>
      <rect x={42} y={2} width={36} height={66} rx={6} {...sw} fill={C} />
      {[12, 26, 40].map((y) => (
        <g key={y}>
          <rect x={47} y={y} width={26} height={11} rx={2} fill={L} stroke={T} strokeWidth={0.8} />
          <path d={`M50 ${y + 4}h14M50 ${y + 8}h9`} stroke={T} strokeWidth={1} />
          <path d={`M66 ${y + 8}h4`} stroke={G} strokeWidth={1.6} />
        </g>
      ))}
    </g>
  ),
  launchgood: (
    <g>
      <path d="M60 58C42 46 34 36 34 26a12 12 0 0 1 26-6 12 12 0 0 1 26 6c0 10-8 20-26 32z" fill="hsl(40 70% 90%)" stroke={G} strokeWidth={2} />
      <path d="M50 30l7 7 13-13" {...sw} strokeWidth={2.4} />
      <path d="M10 40h18M92 40h18" stroke={G} strokeWidth={2} strokeDasharray="4 3" />
    </g>
  ),
  message: (
    <g>
      <path d="M30 14h52a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H52l-12 10v-10h-10a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z" {...sw} fill={C} />
      <path d="M36 26h40M36 34h26" stroke={T} strokeWidth={1.6} />
      <circle cx={92} cy={16} r={7} fill={G} />
      <text x={92} y={19.5} textAnchor="middle" fontSize={10} fontWeight={700} fill={C}>1</text>
    </g>
  ),
  dashboard: (
    <g>
      <rect x={14} y={6} width={92} height={58} rx={4} {...sw} fill={C} />
      {[[24, 22], [34, 14], [44, 26], [54, 10], [64, 24], [74, 18], [84, 6]].map(([x, h], i) => (
        <rect key={i} x={x} y={54 - h! * 1.4} width={7} height={h! * 1.4} rx={1} fill={i === 3 || i === 6 ? G : T} opacity={i === 3 || i === 6 ? 1 : 0.75} />
      ))}
      <circle cx={98} cy={13} r={3} fill="hsl(150 60% 38%)" />
    </g>
  ),
  community: (
    <g>
      <path d="M6 54c20-10 30 6 54-4s40-14 54-4" fill="none" stroke={T} strokeWidth={1} opacity={0.3} />
      <path d="M22 40L46 24 70 42 94 20" stroke={G} strokeWidth={2} fill="none" strokeDasharray="4 3" />
      {[[22, 40], [46, 24], [70, 42], [94, 20]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M0 0c-5-6-8-10-8-14a8 8 0 0 1 16 0c0 4-3 8-8 14z" transform="translate(0 -2)" {...sw} fill={C} strokeWidth={1.6} />
          <circle cx={0} cy={-16} r={2.4} fill={T} />
        </g>
      ))}
    </g>
  ),
};

export function FlowArt({ name, className }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 72" className={className} aria-hidden="true">
      {ART[name]}
    </svg>
  );
}
