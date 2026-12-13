import { useState, type CSSProperties, type ReactNode } from "react";
import { BookOpen, MapPin, Bus, Flame, House, Luggage, Pill, ShoppingBasket, type LucideIcon } from "lucide-react";
import type { NeedCategory } from "@workspace/api-client-react";

/**
 * Card art: the AI-drawn picture when the campaign has one, else a line icon; plus the need type and distance.
 * Sandbox: `?art=` picks how the picture is shown, so the user can compare on real data:
 *   icon   - small square next to the type (what production shows)
 *   banner - picture across the top of the card, type and distance under it
 *   label  - picture across the top, type and distance on a white pill over the picture
 *   tall   - bigger picture across the top (QR gets a bit smaller)
 *   fade   - big picture that fades into the card, type and distance over the fade (default; chosen Dec 13)
 * The one-at-a-time and scroll-up layouts have room beside the text, so the picture modes show a big square there.
 */
export type ArtMode = "icon" | "banner" | "label" | "tall" | "fade";
export const ART_MODES: ArtMode[] = ["icon", "banner", "label", "tall", "fade"];
export const ART_MODE: ArtMode = (() => {
  const a = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("art");
  return ART_MODES.includes(a as ArtMode) ? (a as ArtMode) : "fade";
})();
const PICTURE = ART_MODE !== "icon";

export const CATEGORY_LABEL: Record<NeedCategory, string> = {
  rent: "Rent", utilities: "Heating & bills", food: "Food", medical: "Medical",
  transport: "Transport", school: "School", newcomers: "Newcomers",
};
const ICON: Record<NeedCategory, LucideIcon> = {
  rent: House, utilities: Flame, food: ShoppingBasket, medical: Pill,
  transport: Bus, school: BookOpen, newcomers: Luggage,
};
const SOFT_GREEN = "hsl(145 45% 93%)";
const ICON_GREEN = "hsl(145 40% 32%)";
const IVORY = "hsl(40 40% 95%)";

/** The picture, or (none yet / failed to load) the line icon on soft green filling the same box. */
function Picture({ category, iconUrl, style, iconVh, position = "center 40%" }: { category: NeedCategory; iconUrl?: string | null; style: CSSProperties; iconVh: number; position?: string }) {
  const [broken, setBroken] = useState(false);
  const I = ICON[category];
  if (iconUrl && !broken) {
    return <img data-testid="img-need-art" src={iconUrl} alt="" onError={() => setBroken(true)} className="block shrink-0 object-cover" style={{ background: IVORY, objectPosition: position, ...style }} />;
  }
  return (
    <span className="shrink-0 flex items-center justify-center" style={{ background: SOFT_GREEN, color: ICON_GREEN, ...style }}>
      <I style={{ width: `${iconVh}vh`, height: `${iconVh}vh` }} strokeWidth={1.6} />
    </span>
  );
}

/** Small square picture, or the line icon in a circle. */
function SmallArt({ category, iconUrl, circle, img }: { category: NeedCategory; iconUrl?: string | null; circle: number; img: number }) {
  const [broken, setBroken] = useState(false);
  const I = ICON[category];
  if (iconUrl && !broken) {
    return (
      <img data-testid="img-need-art" src={iconUrl} alt="" onError={() => setBroken(true)} className="shrink-0 object-cover"
        style={{ background: IVORY, width: `${img}vh`, height: `${img}vh`, borderRadius: `${img * 0.18}vh` }} />
    );
  }
  return (
    <span className="shrink-0 inline-flex items-center justify-center rounded-full" style={{ width: `${circle}vh`, height: `${circle}vh`, background: SOFT_GREEN, color: ICON_GREEN }}>
      <I style={{ width: `${circle * 0.53}vh`, height: `${circle * 0.53}vh` }} strokeWidth={1.8} />
    </span>
  );
}

/** Plain grey pill with the need type. */
export function CategoryChip({ category, size }: { category: NeedCategory; size: number }) {
  return (
    <span data-testid={`chip-category-${category}`} className="inline-block rounded-full bg-secondary text-foreground/75 font-semibold whitespace-nowrap"
      style={{ fontSize: `${size}vh`, padding: "0.5vh 1.4vh" }}>{CATEGORY_LABEL[category]}</span>
  );
}

/** Distance (or neighbourhood) as a quiet pin line, so sentences don't repeat it. */
function Where({ text }: { text: string }) {
  return (
    <span data-testid="text-need-where" className="shrink-0 inline-flex items-center gap-[0.3em] text-muted-foreground font-medium whitespace-nowrap">
      <MapPin className="shrink-0" style={{ width: "1em", height: "1em" }} strokeWidth={2} /><span>{text}</span>
    </span>
  );
}

/** Need type and distance on one line that wraps instead of cutting the type off. */
function TypeLine({ category, where, size = 2.1 }: { category: NeedCategory; where?: string | null; size?: number }) {
  return (
    <span className="max-w-full inline-flex flex-wrap items-center gap-x-[1vh] gap-y-[0.3vh]" style={{ fontSize: `${size}vh`, lineHeight: 1.15 }}>
      <span data-testid="text-need-type" className="font-semibold text-foreground/75 whitespace-nowrap">{CATEGORY_LABEL[category]}</span>
      {where && <Where text={where} />}
    </span>
  );
}

