import { useState, type ReactNode } from "react";
import { BookOpen, MapPin, Bus, Flame, House, Luggage, Pill, ShoppingBasket, type LucideIcon } from "lucide-react";
import type { NeedCategory } from "@workspace/api-client-react";

/** Card art: an AI-drawn illustration when the campaign has one, else a line icon in a soft green circle; plus the need type. */
export const CATEGORY_LABEL: Record<NeedCategory, string> = {
  rent: "Rent", utilities: "Heating & bills", food: "Food", medical: "Medical",
  transport: "Transport", school: "School", newcomers: "Newcomers",
};
const ICON: Record<NeedCategory, LucideIcon> = {
  rent: House, utilities: Flame, food: ShoppingBasket, medical: Pill,
  transport: Bus, school: BookOpen, newcomers: Luggage,
};
/** The illustration (rounded square) or, while there is none or it fails to load, the line icon in a circle. */
function Art({ category, iconUrl, circle, img }: { category: NeedCategory; iconUrl?: string | null; circle: number; img: number }) {
  const [broken, setBroken] = useState(false);
  const I = ICON[category];
  if (iconUrl && !broken) {
    return (
      <img data-testid="img-need-art" src={iconUrl} alt="" onError={() => setBroken(true)} className="shrink-0 object-cover bg-[hsl(40_40%_95%)]"
        style={{ width: `${img}vh`, height: `${img}vh`, borderRadius: `${img * 0.18}vh` }} />
    );
  }
  return (
    <span className="shrink-0 inline-flex items-center justify-center rounded-full" style={{ width: `${circle}vh`, height: `${circle}vh`, background: "hsl(145 45% 93%)", color: "hsl(145 40% 32%)" }}>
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

/** Icon + need type. An optional tag (urgent / almost there) sits under the type, so the row height never changes. */
/** Distance (or neighbourhood) as a quiet pin line, so sentences don't repeat it. */
function Where({ text }: { text: string }) {
  return (
    <span data-testid="text-need-where" className="shrink-0 inline-flex items-center gap-[0.3em] text-muted-foreground font-medium whitespace-nowrap">
      <MapPin className="shrink-0" style={{ width: "1em", height: "1em" }} strokeWidth={2} /><span>{text}</span>
    </span>
  );
}

export function CardTop({ category, tag, where, iconUrl }: { category: NeedCategory; tag?: ReactNode; where?: string | null; iconUrl?: string | null }) {
  const h = iconUrl ? 9 : 6.4;
  return (
    <div className="shrink-0 min-w-0 flex items-center gap-[1.2vh] mb-[1.4vh]" style={{ minHeight: `${h}vh` }}>
      <Art category={category} iconUrl={iconUrl} circle={6.4} img={9} />
      <div className="min-w-0 flex flex-col items-start gap-[0.5vh]">
        <span className="max-w-full inline-flex flex-wrap items-center gap-x-[1vh] gap-y-[0.3vh]" style={{ fontSize: "2.1vh", lineHeight: 1.15 }}>
          <span className="font-semibold text-foreground/75 whitespace-nowrap">{CATEGORY_LABEL[category]}</span>
          {where && <Where text={where} />}
        </span>
        {tag}
      </div>
    </div>
  );
}

export function SingleArt({ category, where, iconUrl }: { category: NeedCategory; where?: string | null; iconUrl?: string | null }) {
  return (
    <div className="flex items-center gap-[1.6vh]">
      <Art category={category} iconUrl={iconUrl} circle={11} img={18} />
      <span className="inline-flex flex-col gap-[0.8vh]" style={{ fontSize: "3vh" }}>
        <span className="font-semibold text-foreground/75">{CATEGORY_LABEL[category]}</span>
        {where && <Where text={where} />}
      </span>
    </div>
  );
}
