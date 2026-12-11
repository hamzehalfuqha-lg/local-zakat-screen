import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Check, Eye, EyeOff, Plus, X } from "lucide-react";
import {
  getGetLocalScreenQueryKey,
  useGetLocalScreen,
  useUpdateScreenFilters,
  type LocalNeed,
  type ScreenFilters,
} from "@workspace/api-client-react";
import { applyScreenFilters } from "@workspace/content";
import { CAMPAIGNS as C, V2 } from "@/content";
import { readSettings } from "@/lib/fmt";
import { exclusionReason, readSavedOnDevice, useFilters, type View } from "@/lib/filters";
import { money, toGo } from "@/lib/fmt";
import { CategoryChip } from "@/components/need-art";
import { Switch } from "@/components/ui/switch";

/** A live, scaled-down copy of the screen (1920×1080) in the given view. */
function PreviewFrame({ view }: { view: View }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.2);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1920));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-lg border border-card-border bg-background" style={{ aspectRatio: "16 / 9" }}>
      <iframe
        title={`${view} preview`}
        data-testid={`iframe-preview-${view}`}
        src={`${import.meta.env.BASE_URL}?view=${view}&embed=1`}
        className="absolute left-0 top-0 origin-top-left pointer-events-none"
        style={{ width: 1920, height: 1080, transform: `scale(${scale})`, border: 0 }}
        tabIndex={-1}
      />
    </div>
  );
}

