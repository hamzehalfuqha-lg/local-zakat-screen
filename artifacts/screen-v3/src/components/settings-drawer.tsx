import { checkHostCampaign, getGetCampaignStatsQueryKey, getSiteBrand, useGetCampaignStats, type SiteBrand } from "@workspace/api-client-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Check, ChevronRight, Copy, ImagePlus, X } from "lucide-react";
import { useSaveScreen, type LocalNeed, type SavedScreenCreated, type ScreenFilters, type HostCampaign } from "@workspace/api-client-react";
import { applyScreenFilters } from "@workspace/content";
import type { ScreenSettings, VenueTheme } from "@/lib/fmt";
import { logoToDataUrl, prepareLogo } from "@/lib/logo";
import { CAMPAIGNS } from "@/content";

const SWATCHES = ["#1d5a62", "#c98a2e", "#a8573f", "#3f7a55", "#38507a", "#6b4a7a"];

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-semibold text-foreground">{label}</span>
      {hint && <span className="block text-xs text-muted-foreground mt-0.5">{hint}</span>}
      <div className="mt-2">{children}</div>
    </label>
  );
}

function Segmented<T extends string>({ value, options, onChange, testId }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; testId: string }) {
  return (
    <div className="grid grid-cols-2 rounded-lg bg-muted p-1 gap-1">
      {options.map((o) => (
        <button key={o.v} type="button" data-testid={`${testId}-${o.v}`} onClick={() => onChange(o.v)}
          className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${value === o.v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Turns a data URL from the server into a small, resized logo (same pipeline as an upload). */
async function dataUrlToLogo(dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  return logoToDataUrl(new File([blob], "logo", { type: blob.type }));
}

/**
 * Sandbox: read the venue's colours and logo from its website, preview them, then use them.
 * Colours go to a thin top strip, the side panel's top box and the live dot; donation parts stay LaunchGood green.
 */
function WebsiteBrand({ theme, logo, onApply }: { theme: VenueTheme | null; logo: string | null; onApply: (t: VenueTheme | null, logo?: string | null) => void }) {
  const [url, setUrl] = useState(theme?.site ?? "");
  const [found, setFound] = useState<SiteBrand | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const look = async () => {
    if (url.trim().length < 4) return setErr("Enter the masjid's website, e.g. mcws.org");
    setErr(null);
    setBusy(true);
    setFound(null);
    try {
      const b = await getSiteBrand({ url: url.trim() });
      if (!b.primary) setErr("We couldn't find clear brand colours on that site.");
      setFound(b);
    } catch (e) {
      setErr((e as { data?: { error?: string } }).data?.error ?? "We couldn't read that website.");
    } finally {
      setBusy(false);
    }
  };
  const use = async () => {
    if (!found?.primary) return;
    const t: VenueTheme = { site: found.site, name: found.name, primary: found.primary, accent: found.accent, soft: found.soft };
    let l: string | null | undefined;
    if (found.logo && !logo) l = await dataUrlToLogo(found.logo).catch(() => undefined);
    onApply(t, l);
    setFound(null);
  };
  const Sw = ({ c, label }: { c: string | null; label: string }) => c ? (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-5 rounded-full border border-card-border" style={{ background: c }} />{label}</span>
  ) : null;
  return (
    <div data-testid="section-website">
      <span className="block text-[13px] font-semibold text-foreground">Masjid website <span className="font-normal text-muted-foreground">(try-out)</span></span>
      <span className="block text-xs text-muted-foreground mt-0.5">We pick up its colours and logo and use them lightly on the screen.</span>
      <div className="mt-2 flex gap-2">
        <input data-testid="input-website" value={url} maxLength={300} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && look()} placeholder="mcws.org"
          className="flex-1 min-w-0 h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30" />
        <button type="button" data-testid="button-get-brand" onClick={look} disabled={busy} className="shrink-0 h-10 px-3 rounded-lg border border-card-border bg-background text-sm font-semibold hover:bg-muted disabled:opacity-60">
          {busy ? "Reading…" : "Get colours"}
        </button>
      </div>
      {err && <p data-testid="text-brand-error" className="text-xs text-destructive mt-1.5">{err}</p>}
      {found?.primary && (
        <div data-testid="panel-brand-found" className="mt-3 rounded-lg border border-card-border bg-background p-3 space-y-2.5 fade-in">
          <div className="flex items-center gap-3 flex-wrap">
            <Sw c={found.primary} label="Main" /><Sw c={found.accent} label="Accent" /><Sw c={found.soft} label="Panel" />
          </div>
          {found.logo && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <img src={found.logo} alt="" className="h-8 max-w-[140px] object-contain" />{logo ? "Logo found (you already have one)" : "Logo found"}
            </div>
          )}
          <button type="button" data-testid="button-use-brand" onClick={use} className="w-full h-9 rounded-lg text-white text-sm font-semibold hover:opacity-90" style={{ background: found.primary }}>
            Use on screen
          </button>
        </div>
      )}
      {theme && !found && (
        <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span className="size-4 rounded-full" style={{ background: theme.primary }} />{theme.accent && <span className="size-4 rounded-full" style={{ background: theme.accent }} />}
          </span>
          Using colours from {theme.name ?? theme.site.replace(/^https?:\/\/(www\.)?/, "")}
          <button type="button" data-testid="button-remove-brand" onClick={() => onApply(null)} className="ml-auto hover:text-foreground">Remove</button>
        </div>
      )}
    </div>
  );
}

/**
 * The venue's own LaunchGood campaign. Found automatically when the campaign's LaunchGood account is clearly
 * this venue; an admin can paste the link of another campaign by the same account to feature it instead.
 * A pasted link is checked (live, started by this venue's account, near this screen) before it is kept.
 */
function HostField({ settings, host, choiceError, onChange }: {
  settings: ScreenSettings; host: HostCampaign | null; choiceError: string | null; onChange: (v: string | null) => void;
}) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const value = settings.hostCampaign;
  const hidden = value === "none";
  const manual = !!value && !hidden;
  const use = async () => {
    setErr(null);
    setBusy(true);
    try {
      const site = settings.theme?.site;
      const r = await checkHostCampaign({ link: link.trim(), place: settings.placeName.trim() || undefined, near: settings.near.trim() || undefined, site: site || undefined });
      if (r.ok) { onChange(link.trim()); setLink(""); }
      else setErr(r.message ?? "That link can't be used.");
    } catch {
      setErr("Couldn't check that link right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-testid="section-host">
      <span className="block text-[13px] font-semibold text-foreground">Your masjid's own campaign</span>
      <span className="block text-xs text-muted-foreground mt-0.5">Shown in its own box beside the local needs, with its own code.</span>
      {host && !hidden ? (
        <div className="mt-2 rounded-lg border border-card-border bg-background p-3">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Featured on screen</span>
              <p data-testid="text-host-found" className="text-sm font-semibold leading-snug mt-0.5">{host.title}</p>
              <p data-testid="text-host-source" className="text-xs text-muted-foreground mt-0.5">
                {host.chosen ? "Chosen by you" : "Chosen automatically"}{host.creator ? ` · by ${host.creator} on LaunchGood` : ""} · {host.zakatVerified ? "zakat-verified" : "not zakat"}
              </p>
            </div>
            <button type="button" data-testid="button-host-hide" onClick={() => onChange("none")} className="shrink-0 text-xs font-semibold text-muted-foreground hover:text-foreground">Don't show</button>
          </div>
          {host.chosen && <button type="button" data-testid="button-host-auto" onClick={() => onChange(null)} className="mt-2 text-xs font-semibold brand-text hover:underline">Go back to automatic</button>}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground mt-2">
          {hidden ? "Hidden on this screen." : "None found automatically for this place name."}
          {hidden && <button type="button" data-testid="button-host-auto" onClick={() => onChange(null)} className="ml-2 font-semibold brand-text hover:underline">Find it again</button>}
        </p>
      )}
      {manual && choiceError && <p data-testid="text-host-choice-error" className="text-xs text-destructive mt-1.5">Your chosen campaign isn't shown: {choiceError}{host ? " Showing the automatic match instead." : ""}</p>}
      <div className="mt-2 flex gap-2">
        <input data-testid="input-host-link" value={link} maxLength={300} onChange={(e) => { setLink(e.target.value); setErr(null); }} onKeyDown={(e) => e.key === "Enter" && link.trim().length >= 3 && !busy && use()}
          placeholder="Paste a LaunchGood campaign link"
          className="flex-1 min-w-0 h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30" />
        <button type="button" data-testid="button-host-use" disabled={link.trim().length < 3 || busy} onClick={use}
          className="shrink-0 h-9 px-3 rounded-lg border border-card-border bg-background text-sm font-semibold hover:bg-muted disabled:opacity-50">{busy ? "Checking…" : "Use"}</button>
      </div>
      {err && <p data-testid="text-host-link-error" className="text-xs text-destructive mt-1.5">{err}</p>}
      <p className="text-[11px] text-muted-foreground mt-1.5">Must be a live campaign started by your masjid's LaunchGood account.</p>
    </div>
  );
}

/** Logo upload: resized in the browser, previewed, removable. */
function LogoField({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Set when we removed a flat background: the untouched logo, so the venue can switch back. */
  const [original, setOriginal] = useState<string | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const { logo, original } = await prepareLogo(file);
      setOriginal(original);
      onChange(logo);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't use that image.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-testid="section-logo">
      <span className="block text-[13px] font-semibold text-foreground">Logo</span>
      <span className="block text-xs text-muted-foreground mt-0.5">Shown next to the heading. A plain background is removed automatically.</span>
      <div className="mt-2 flex items-center gap-3">
        {value && (
          <div className="h-14 w-24 shrink-0 rounded-lg border border-card-border bg-background flex items-center justify-center p-1.5">
            <img data-testid="img-logo-preview" src={value} alt="Your logo" className="max-h-full max-w-full object-contain" />
          </div>
        )}
        <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-card-border bg-background text-sm font-semibold cursor-pointer hover:bg-muted">
          <ImagePlus className="size-4" />{busy ? "Loading…" : value ? "Change" : "Upload logo"}
          <input data-testid="input-logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only"
            onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {value && (
          <button type="button" data-testid="button-remove-logo" onClick={() => { setOriginal(null); onChange(null); }} className="text-sm text-muted-foreground hover:text-foreground">Remove</button>
        )}
      </div>
      {original && value && value !== original && (
        <p data-testid="text-logo-bg-removed" className="text-xs text-muted-foreground mt-1.5">
          We removed the plain background so the logo sits nicely on the screen.{" "}
          <button type="button" data-testid="button-logo-keep-bg" onClick={() => { onChange(original); setOriginal(null); }} className="underline hover:text-foreground">Keep the original</button>
        </p>
      )}
      {err && <p data-testid="text-logo-error" className="text-xs text-destructive mt-1.5">{err}</p>}
    </div>
  );
}

function CopyRow({ label, url, note, testId }: { label: string; url: string; note?: string; testId: string }) {
  const [done, setDone] = useState(false);
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-card-border bg-background pl-3 pr-1 py-1">
        <span data-testid={`text-${testId}`} className="flex-1 min-w-0 truncate font-mono text-[13px]">{url}</span>
        <button data-testid={`button-copy-${testId}`} onClick={() => { navigator.clipboard?.writeText(url); setDone(true); setTimeout(() => setDone(false), 1600); }}
          className="shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold brand-text hover:bg-muted">
          {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{done ? "Copied" : "Copy"}
        </button>
      </div>
      {note && <p className="text-xs text-muted-foreground mt-1">{note}</p>}
    </div>
  );
}

/** How many live campaigns the last LaunchGood load pulled, and why fewer reach the screen. */
function CampaignCounts({ onScreen }: { onScreen: number }) {
  const { data } = useGetCampaignStats({ query: { queryKey: getGetCampaignStatsQueryKey(), refetchInterval: 60_000 } });
  if (!data) return null;
  const n = (x: number) => x.toLocaleString("en-US");
  const rows: [string, number][] = data.source === "launchgood"
    ? [["Campaigns live on LaunchGood", data.active], ["… zakat-verified", data.zakat], ["With a city on the map (local)", data.local], ["Personal or household needs", data.shown], ["… zakat-verified", data.shownZakat], ["On this screen now", onScreen]]
    : [["Campaigns loaded", data.pulled], ["On this screen now", onScreen]];
  return (
    <div data-testid="section-campaign-counts" className="rounded-lg border border-card-border bg-muted/40 px-3.5 py-3 text-[13px]">
      <span className="block font-semibold text-foreground mb-1.5">Live campaigns</span>
      {rows.map(([label, v]) => (
        <div key={`${label}-${v}`} className="flex justify-between gap-3 py-0.5"><span className="text-muted-foreground">{label}</span><span data-testid={`count-${label.replace(/[^a-z]/gi, "").toLowerCase()}`} className="font-semibold tabular-nums">{n(v)}</span></div>
      ))}
      <p className="mt-1.5 text-xs text-muted-foreground">Overseas appeals and masjid or organisation projects are left out. Non-zakat needs show only with "All local needs". Radius goes up to 100 km; if it shows no more needs, there are none further out.</p>
    </div>
  );
}

export function SettingsDrawer({ open, settings, onChange, onClose, onSaved, filters, onFilters, found, host = null, hostChoiceError = null }: {
  host?: HostCampaign | null;
  hostChoiceError?: string | null;
  open: boolean;
  settings: ScreenSettings;
  onChange: (s: ScreenSettings) => void;
  onClose: () => void;
  onSaved: (r: SavedScreenCreated) => void;
  filters: ScreenFilters;
  onFilters: (f: ScreenFilters) => void;
  found: LocalNeed[];
}) {
  const [near, setNear] = useState(settings.near);
  const [saved, setSaved] = useState<SavedScreenCreated | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const save = useSaveScreen();
  useEffect(() => { setNear(settings.near); }, [settings.near]);
  if (!open) return null;

  const set = (patch: Partial<ScreenSettings>) => onChange({ ...settings, ...patch });
  const commitNear = () => { if (near.trim() !== settings.near) set({ near: near.trim() }); };
  const base = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}`;

  const doSave = () => {
    setErr(null);
    const placeName = settings.placeName.trim();
    const n = (near.trim() || settings.near).trim();
    if (!placeName) return setErr("Add a place name to save this screen.");
    if (n.length < 2) return setErr("Add an area or postcode to save this screen.");
    save.mutate(
      { data: { placeName, near: n, radiusKm: settings.radiusKm, layout: settings.layout, brandColor: settings.brandColor, logo: settings.logo, hostCampaign: settings.hostCampaign, zakatOnly: settings.zakatOnly, filters } },
      { onSuccess: (r) => { setSaved(r); onSaved(r); }, onError: () => setErr("Couldn't save right now. Please try again.") },
    );
  };

  return (
    <div className="fixed inset-0 z-50 font-sans" style={{ cursor: "auto" }}>
      <div className="absolute inset-0 bg-foreground/25 fade-in" onClick={onClose} data-testid="overlay-settings" />
      <aside data-testid="drawer-settings" className="drawer-in absolute right-0 top-0 h-full w-full max-w-[400px] bg-card border-l border-card-border shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div>
            <h2 className="font-serif text-2xl font-bold">Screen settings</h2>
            <p className="text-sm text-muted-foreground">All optional. Changes show straight away.</p>
          </div>
          <button data-testid="button-close-settings" onClick={onClose} className="size-9 rounded-full hover:bg-muted inline-flex items-center justify-center"><X className="size-5" /></button>
        </div>
        <div className="arch-rule mx-6" />
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <Field label="Place name" hint="Shown under the heading, e.g. Noor Cafe">
            <input data-testid="input-place-name" value={settings.placeName} maxLength={60} onChange={(e) => set({ placeName: e.target.value })} placeholder="Masjid Al-Noor"
              className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30" />
          </Field>
          <WebsiteBrand theme={settings.theme} logo={settings.logo} onApply={(theme, logo) => set(logo !== undefined ? { theme, logo } : { theme })} />
          <LogoField value={settings.logo} onChange={(logo) => set({ logo })} />
          <HostField settings={settings} host={host} choiceError={hostChoiceError} onChange={(hostCampaign) => set({ hostCampaign })} />
          <Field label="Area or postcode">
            <input data-testid="input-settings-near" value={near} maxLength={60} onChange={(e) => setNear(e.target.value)} onBlur={commitNear} onKeyDown={(e) => e.key === "Enter" && commitNear()} placeholder="M1P 4P5 or Scarborough"
              className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30" />
          </Field>
          <Field label={`Radius · ${settings.radiusKm} km`}>
            <input data-testid="input-radius" type="range" min={1} max={100} value={settings.radiusKm} onChange={(e) => set({ radiusKm: Number(e.target.value) })} className="w-full accent-[hsl(var(--primary))]" />
          </Field>
          <CampaignCounts onScreen={found.length} />
          <Field label="Style">
            <Segmented testId="button-layout" value={settings.layout} onChange={(v) => set({ layout: v })} options={[{ v: "board", label: "Several needs" }, { v: "single", label: "One at a time" }, { v: "vertical", label: "Scroll up" }, { v: "horizontal", label: "Scroll sideways" }]} />
          </Field>
          <Field label="Accent colour" hint="Match your venue">
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" data-testid="swatch-default" onClick={() => set({ brandColor: null })} className={`h-8 px-3 rounded-full text-xs font-medium border ${!settings.brandColor ? "border-foreground" : "border-card-border"}`}>Default</button>
              {SWATCHES.map((c) => (
                <button key={c} type="button" data-testid={`swatch-${c.slice(1)}`} onClick={() => set({ brandColor: c })} aria-label={c}
                  className={`size-8 rounded-full transition-transform ${settings.brandColor === c ? "ring-2 ring-offset-2 ring-foreground scale-110" : ""}`} style={{ background: c }} />
              ))}
              <input data-testid="input-brand-color" type="color" value={settings.brandColor ?? "#1d5a62"} onChange={(e) => set({ brandColor: e.target.value })} className="size-8 rounded-full border border-card-border bg-transparent p-0.5" />
            </div>
          </Field>
          <Field label="Which needs">
            <Segmented testId="button-zakat" value={settings.zakatOnly ? "zakat" : "all"} onChange={(v) => set({ zakatOnly: v === "zakat" })} options={[{ v: "zakat", label: "Zakat needs only" }, { v: "all", label: "All local needs" }]} />
          </Field>
          <div data-testid="section-campaigns">
            <span className="block text-[13px] font-semibold text-foreground">{CAMPAIGNS.drawerLabel}</span>
            <div className="mt-2">
              <Segmented testId="button-view" value={filters.mode} onChange={(v) => onFilters({ ...filters, mode: v })}
                options={[{ v: "broad", label: CAMPAIGNS.broadShort }, { v: "curated", label: CAMPAIGNS.curatedShort }]} />
            </div>
            <p data-testid="text-campaign-summary" className="text-xs text-muted-foreground mt-2">
              {CAMPAIGNS.drawerSummary(found.length, applyScreenFilters(found, { ...filters, mode: "curated" }).length, filters.mode)}
            </p>
            <Link href="/settings" data-testid="link-review-campaigns"
              className="mt-3 flex items-center justify-between rounded-lg border border-card-border bg-background px-3 py-2.5 text-sm font-semibold hover:bg-muted transition-colors">
              {CAMPAIGNS.review}<ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </div>
        </div>
        <div className="border-t border-card-border px-6 py-5 bg-background/60 space-y-4">
          {saved ? (
            <div className="space-y-3 fade-in" data-testid="panel-saved">
              <CopyRow label="Short link for the screen" url={`${base}/m/${saved.screen.shortCode}`} testId="short-link" />
              <CopyRow label="Private admin link" url={`${base}/admin/${saved.adminToken}`} note="Shown once. Keep it somewhere safe." testId="admin-link" />
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Saving is optional. It gives you a short link and a private impact page.</p>
              {err && <p data-testid="text-save-error" className="text-sm text-destructive">{err}</p>}
              <button data-testid="button-save-screen" onClick={doSave} disabled={save.isPending}
                className="w-full h-11 rounded-lg brand-bg text-primary-foreground font-semibold text-sm hover:opacity-90 disabled:opacity-60">
                {save.isPending ? "Saving…" : "Save this screen"}
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