/**
 * Top of a tall card (board and sideways layouts). `pad` is the card's padding, so wide pictures can run edge to edge.
 * An optional tag (urgent / almost there) sits under the type.
 */
export function CardTop({ category, tag, where, iconUrl, pad = { y: "2.2vh", x: "1.4vw" } }: { category: NeedCategory; tag?: ReactNode; where?: string | null; iconUrl?: string | null; pad?: { y: string; x: string } }) {
  const bleed: CSSProperties = { margin: `-${pad.y} -${pad.x} 0`, width: `calc(100% + 2 * ${pad.x})`, borderRadius: "2vh 2vh 0 0" };
  if (ART_MODE === "banner" || ART_MODE === "tall") {
    const h = ART_MODE === "tall" ? 24 : 15;
    return (
      <div className="shrink-0 min-w-0 flex flex-col mb-[1.4vh]">
        <Picture category={category} iconUrl={iconUrl} iconVh={h * 0.45} style={{ ...bleed, height: `${h}vh` }} />
        <div className="flex flex-col items-start gap-[0.6vh] mt-[1.4vh]">
          <TypeLine category={category} where={where} />
          {tag}
        </div>
      </div>
    );
  }
  if (ART_MODE === "label") {
    return (
      <div className="shrink-0 min-w-0 relative mb-[1.4vh]">
        <Picture category={category} iconUrl={iconUrl} iconVh={7} style={{ ...bleed, height: "18vh" }} />
        {tag && <div className="absolute left-0 top-0 max-w-full" style={{ marginTop: `calc(1.2vh - ${pad.y})` }}>{tag}</div>}
        <span className="absolute left-0 bottom-[1.2vh] max-w-full rounded-full bg-white/95 shadow-sm" style={{ padding: "0.6vh 1.4vh" }}>
          <TypeLine category={category} where={where} />
        </span>
      </div>
    );
  }
  if (ART_MODE === "fade") {
    return (
      // picture gives up height first when the card is short (setup bar showing, small screen), so the QR stays big
      <div className="min-w-0 min-h-0 relative flex flex-col mb-[1.4vh]" style={{ flex: "0 1 auto", minHeight: "16vh" }}>
        <Picture category={category} iconUrl={iconUrl} iconVh={10} style={{ ...bleed, height: "26vh", flex: "0 1 26vh", minHeight: "8vh", WebkitMaskImage: "linear-gradient(to bottom, #000 55%, transparent 100%)", maskImage: "linear-gradient(to bottom, #000 55%, transparent 100%)" }} />
        {/* tag on the picture, so urgent cards keep the same text height as the rest (same QR size) */}
        {tag && <div className="absolute left-0 top-0 max-w-full" style={{ marginTop: `calc(1.2vh - ${pad.y})` }}>{tag}</div>}
        <div className="relative flex flex-col items-start" style={{ marginTop: "-5vh" }}>
          <TypeLine category={category} where={where} size={2.3} />
        </div>
      </div>
    );
  }
  // icon: small square beside the type; type and distance stacked so a narrow card never cuts the type off
  return (
    <div className="shrink-0 min-w-0 flex items-center gap-[1.2vh] mb-[1.4vh]" style={{ minHeight: `${iconUrl ? 9 : 6.4}vh` }}>
      <SmallArt category={category} iconUrl={iconUrl} circle={6.4} img={9} />
      <div className="min-w-0 flex flex-col items-start gap-[0.5vh]">
        <TypeLine category={category} where={where} />
        {tag}
      </div>
    </div>
  );
}

/** Big square picture for wide cards (one at a time, scroll up). Null in icon mode. */
export function SidePicture({ category, iconUrl, sizeVh, style }: { category: NeedCategory; iconUrl?: string | null; sizeVh: number; style?: CSSProperties }) {
  if (!PICTURE) return null;
  return <Picture category={category} iconUrl={iconUrl} iconVh={sizeVh * 0.4} position="center" style={{ width: `${sizeVh}vh`, height: `${sizeVh}vh`, borderRadius: "1.6vh", ...style }} />;
}

/** Type line for wide cards: in picture modes the picture sits beside the text, so this is the type only. */
export function RowTop({ category, tag, where, iconUrl }: { category: NeedCategory; tag?: ReactNode; where?: string | null; iconUrl?: string | null }) {
  if (!PICTURE) return <CardTop category={category} tag={tag} where={where} iconUrl={iconUrl} />;
  return (
    <div className="shrink-0 min-w-0 flex flex-col items-start gap-[0.6vh] mb-[1.4vh]">
      <TypeLine category={category} where={where} size={2.3} />
      {tag}
    </div>
  );
}

export function SingleArt({ category, where, iconUrl }: { category: NeedCategory; where?: string | null; iconUrl?: string | null }) {
  if (PICTURE) return <TypeLine category={category} where={where} size={3} />;
  return (
    <div className="flex items-center gap-[1.6vh]">
      <SmallArt category={category} iconUrl={iconUrl} circle={11} img={18} />
      <span className="inline-flex flex-col gap-[0.8vh]" style={{ fontSize: "3vh" }}>
        <span className="font-semibold text-foreground/75">{CATEGORY_LABEL[category]}</span>
        {where && <Where text={where} />}
      </span>
    </div>
  );
}
