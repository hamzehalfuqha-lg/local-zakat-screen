import type { ReactNode } from "react";
import { BookOpen, MapPin, Bus, Flame, House, Luggage, Pill, ShoppingBasket, type LucideIcon } from "lucide-react";
import type { NeedCategory } from "@workspace/api-client-react";

/** Card art: a simple line icon in a soft green circle, plus the need type. Objects only, never people. */
export const CATEGORY_LABEL: Record<NeedCategory, string> = {
  rent: "Rent", utilities: "Heating & bills", food: "Food", medical: "Medical",
  transport: "Transport", school: "School", newcomers: "Newcomers",
};
const ICON: Record<NeedCategory, LucideIcon> = {
  rent: House, utilities: Flame, food: ShoppingBasket, medical: Pill,
  transport: Bus, school: BookOpen, newcomers: Luggage,
};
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
    <span data-testid="text-need-where" className="inline-flex items-center gap-[0.4em] min-w-0 text-muted-foreground font-medium">
      <MapPin className="shrink-0" style={{ width: "1em", height: "1em" }} strokeWidth={2} /><span className="truncate">{text}</span>
    </span>
  );
}

export function CardTop({ category, tag, where }: { category: NeedCategory; tag?: ReactNode; where?: string | null }) {
  const I = ICON[category];
  return (
    <div className="shrink-0 min-w-0 flex items-center gap-[1.2vh] mb-[1.4vh]" style={{ height: "6.4vh" }}>
      <span className="shrink-0 inline-flex items-center justify-center rounded-full" style={{ width: "6.4vh", height: "6.4vh", background: "hsl(145 45% 93%)", color: "hsl(145 40% 32%)" }}>
        <I style={{ width: "3.4vh", height: "3.4vh" }} strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex flex-col items-start gap-[0.5vh]">
        <span className="max-w-full inline-flex items-center gap-[1vh] whitespace-nowrap" style={{ fontSize: "2.1vh", lineHeight: 1.1 }}>
          <span className="font-semibold text-foreground/75">{CATEGORY_LABEL[category]}</span>
          {where && <Where text={where} />}
        </span>
        {tag}
      </div>
    </div>
  );
}

export function SingleArt({ category, where }: { category: NeedCategory; where?: string | null }) {
  const I = ICON[category];
  return (
    <div className="flex items-center gap-[1.6vh]">
      <span className="inline-flex items-center justify-center rounded-full" style={{ width: "11vh", height: "11vh", background: "hsl(145 45% 93%)", color: "hsl(145 40% 32%)" }}>
        <I style={{ width: "5.6vh", height: "5.6vh" }} strokeWidth={1.7} />
      </span>
      <span className="inline-flex flex-col gap-[0.8vh]" style={{ fontSize: "3vh" }}>
        <span className="font-semibold text-foreground/75">{CATEGORY_LABEL[category]}</span>
        {where && <Where text={where} />}
      </span>
    </div>
  );
}
