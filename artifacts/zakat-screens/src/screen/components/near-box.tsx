import { useEffect, useState } from "react";
import { MapPin, ArrowRight } from "lucide-react";
import { V2 } from "@/screen/content";

export function NearBox({ value, onSubmit, big = false, inputId, autoFocus }: { value: string; onSubmit: (v: string) => void; big?: boolean; inputId?: string; autoFocus?: boolean }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return (
    <form
      data-testid={big ? "form-near-prominent" : "form-near"}
      onSubmit={(e) => { e.preventDefault(); onSubmit(v.trim()); }}
      className={`flex items-center rounded-full bg-card border border-card-border font-sans shadow-sm focus-within:ring-2 focus-within:ring-[hsl(var(--ring)/0.25)] ${big ? "h-14 pl-5 pr-1.5 w-full max-w-[520px]" : "h-10 pl-3.5 pr-1 w-[260px]"}`}
    >
      <MapPin className={`${big ? "size-5" : "size-4"} text-accent shrink-0`} />
      <input id={inputId} autoFocus={autoFocus} data-testid={big ? "input-near-prominent" : "input-near"} value={v} onChange={(e) => setV(e.target.value)} maxLength={60}
        placeholder={V2.nearPlaceholder} className={`flex-1 min-w-0 bg-transparent outline-none px-2.5 ${big ? "text-lg" : "text-sm"}`} />
      <button type="submit" data-testid={big ? "button-near-prominent" : "button-near"} aria-label={V2.show}
        className={`shrink-0 rounded-full brand-bg text-primary-foreground inline-flex items-center justify-center gap-1.5 font-semibold hover:opacity-90 ${big ? "h-11 px-5 text-sm" : "size-8"}`}>
        {big ? <>{V2.show}<ArrowRight className="size-4" /></> : <ArrowRight className="size-4" />}
      </button>
    </form>
  );
}
