import { useId } from "react";
import { BookOpen, Bus, Flame, House, Luggage, Pill, ShoppingBasket, type LucideIcon } from "lucide-react";
import type { NeedCategory } from "@workspace/api-client-react";

/**
 * Card art variations for v3 (pick with ?art=none|photo|pattern|icon).
 * Objects and places only, never people.
 */
export type ArtStyle = "none" | "photo" | "pattern" | "icon";
const STYLES: ArtStyle[] = ["none", "photo", "pattern", "icon"];
const ART_KEY = "v3-art-style";

export function readArtStyle(): ArtStyle {
  const q = new URLSearchParams(window.location.search).get("art") as ArtStyle | null;
  if (q && STYLES.includes(q)) { localStorage.setItem(ART_KEY, q); return q; }
  const s = localStorage.getItem(ART_KEY) as ArtStyle | null;
  return s && STYLES.includes(s) ? s : "photo";
}

export const CATEGORY_LABEL: Record<NeedCategory, string> = {
  rent: "Rent", utilities: "Heating & bills", food: "Food", medical: "Medical",
  transport: "Transport", school: "School", newcomers: "Newcomers",
};
const ICON: Record<NeedCategory, LucideIcon> = {
  rent: House, utilities: Flame, food: ShoppingBasket, medical: Pill,
  transport: Bus, school: BookOpen, newcomers: Luggage,
};
/** Deep, muted tile colours for the pattern band. */
const TONE: Record<NeedCategory, string> = {
  rent: "#1f5c45", utilities: "#8e3f2c", food: "#8a6318", medical: "#264a78",
  transport: "#1d5f66", school: "#3a3c78", newcomers: "#6a3550",
};

const photo = (c: NeedCategory) => `${import.meta.env.BASE_URL}photos/${c}.jpg`;

/** Plain grey pill with the need type. */
export function CategoryChip({ category, size }: { category: NeedCategory; size: number }) {
  return (
    <span data-testid={`chip-category-${category}`} className="inline-block rounded-full bg-secondary text-foreground/75 font-semibold whitespace-nowrap"
      style={{ fontSize: `${size}vh`, padding: "0.5vh 1.4vh" }}>{CATEGORY_LABEL[category]}</span>
  );
}

/** Classic Islamic star-and-cross pattern (8-point stars on a square grid). */
export function PatternFill({ tone, className, style }: { tone: string; className?: string; style?: React.CSSProperties }) {
  const id = useId().replace(/:/g, "");
  const s = 48; // tile size
  const star = (cx: number, cy: number, r: number) => {
    const ri = r * 0.765, pts: string[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (Math.PI / 8) * k + Math.PI / 8;
      const rr = k % 2 === 0 ? r : ri;
      pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
    }
    return pts.join(" ");
  };
  const centers: [number, number][] = [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]];
  return (
    <svg className={className} style={style} aria-hidden preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id={`p${id}`} width={s} height={s} patternUnits="userSpaceOnUse">
          <rect width={s} height={s} fill={tone} />
          {centers.map(([x, y], i) => (
            <g key={i}>
              <polygon points={star(x, y, 17)} fill="rgba(255,255,255,.10)" stroke="#e7c27a" strokeOpacity=".75" strokeWidth="1.2" />
              <polygon points={star(x, y, 7)} fill="#e7c27a" fillOpacity=".55" />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#p${id})`} />
    </svg>
  );
}

/**
 * Top of a board card. Bleeds to the card edges for photo/pattern.
 * `pad` is the card padding so the art can bleed past it.
 */
export function CardTop({ category, style, pad }: { category: NeedCategory; style: ArtStyle; pad: { y: string; x: string } }) {
  const bleed = { margin: `-${pad.y} -${pad.x} 1.6vh`, borderTopLeftRadius: "2vh", borderTopRightRadius: "2vh" };
  if (style === "photo") {
    return (
      <div className="relative shrink-0 overflow-hidden" style={{ ...bleed, height: "15vh" }}>
        <img src={photo(category)} alt="" className="w-full h-full object-cover" />
        <span className="absolute left-[1.4vw] bottom-[1.2vh] rounded-full bg-white/95 text-foreground font-semibold" style={{ fontSize: "1.8vh", padding: "0.4vh 1.2vh" }}>{CATEGORY_LABEL[category]}</span>
      </div>
    );
  }
  if (style === "pattern") {
    return (
      <div className="relative shrink-0 overflow-hidden" style={{ ...bleed, height: "9vh" }}>
        <PatternFill tone={TONE[category]} className="absolute inset-0 w-full h-full" />
        <span className="absolute left-[1.4vw] bottom-[1.2vh] rounded-full bg-white/95 text-foreground font-semibold" style={{ fontSize: "1.8vh", padding: "0.4vh 1.2vh" }}>{CATEGORY_LABEL[category]}</span>
      </div>
    );
  }
  if (style === "icon") {
    const I = ICON[category];
    return (
      <div className="shrink-0 flex items-center gap-[1.2vh] mb-[1.4vh]">
        <span className="inline-flex items-center justify-center rounded-full" style={{ width: "6.4vh", height: "6.4vh", background: "hsl(145 45% 93%)", color: "hsl(145 40% 32%)" }}>
          <I style={{ width: "3.4vh", height: "3.4vh" }} strokeWidth={1.8} />
        </span>
        <span className="font-semibold text-foreground/75" style={{ fontSize: "2.1vh" }}>{CATEGORY_LABEL[category]}</span>
      </div>
    );
  }
  return <div className="shrink-0 mb-[1.4vh]"><CategoryChip category={category} size={1.9} /></div>;
}

/** Left-hand art block on the one-at-a-time layout. */
export function SingleArt({ category, style }: { category: NeedCategory; style: ArtStyle }) {
  if (style === "photo") {
    return <img src={photo(category)} alt="" className="rounded-[1.6vh] object-cover" style={{ width: "100%", maxWidth: "40vw", height: "22vh" }} />;
  }
  if (style === "pattern") {
    return (
      <div className="relative overflow-hidden rounded-[1.6vh]" style={{ width: "100%", maxWidth: "40vw", height: "14vh" }}>
        <PatternFill tone={TONE[category]} className="absolute inset-0 w-full h-full" />
        <span className="absolute left-[1.2vw] bottom-[1.4vh] rounded-full bg-white/95 text-foreground font-semibold" style={{ fontSize: "2.2vh", padding: "0.5vh 1.4vh" }}>{CATEGORY_LABEL[category]}</span>
      </div>
    );
  }
  if (style === "icon") {
    const I = ICON[category];
    return (
      <div className="flex items-center gap-[1.6vh]">
        <span className="inline-flex items-center justify-center rounded-full" style={{ width: "11vh", height: "11vh", background: "hsl(145 45% 93%)", color: "hsl(145 40% 32%)" }}>
          <I style={{ width: "5.6vh", height: "5.6vh" }} strokeWidth={1.7} />
        </span>
        <span className="font-semibold text-foreground/75" style={{ fontSize: "3vh" }}>{CATEGORY_LABEL[category]}</span>
      </div>
    );
  }
  return <CategoryChip category={category} size={2.6} />;
}
