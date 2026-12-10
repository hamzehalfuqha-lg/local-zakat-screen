import type { ReactNode } from "react";
import { BookOpen, Bus, Flame, House, Luggage, Pill, ShoppingBasket, type LucideIcon } from "lucide-react";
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
export function CardTop({ category, tag }: { category: NeedCategory; tag?: ReactNode }) {
  const I = ICON[category];
  return (
    <div className="shrink-0 min-w-0 flex items-center gap-[1.2vh] mb-[1.4vh]" style={{ height: "6.4vh" }}>
      <span className="shrink-0 inline-flex items-center justify-center rounded-full" style={{ width: "6.4vh", height: "6.4vh", background: "hsl(145 45% 93%)", color: "hsl(145 40% 32%)" }}>
        <I style={{ width: "3.4vh", height: "3.4vh" }} strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex flex-col items-start gap-[0.5vh]">
        <span className="font-semibold text-foreground/75" style={{ fontSize: "2.1vh", lineHeight: 1.1 }}>{CATEGORY_LABEL[category]}</span>
        {tag}
      </div>
    </div>
  );
}

export function SingleArt({ category }: { category: NeedCategory }) {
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