function ViewCard({ view, active, title, text, count, onPick }: { view: View; active: boolean; title: string; text: string; count: number; onPick: () => void }) {
  return (
    <div data-testid={`card-view-${view}`}
      className={`rounded-xl border bg-card p-4 flex flex-col gap-3 transition-shadow ${active ? "border-[color:var(--brand,hsl(var(--primary)))] ring-2 ring-[color:var(--brand,hsl(var(--primary)))]/25 shadow-md" : "border-card-border"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold leading-tight">{title}</h3>
          <p className="text-sm text-muted-foreground mt-0.5">{text}</p>
        </div>
        <span data-testid={`text-count-${view}`} className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">{C.count(count)}</span>
      </div>
      <PreviewFrame view={view} />
      {active ? (
        <p className="h-9 inline-flex items-center gap-1.5 text-sm font-semibold brand-text"><Check className="size-4" />{C.live}</p>
      ) : (
        <button data-testid={`button-use-${view}`} onClick={onPick}
          className="h-9 rounded-lg border border-card-border bg-background text-sm font-semibold hover:bg-muted transition-colors">{C.useThis}</button>
      )}
    </div>
  );
}

function AccountsInput({ filters, set, accounts }: { filters: ScreenFilters; set: (p: Partial<ScreenFilters>) => void; accounts: { id: string; name: string }[] }) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const id = raw.trim().toUpperCase();
    if (!id || filters.accountIds.some((a) => a.toUpperCase() === id)) return;
    set({ accountIds: [...filters.accountIds, id] });
    setText("");
  };
  const names = new Map(accounts.map((a) => [a.id.toUpperCase(), a.name]));
  const suggestions = accounts.filter((a) => !filters.accountIds.some((x) => x.toUpperCase() === a.id.toUpperCase()));
  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        {filters.accountIds.map((id) => (
          <span key={id} data-testid={`chip-account-${id}`} className="inline-flex items-center gap-1.5 rounded-full bg-muted pl-3 pr-1 py-1 text-xs font-medium">
            {names.get(id.toUpperCase()) ? `${names.get(id.toUpperCase())} · ` : ""}<span className="font-mono">{id}</span>
            <button aria-label={`Remove ${id}`} onClick={() => set({ accountIds: filters.accountIds.filter((a) => a !== id) })} className="size-5 rounded-full hover:bg-background inline-flex items-center justify-center"><X className="size-3" /></button>
          </span>
        ))}
        <form onSubmit={(e) => { e.preventDefault(); add(text); }} className="inline-flex items-center gap-1">
          <input data-testid="input-account-id" value={text} onChange={(e) => setText(e.target.value)} placeholder={C.accountsPlaceholder} maxLength={64}
            className="h-8 w-32 rounded-full border border-input bg-background px-3 text-xs font-mono outline-none focus:ring-2 focus:ring-ring/30" />
          <button data-testid="button-add-account" type="submit" className="h-8 rounded-full px-3 text-xs font-semibold brand-text hover:bg-muted inline-flex items-center gap-1"><Plus className="size-3.5" />{C.add}</button>
        </form>
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground mr-1">{C.suggested}</span>
          {suggestions.map((a) => (
            <button key={a.id} data-testid={`button-suggest-${a.id}`} onClick={() => add(a.id)}
              className="rounded-full border border-dashed border-card-border px-2.5 py-1 hover:bg-muted">
              {a.name} · <span className="font-mono">{a.id}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PilotRow({ testId, title, text, on, onToggle, children }: { testId: string; title: string; text: string; on: boolean; onToggle: (v: boolean) => void; children?: React.ReactNode }) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{text}</p>
        </div>
        <Switch data-testid={`switch-${testId}`} checked={on} onCheckedChange={onToggle} />
      </div>
      {children}
    </div>
  );
}

function CampaignRow({ need, filters, set }: { need: LocalNeed; filters: ScreenFilters; set: (p: Partial<ScreenFilters>) => void }) {
  const hidden = filters.hidden.includes(need.id);
  const checked = filters.venueVerified.includes(need.id);
  const reason = exclusionReason(need.id, need.accountId, filters);
  const toggle = (list: string[], on: boolean) => (on ? [...list, need.id] : list.filter((x) => x !== need.id));
  const v = need.verifier;
  const verifier = !v ? null : v.type === "org" && v.name ? V2.confirmedOrg(v.name) : v.type === "masjid_imam" && v.name ? V2.confirmedImam(v.name) : V2.confirmedVolunteer;
  return (
    <li data-testid={`row-campaign-${need.id}`} className={`flex items-center gap-4 px-4 py-3.5 transition-opacity ${reason && filters.mode === "curated" ? "opacity-55" : ""}`}>
      <span className="shrink-0"><CategoryChip category={need.category} size={1.5} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground leading-snug">{need.sentence}</p>
        <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
          <span>{toGo(need)} to go of {money(need.goal, need.currency)}</span>
          {verifier && <span>· {verifier}</span>}
          <span>· {C.account(need.accountId, need.accountName)}</span>
          {!need.zakatEligible && <span>· not zakat-eligible</span>}
        </p>
        {reason && <p data-testid={`text-reason-${need.id}`} className="text-xs font-semibold mt-1 text-[hsl(6_58%_40%)]">{C.reason[reason]}</p>}
      </div>
      <label className="shrink-0 inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
        <input type="checkbox" data-testid={`checkbox-checked-${need.id}`} checked={checked} onChange={(e) => set({ venueVerified: toggle(filters.venueVerified, e.target.checked) })}
          className="size-4 accent-[hsl(var(--primary))]" />
        {C.checkedByUs}
      </label>
      <button data-testid={`button-toggle-${need.id}`} onClick={() => set({ hidden: toggle(filters.hidden, !hidden) })}
        className={`shrink-0 w-[92px] h-8 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${hidden ? "border-card-border bg-background text-muted-foreground" : "border-transparent brand-bg text-primary-foreground"}`}>
        {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}{hidden ? C.hiddenLbl : C.shown}
      </button>
    </li>
  );
}

export default function SettingsPage() {
  const [settings] = useState(() => readSettings());
  const [filters, setFilters] = useFilters();
  const savedOnDevice = useMemo(() => readSavedOnDevice(), []);
  const sync = useUpdateScreenFilters();

  const params = { near: settings.near || undefined, radiusKm: settings.radiusKm, zakatOnly: settings.zakatOnly, place: settings.placeName.trim() || undefined, hostCampaign: settings.hostCampaign || undefined, site: settings.theme?.site || undefined };
  const { data, isLoading } = useGetLocalScreen(params, { query: { queryKey: getGetLocalScreenQueryKey(params) } });
  const needs = data?.needs ?? [];
  const curated = applyScreenFilters(needs, { ...filters, mode: "curated" });
  const accounts = useMemo(() => {
    const m = new Map<string, string>();
    for (const n of needs) m.set(n.accountId, n.accountName);
    return [...m].map(([id, name]) => ({ id, name }));
  }, [needs]);

  // Push to the saved screen (if this device saved one), a moment after the last change.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!savedOnDevice) return;
    const t = setTimeout(() => sync.mutate({ code: savedOnDevice.code, data: { adminToken: savedOnDevice.adminToken, filters } }), 600);
    return () => clearTimeout(t);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<ScreenFilters>) => setFilters({ ...filters, ...p });
  const place = settings.placeName.trim() || null;

  return (
    <div className="min-h-screen bg-background font-sans text-foreground" style={settings.brandColor ? ({ "--brand": settings.brandColor } as React.CSSProperties) : undefined}>
      <div className="mx-auto max-w-6xl px-6 py-8">
        <Link href="/" data-testid="link-back" className="inline-flex items-center gap-1.5 text-sm font-semibold brand-text hover:underline"><ArrowLeft className="size-4" />{C.back}</Link>
        <h1 className="font-serif text-4xl font-bold mt-4">{C.title}</h1>
        <p className="text-muted-foreground mt-1">{C.intro}</p>
        <p data-testid="text-found" className="text-sm mt-1">{isLoading ? V2.loading : C.foundNear(needs.length, data?.location.source === "none" ? null : data?.location.label ?? null, data?.radiusKm ?? settings.radiusKm)}</p>
        <div className="arch-rule mt-5" />

        <section className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{C.showsTitle}</h2>
          <div className="grid md:grid-cols-2 gap-4 mt-3">
            <ViewCard view="broad" active={filters.mode === "broad"} title={C.broadTitle} text={C.broadText} count={needs.length} onPick={() => set({ mode: "broad" })} />
            <ViewCard view="curated" active={filters.mode === "curated"} title={C.curatedTitle} text={C.curatedText} count={curated.length} onPick={() => set({ mode: "curated" })} />
          </div>
          {curated.length === 0 && needs.length > 0 && <p data-testid="text-empty-selection" className="text-sm mt-3 text-[hsl(6_58%_40%)]">{C.emptySelection}</p>}
        </section>

        <div className="grid lg:grid-cols-[1fr_340px] gap-6 mt-8 items-start">
          <section className="rounded-xl border border-card-border bg-card overflow-hidden order-2 lg:order-1">
            <div className="flex items-center justify-between px-4 py-3 border-b border-card-border">
              <h2 className="font-serif text-lg font-bold">{C.listTitle} <span className="text-muted-foreground font-sans text-sm font-normal">({needs.length})</span></h2>
              {filters.hidden.length > 0 && <button data-testid="button-show-all" onClick={() => set({ hidden: [] })} className="text-xs font-semibold brand-text hover:underline">{C.showAll}</button>}
            </div>
            {filters.mode === "broad" && (
              <div data-testid="banner-broad" className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-muted/60 border-b border-card-border text-xs">
                <span className="text-muted-foreground">{C.broadNote}</span>
                <button data-testid="button-use-selection" onClick={() => set({ mode: "curated" })} className="font-semibold brand-text hover:underline">{C.useSelection}</button>
              </div>
            )}
            <ul className="divide-y divide-card-border">
              {needs.map((n) => <CampaignRow key={n.id} need={n} filters={filters} set={set} />)}
            </ul>
          </section>

          <aside className="order-1 lg:order-2 lg:sticky lg:top-6 space-y-4">
            <section data-testid="panel-pilot" className="rounded-xl border border-dashed border-accent/70 bg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold">{C.pilotTitle}</h2>
                <span className="almost-tag rounded-full px-2.5 py-0.5 text-[11px] font-semibold">{C.pilotTag}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 mb-4">{C.pilotText}</p>
              <div className="divide-y divide-card-border">
                <PilotRow testId="only-checked" title={C.checkedTitle} text={C.checkedText(filters.venueVerified.length)} on={filters.onlyVenueVerified}
                  onToggle={(v) => set({ onlyVenueVerified: v, mode: v ? "curated" : filters.mode })} />
                <PilotRow testId="only-accounts" title={C.accountsTitle} text={C.accountsText} on={filters.onlyAccounts}
                  onToggle={(v) => set({ onlyAccounts: v, mode: v ? "curated" : filters.mode })}>
                  <AccountsInput filters={filters} set={set} accounts={accounts} />
                </PilotRow>
              </div>
            </section>
            <p data-testid="text-sync" className="text-xs text-muted-foreground px-1">
              {savedOnDevice ? C.syncSaved(savedOnDevice.code) : C.syncDevice}
              {savedOnDevice && (sync.isPending ? ` ${C.syncing}` : sync.isError ? ` ${C.syncFailed}` : sync.isSuccess ? ` ${C.synced}.` : "")}
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
