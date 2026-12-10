import { useState } from "react";
import { getGetNearbyMasjidsQueryKey, useGetNearbyMasjids } from "@workspace/api-client-react";
import { V2 } from "@/screen/content";

const ASKED = "masjid-asked";

/**
 * After a postcode is set and the screen has no name yet: "Is this screen at…?" with
 * the masjids found near that postcode. Picking one fills the title ("People near X need help").
 * "Skip" remembers the postcode so it is not asked again.
 */
export function MasjidPicker({ near, onPick }: { near: string; onPick: (name: string) => void }) {
  const [skipped, setSkipped] = useState(() => localStorage.getItem(ASKED) === near);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const params = { near };
  const { data, isLoading } = useGetNearbyMasjids(params, {
    query: { queryKey: getGetNearbyMasjidsQueryKey(params), enabled: !skipped && near.length >= 2, staleTime: Infinity, retry: false },
  });
  if (skipped) return null;
  const list = data?.masjids ?? [];
  if (!isLoading && !list.length && !typing) return null;
  const skip = () => { localStorage.setItem(ASKED, near); setSkipped(true); };
  const pick = (name: string) => { if (name.trim()) { localStorage.setItem(ASKED, near); onPick(name.trim().slice(0, 60)); } };
  const chip = "h-9 px-4 rounded-full border text-sm font-semibold font-sans";
  return (
    <div data-testid="panel-masjid-picker" className="chrome rise mt-[2vh] rounded-[2vh] border border-dashed border-accent/60 bg-card/70 shrink-0 font-sans" style={{ padding: "1.6vh 2vw" }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-foreground mr-2">{V2.masjidAsk}</span>
        {isLoading && <span data-testid="text-masjid-loading" className="text-sm text-muted-foreground">{V2.masjidLooking}</span>}
        {!typing && list.map((m) => (
          <button key={m.name} data-testid={`button-masjid-${m.name}`} onClick={() => pick(m.name)} className={`${chip} bg-card border-card-border hover:border-foreground`}>
            {m.name}
          </button>
        ))}
        {typing ? (
          <form onSubmit={(e) => { e.preventDefault(); pick(typed); }} className="flex items-center gap-2">
            <input autoFocus data-testid="input-masjid-name" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={60} placeholder={V2.masjidTypePlaceholder}
              className="h-9 w-[260px] rounded-full border border-card-border bg-card px-4 text-sm outline-none" />
            <button type="submit" data-testid="button-masjid-save" className={`${chip} brand-bg text-primary-foreground border-transparent`}>{V2.masjidUse}</button>
          </form>
        ) : (
          <button data-testid="button-masjid-other" onClick={() => setTyping(true)} className={`${chip} border-transparent underline underline-offset-2 text-muted-foreground`}>{V2.masjidOther}</button>
        )}
        <button data-testid="button-masjid-skip" onClick={skip} className="ml-auto text-sm text-muted-foreground underline underline-offset-2">{V2.masjidSkip}</button>
      </div>
    </div>
  );
}
