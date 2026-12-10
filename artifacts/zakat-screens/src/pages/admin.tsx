import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAdminDashboard,
  getGetAdminDashboardQueryKey,
  useGetDemoDashboard,
  getGetDemoDashboardQueryKey,
  useUpdateBoardSettings,
  type AdminDashboard,
  type BoardLayout,
} from "@workspace/api-client-react";
import { Check, Copy, ExternalLink, HeartHandshake, Pause, Play, Printer, Settings2, Share2 } from "lucide-react";
import { Link } from "wouter";
import { moneyWithCode, screenUrl, shortTvLink } from "@/lib/format";
import { drawImpactCard, impactHeadline } from "@/lib/share-card";
import { InstallGuide } from "@/components/install-guide";
import { DASHBOARD, DEMO_TOUR, SETUP } from "@workspace/content";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 AM – 11 PM

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

function hourLabel(h: number): string {
  if (h === 0) return "12 AM";
  if (h === 12) return "12 PM";
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

// ---------- pieces ----------

function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`rounded-xl border border-card-border bg-card p-6 md:p-7 ${className}`}>{children}</section>;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{children}</p>;
}

function Stat({ label, value, testId }: { label: string; value: number | string; testId: string }) {
  return (
    <div className="rounded-xl border border-card-border bg-card px-5 py-5">
      <p data-testid={testId} className="font-serif text-5xl font-semibold leading-none text-foreground">{value}</p>
      <p className="mt-2 text-sm text-muted-foreground leading-snug">{label}</p>
    </div>
  );
}

function ScreenStatus({ d }: { d: AdminDashboard }) {
  const timeFmt = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const dayFmt = (iso: string) => {
    const t = new Date(iso);
    const today = new Date();
    return t.toDateString() === today.toDateString() ? timeFmt(iso) : `${t.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}, ${timeFmt(iso)}`;
  };
  let dot = "bg-muted-foreground/40";
  let text: ReactNode = DASHBOARD.screenNeverSeen;
  let tone = "text-muted-foreground";
  if (d.board.paused) {
    dot = "bg-accent";
    tone = "text-accent";
    text = DASHBOARD.screenPaused;
  } else if (d.online && d.lastSeenAt) {
    dot = "bg-emerald-600";
    tone = "text-emerald-700";
    text = DASHBOARD.screenOn(ago(d.lastSeenAt));
  } else if (d.lastSeenAt) {
    dot = "bg-red-600";
    tone = "text-red-700";
    text = DASHBOARD.screenOff(dayFmt(d.lastSeenAt));
  }
  return (
    <div data-testid="status-screen" className="flex items-center gap-3">
      <span className={`relative flex h-3 w-3`}>
        <span className={`h-3 w-3 rounded-full ${dot}`} />
      </span>
      <span className={`font-semibold ${tone}`}>{text}</span>
    </div>
  );
}

function DailyBars({ d }: { d: AdminDashboard }) {
  const max = Math.max(1, ...d.daily.map((x) => x.scans));
  const total = d.daily.reduce((s, x) => s + x.scans, 0);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h3 className="font-serif text-2xl font-semibold">{DASHBOARD.chartScans}</h3>
        <span className="text-sm text-muted-foreground">{total} scans</span>
      </div>
      <div className="mt-5 flex items-end gap-[3px] h-44" data-testid="chart-daily">
        {d.daily.map((x) => {
          const dt = new Date(`${x.date}T12:00:00`);
          const fri = dt.getDay() === 5;
          return (
            <div key={x.date} className="group relative flex-1 h-full flex items-end" title={`${dt.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}: ${x.scans} scans`}>
              <div className={`w-full rounded-t-[3px] ${fri ? "bg-accent" : "bg-primary/75"}`} style={{ height: `${Math.max(2, (x.scans / max) * 100)}%` }} />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{new Date(`${d.daily[0]?.date}T12:00:00`).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-accent" /> Fridays</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function BusiestTimes({ d }: { d: AdminDashboard }) {
  const grid = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of d.busiest) m.set(`${b.weekday}-${b.hour}`, b.scans);
    return m;
  }, [d.busiest]);
  const max = Math.max(1, ...d.busiest.map((b) => b.scans));
  const top = [...d.busiest].sort((a, b) => b.scans - a.scans)[0];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 flex-wrap">
        <h3 className="font-serif text-2xl font-semibold">{DASHBOARD.chartBusiest}</h3>
        {top && <span className="text-sm text-muted-foreground">Busiest: <strong className="text-foreground">{WEEKDAYS[top.weekday]} {hourLabel(top.hour)}</strong></span>}
      </div>
      <div className="mt-5 overflow-x-auto" data-testid="chart-busiest">
        <div className="grid gap-[3px] min-w-[560px]" style={{ gridTemplateColumns: `2.6rem repeat(${HOURS.length}, 1fr)` }}>
          <span />
          {HOURS.map((h) => <span key={h} className="text-[10px] text-muted-foreground text-center">{h % 3 === 0 ? hourLabel(h).replace(" ", "") : ""}</span>)}
          {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
            <Row key={wd} wd={wd} grid={grid} max={max} />
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Local time ({d.timezone.replace("America/", "").replace("_", " ")}), last 4 weeks. Darker means more scans.</p>
    </div>
  );
}

function Row({ wd, grid, max }: { wd: number; grid: Map<string, number>; max: number }) {
  return (
    <>
      <span className={`text-xs self-center ${wd === 5 ? "font-semibold text-accent" : "text-muted-foreground"}`}>{WEEKDAYS[wd]}</span>
      {HOURS.map((h) => {
        const n = grid.get(`${wd}-${h}`) ?? 0;
        const a = n === 0 ? 0 : 0.12 + 0.88 * (n / max);
        return <span key={h} title={`${WEEKDAYS[wd]} ${hourLabel(h)}: ${n} scans`} className="h-6 rounded-[3px]" style={{ background: n ? `hsl(145 40% 30% / ${a})` : "hsl(0 0% 93%)" }} />;
      })}
    </>
  );
}

function NeedsTable({ d }: { d: AdminDashboard }) {
  return (
    <div>
      <h3 className="font-serif text-2xl font-semibold">{DASHBOARD.chartNeeds}</h3>
      <ul className="mt-4 divide-y divide-card-border" data-testid="list-needs">
        {d.needs.map((n) => (
          <li key={n.id} data-testid={`row-need-${n.id}`} className="py-3.5 flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-foreground leading-snug">{n.sentence}</p>
              <p className="text-xs text-muted-foreground mt-1">{n.neighbourhood} · {Math.round(n.percentFunded)}% of {moneyWithCode(n.goal, n.currency)}</p>
            </div>
            <span className="w-16 text-right shrink-0">
              <span className="font-semibold text-foreground">{n.scans}</span>
              <span className="block text-xs text-muted-foreground">scans</span>
            </span>
            <span className={`shrink-0 w-14 text-center rounded-full px-2.5 py-1 text-xs font-semibold ${n.status === "met" ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}>
              {n.status === "met" ? "Met" : "Open"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShareImpact({ d }: { d: AdminDashboard }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const headline = impactHeadline(d.board.masjidName, d.stats.metThisMonth);

  const make = async () => {
    setBusy(true);
    try {
      const blob = await drawImpactCard({ masjidName: d.board.masjidName, met: d.stats.metThisMonth, people: d.stats.uniquePeopleThisMonth, place: d.board.placeName });
      const file = new File([blob], "zakat-impact.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], text: headline }); } catch { /* cancelled */ }
      }
      setUrl(URL.createObjectURL(blob));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="bg-gradient-to-br from-card to-secondary/60">
      <Eyebrow>{DASHBOARD.buttons.share}</Eyebrow>
      <p className="font-serif text-2xl font-semibold mt-1 leading-snug">"{headline}"</p>
      <p className="text-sm text-muted-foreground mt-2">Creates a clean square image for WhatsApp or social media.</p>
      <button type="button" data-testid="button-share-impact" onClick={make} disabled={busy}
        className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-5 py-2.5 font-semibold hover:bg-primary/90 disabled:opacity-60">
        <Share2 className="h-4 w-4" /> {busy ? "Creating…" : DASHBOARD.buttons.share}
      </button>
      {url && (
        <div className="mt-5 flex items-start gap-4">
          <img src={url} alt={headline} className="w-40 rounded-lg border border-card-border shadow-sm" data-testid="img-impact" />
          <a href={url} download="zakat-impact.png" className="text-sm font-semibold text-primary underline underline-offset-4">Download image</a>
        </div>
      )}
    </Card>
  );
}

function Settings({ d, token }: { d: AdminDashboard; token: string | null }) {
  const qc = useQueryClient();
  const b = d.board;
  const [masjidName, setMasjidName] = useState(b.masjidName);
  const [postalCode, setPostalCode] = useState(b.postalCode);
  const [radius, setRadius] = useState(String(b.radiusKm));
  const [layout, setLayout] = useState<BoardLayout>(b.layout);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const update = useUpdateBoardSettings();

  const save = (data: Parameters<typeof update.mutate>[0]["data"], okText: string) => {
    setMsg(null);
    if (!token) return setMsg({ ok: false, text: DEMO_TOUR.readOnly });
    update.mutate({ token, data }, {
      onSuccess: () => {
        setMsg({ ok: true, text: okText });
        qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey(token!) });
      },
      onError: (err) => setMsg({ ok: false, text: err?.data?.error ?? "Could not save. Please try again." }),
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = Number(radius);
    if (!masjidName.trim() || masjidName.trim().length > 60) return setMsg({ ok: false, text: "Masjid name must be 1 to 60 characters." });
    if (!Number.isFinite(r) || r < 1 || r > 100) return setMsg({ ok: false, text: SETUP.errors.radius });
    save({ masjidName: masjidName.trim(), postalCode: postalCode.trim(), radiusKm: Math.round(r), layout }, "Saved. Your TV will show the changes on its next refresh (within 10 minutes).");
  };

  const field = "w-full rounded-md border border-input bg-background px-3.5 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
  const label = "block text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1.5";

  return (
    <Card className="scroll-mt-6" id="settings">
      <Eyebrow>Settings</Eyebrow>
      <h3 className="font-serif text-2xl font-semibold mt-1">Your screen</h3>

      <div className={`mt-5 flex items-center justify-between gap-4 rounded-lg px-4 py-3 ${b.paused ? "bg-accent/10 border border-accent/40" : "bg-secondary/70"}`}>
        <div>
          <p className="font-semibold">{b.paused ? "Screen is paused" : "Screen is showing needs"}</p>
          <p className="text-sm text-muted-foreground">{b.paused ? "The TV shows a calm \"paused\" card." : "Pause it during events or khutbah."}</p>
        </div>
        <button type="button" data-testid="button-toggle-pause" disabled={update.isPending}
          onClick={() => save({ paused: !b.paused }, b.paused ? "Resumed. The TV will show needs again on its next refresh." : "Paused. The TV will show the paused card on its next refresh.")}
          className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold ${b.paused ? "bg-primary text-primary-foreground" : "border border-input bg-card hover:border-primary"}`}>
          {b.paused ? <><Play className="h-4 w-4" /> {DASHBOARD.buttons.resume}</> : <><Pause className="h-4 w-4" /> {DASHBOARD.buttons.pause}</>}
        </button>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <div>
          <label className={label} htmlFor="s-name">Masjid name</label>
          <input id="s-name" data-testid="input-settings-name" className={field} value={masjidName} maxLength={60} onChange={(e) => setMasjidName(e.target.value)} />
        </div>
        <div className="grid grid-cols-[1.4fr_1fr] gap-3">
          <div>
            <label className={label} htmlFor="s-postal">{SETUP.labels.postalCode}</label>
            <input id="s-postal" data-testid="input-settings-postal" className={field} value={postalCode} maxLength={12} onChange={(e) => setPostalCode(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="s-radius">{SETUP.labels.radius}</label>
            <input id="s-radius" data-testid="input-settings-radius" type="number" min={1} max={100} className={field} value={radius} onChange={(e) => setRadius(e.target.value)} />
          </div>
        </div>
        <div>
          <span className={label}>{SETUP.labels.layout}</span>
          <div className="grid grid-cols-2 gap-2">
            {(["board", "single", "vertical", "horizontal"] as const).map((v) => [v, SETUP.layouts[v].name] as const).map(([v, t]) => (
              <button type="button" key={v} data-testid={`button-settings-layout-${v}`} onClick={() => setLayout(v)}
                className={`rounded-md border px-3 py-2.5 text-sm font-semibold ${layout === v ? "border-primary bg-primary/5 text-primary" : "border-input hover:border-primary/40"}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        {msg && <p data-testid="text-settings-msg" className={`rounded-md px-3.5 py-2.5 text-sm ${msg.ok ? "bg-primary/8 text-primary" : "bg-destructive/10 text-destructive"}`}>{msg.text}</p>}
        <button type="submit" data-testid="button-save-settings" disabled={update.isPending}
          className="w-full rounded-md bg-primary text-primary-foreground py-3 font-semibold hover:bg-primary/90 disabled:opacity-60">
          {update.isPending ? "Saving…" : "Save settings"}
        </button>
      </form>
    </Card>
  );
}

function Links({ d }: { d: AdminDashboard }) {
  const [copied, setCopied] = useState(false);
  const short = shortTvLink(d.board.shortCode);
  return (
    <Card>
      <Eyebrow>Screen link</Eyebrow>
      <p className="text-sm text-muted-foreground mt-2">On the TV, type</p>
      <p className="font-mono text-sm text-muted-foreground break-all">{short.replace(d.board.shortCode, "")}</p>
      <p data-testid="text-dashboard-code" className="text-4xl font-bold tracking-[0.12em]">{d.board.shortCode}</p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(`https://${short}`); setCopied(true); } catch { /* ignore */ } }}
          className="inline-flex items-center gap-2 rounded-md border border-input px-3.5 py-2 text-sm font-semibold hover:border-primary">
          {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
        </button>
        <a href={screenUrl(d.board.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md border border-input px-3.5 py-2 text-sm font-semibold hover:border-primary">
          <ExternalLink className="h-4 w-4" /> Open screen
        </a>
      </div>
    </Card>
  );
}

function Actions({ d }: { d: AdminDashboard }) {
  const btn = "inline-flex items-center gap-2 rounded-md border border-input bg-card px-3.5 py-2 text-sm font-semibold hover:border-primary";
  return (
    <div className="flex flex-wrap gap-2">
      <Link href={`/poster/${d.board.shortCode}`} data-testid="link-dashboard-poster" className={btn}><Printer className="h-4 w-4" /> {DASHBOARD.buttons.poster}</Link>
      <a href="#settings" data-testid="link-dashboard-settings" className={btn}><Settings2 className="h-4 w-4" /> {DASHBOARD.buttons.settings}</a>
    </div>
  );
}

function Refer() {
  return (
    <Card>
      <h3 className="font-serif text-2xl font-semibold leading-snug">{DASHBOARD.referHeading}</h3>
      <p className="text-sm text-muted-foreground mt-2">{DASHBOARD.referText}</p>
      <a href={DASHBOARD.referUrl} target="_blank" rel="noreferrer" data-testid="link-refer-case"
        className="mt-4 inline-flex items-center gap-2 rounded-md bg-accent text-accent-foreground px-5 py-2.5 font-semibold hover:bg-accent/90">
        <HeartHandshake className="h-4 w-4" /> {DASHBOARD.referButton}
      </a>
    </Card>
  );
}

// ---------- page ----------

export default function Admin() {
  const { token = "" } = useParams<{ token: string }>();
  const { data: d, isLoading, error } = useGetAdminDashboard(token, {
    query: { queryKey: getGetAdminDashboardQueryKey(token), retry: false, refetchInterval: 60_000 },
  });
  return <Dashboard d={d} isLoading={isLoading} errorText={error ? (error.data?.error ?? "Please check the link you saved.") : null} token={token} />;
}

/** /demo/dashboard — the demo masjid's dashboard for the tour, read-only. */
export function DemoDashboard() {
  const { data: d, isLoading, error } = useGetDemoDashboard({
    query: { queryKey: getGetDemoDashboardQueryKey(), retry: false, refetchInterval: 60_000 },
  });
  return <Dashboard d={d} isLoading={isLoading} errorText={error ? (error.data?.error ?? "The demo isn't available.") : null} token={null} />;
}

function Dashboard({ d, isLoading, errorText, token }: { d: AdminDashboard | undefined; isLoading: boolean; errorText: string | null; token: string | null }) {
  // Deep links like #install or #settings.
  useEffect(() => {
    if (d && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [d]);

  if (isLoading) return <div className="min-h-[100dvh] grid place-items-center text-muted-foreground">Loading your dashboard…</div>;
  if (errorText || !d) {
    return (
      <div className="min-h-[100dvh] grid place-items-center px-6 text-center">
        <div>
          <h1 className="font-serif text-4xl font-semibold">This admin link isn't working</h1>
          <p className="text-muted-foreground mt-3">{errorText}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full">
      <div className="mx-auto max-w-6xl px-5 md:px-8 py-10 md:py-14 fade-in">
        {!token && <p data-testid="text-demo-readonly" className="mb-6 rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-foreground">{DEMO_TOUR.readOnly}</p>}
        <header className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Eyebrow>{DASHBOARD.title}</Eyebrow>
            <h1 data-testid="text-dashboard-name" className="font-serif text-5xl md:text-6xl font-semibold leading-[1.02] mt-2">{d.board.masjidName}</h1>
            <p data-testid="text-dashboard-headline" className="font-serif text-2xl text-primary mt-2">{DASHBOARD.headline(d.stats.metThisMonth)}</p>
            <p className="text-muted-foreground mt-1">{d.board.placeName} · within {d.board.radiusKm} km · {SETUP.layouts[d.board.layout].name}</p>
          </div>
          <div className="rounded-xl border border-card-border bg-card px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-1.5">Is my screen on?</p>
            <ScreenStatus d={d} />
          </div>
        </header>
        <div className="arch-rule my-8" />

        {d.stats.scansThisMonth === 0 && <p data-testid="text-dashboard-empty" className="mb-4 rounded-lg bg-secondary/70 px-4 py-3 text-muted-foreground">{DASHBOARD.empty}</p>}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat testId="stat-met" value={d.stats.metOnScreen} label={DASHBOARD.cards.metOnScreen} />
          <Stat testId="stat-people" value={d.stats.uniquePeopleThisMonth} label={DASHBOARD.cards.people} />
          <Stat testId="stat-scans" value={d.stats.scansThisMonth} label={DASHBOARD.cards.scans} />
          <Stat testId="stat-open" value={d.stats.openNeeds} label={DASHBOARD.cards.waiting} />
        </div>

        <p data-testid="text-followers" className="mt-4 text-sm text-muted-foreground">
          {DASHBOARD.followers(d.followers)}
        </p>

        <div className="mt-6 grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            <Card><DailyBars d={d} /></Card>
            <Card><BusiestTimes d={d} /></Card>
            <Card>
              <Eyebrow>{DASHBOARD.moneyLabel}</Eyebrow>
              <p data-testid="text-raised" className="font-serif text-5xl font-semibold mt-2">{moneyWithCode(d.raised.amount, d.raised.currency)}</p>
              <p className="text-sm text-muted-foreground mt-2">Total raised so far for the {d.raised.needCount} {d.raised.needCount === 1 ? "need" : "needs"} your screen shows, from everyone who gave.</p>
            </Card>
            <Card><NeedsTable d={d} /></Card>
          </div>
          <div className="space-y-6 min-w-0">
            <Actions d={d} />
            <ShareImpact d={d} />
            <Refer />
            <Settings d={d} token={token} />
            <Links d={d} />
          </div>
        </div>

        <div className="mt-6 scroll-mt-6">
          <InstallGuide shortLink={shortTvLink(d.board.shortCode)} code={d.board.shortCode} />
        </div>

        {d.hasDemoData && <p data-testid="text-demo-data" className="mt-6 text-xs text-muted-foreground">{DASHBOARD.demoData}</p>}
      </div>
    </div>
  );
}
