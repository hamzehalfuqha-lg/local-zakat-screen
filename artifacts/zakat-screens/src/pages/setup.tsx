import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useCreateBoard, useGetBoardScreen, getGetBoardScreenQueryKey, type Board, type BoardLayout } from "@workspace/api-client-react";
import { Check, Copy, KeyRound, Monitor, Printer } from "lucide-react";
import { SETUP, SETUP_RESULT } from "@workspace/content";
import { adminUrl, screenUrl, shortTvLink } from "@/lib/format";
import { InstallGuide } from "@/components/install-guide";

export default function Setup() {
  const [, setLocation] = useLocation();
  const [masjidName, setMasjidName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [radius, setRadius] = useState("25");
  const [layout, setLayout] = useState<BoardLayout>("board");
  const [board, setBoard] = useState<Board | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [adminCopied, setAdminCopied] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateBoard();
  // After setup, count the needs the new screen will show.
  const screen = useGetBoardScreen(board?.id ?? "", { query: { enabled: !!board, queryKey: getGetBoardScreenQueryKey(board?.id ?? ""), retry: 1 } });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const r = Number(radius);
    if (!masjidName.trim()) return setFormError(SETUP.errors.name);
    if (masjidName.trim().length > 60) return setFormError(SETUP.errors.nameTooLong);
    if (postalCode.trim().length < 3) return setFormError(SETUP.errors.postcode);
    if (!Number.isFinite(r) || r < 1 || r > 100) return setFormError(SETUP.errors.radius);
    create.mutate(
      { data: { masjidName: masjidName.trim(), postalCode: postalCode.trim(), radiusKm: Math.round(r), layout } },
      {
        onSuccess: (r) => { setBoard(r.board); setAdminToken(r.adminToken); setCopied(false); setAdminCopied(false); },
        onError: (err) => {
          const msg = err?.data?.error;
          setFormError(msg ?? (err?.status === 422 ? SETUP.postcodeError : SETUP.errors.generic));
        },
      },
    );
  };

  const url = board ? screenUrl(board.id) : "";
  const admin = adminToken ? adminUrl(adminToken) : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };
  const copyAdmin = async () => {
    try { await navigator.clipboard.writeText(admin); setAdminCopied(true); } catch { /* ignore */ }
  };
  const openFull = () => {
    if (!board) return;
    try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* ignore */ }
    setLocation(`/b/${board.id}`);
  };

  const field = "w-full rounded-md border border-input bg-card px-4 py-3 text-lg outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
  const label = "block text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-2";

  return (
    <div className="min-h-[100dvh] w-full">
      <div className="mx-auto max-w-5xl px-6 py-12 md:py-20 grid md:grid-cols-[1fr_1.1fr] gap-12">
        <div className="fade-in">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">{SETUP.eyebrow}</p>
          <p lang="ar" dir="rtl" data-testid="text-arabic-line" className="font-arabic text-accent text-3xl mt-5 text-left" style={{ textAlign: "left" }}>{SETUP.arabic}</p>
          <h1 className="font-serif text-5xl md:text-6xl font-semibold leading-[1.02] mt-3 text-foreground">{SETUP.headline}</h1>
          <div className="arch-rule my-8 max-w-xs" />
          <p className="text-lg text-muted-foreground leading-relaxed max-w-md">{SETUP.body}</p>
          <ol className="mt-8 space-y-3 text-muted-foreground">
            {SETUP.steps.map((t, i) => (
              <li key={t} className="flex gap-4 items-baseline">
                <span className="font-serif text-2xl text-primary w-6">{i + 1}</span><span>{t}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="fade-in">
          {!board && (
          <form onSubmit={submit} className="rounded-xl border border-card-border bg-card p-7 md:p-9 shadow-[0_1px_0_hsl(38_22%_80%),0_20px_40px_-24px_hsl(186_52%_22%/0.25)] space-y-6">
            <div>
              <label className={label} htmlFor="masjid">{SETUP.labels.masjidName}</label>
              <input id="masjid" data-testid="input-masjid-name" className={field} value={masjidName} maxLength={60} onChange={(e) => setMasjidName(e.target.value)} placeholder="Masjid Al-Noor" />
            </div>
            <div className="grid grid-cols-[1.4fr_1fr] gap-4">
              <div>
                <label className={label} htmlFor="postal">{SETUP.labels.postalCode}</label>
                <input id="postal" data-testid="input-postal-code" className={field} value={postalCode} maxLength={12} onChange={(e) => setPostalCode(e.target.value)} placeholder="M5V or 48126" />
              </div>
              <div>
                <label className={label} htmlFor="radius">{SETUP.labels.radius}</label>
                <input id="radius" data-testid="input-radius" type="number" min={1} max={100} className={field} value={radius} onChange={(e) => setRadius(e.target.value)} />
              </div>
            </div>
            <div>
              <span className={label}>{SETUP.labels.layout}</span>
              <div className="grid grid-cols-2 gap-3">
                {(["board", "single"] as const).map((v) => (
                  <button type="button" key={v} data-testid={`button-layout-${v}`} onClick={() => setLayout(v)}
                    className={`text-left rounded-lg border p-4 transition-colors ${layout === v ? "border-primary bg-primary/5" : "border-input hover:border-primary/40"}`}>
                    <div className="font-serif text-xl font-semibold">{SETUP.layouts[v].name}</div>
                    <div className="text-sm text-muted-foreground mt-1">{SETUP.layouts[v].description}</div>
                  </button>
                ))}
              </div>
            </div>
            {formError && <p data-testid="text-form-error" className="rounded-md bg-destructive/10 text-destructive px-4 py-3 text-sm">{formError}</p>}
            <div>
              <button type="submit" data-testid="button-create-board" disabled={create.isPending}
                className="w-full rounded-md bg-primary text-primary-foreground py-3.5 text-base font-semibold tracking-wide hover:bg-primary/90 disabled:opacity-60 transition-colors">
                {create.isPending ? SETUP.buttonBusy : SETUP.button}
              </button>
              <p className="mt-3 text-center text-sm text-muted-foreground">{SETUP.underButton}</p>
            </div>
            <p className="text-center">
              <Link href={`/b/${SETUP.demoBoardId}`} data-testid="link-demo" className="text-sm font-semibold text-primary underline underline-offset-4">{SETUP.demoLink}</Link>
              <span className="text-muted-foreground"> · </span>
              <Link href="/demo" data-testid="link-tour" className="text-sm font-semibold text-primary underline underline-offset-4">{SETUP.tourLink}</Link>
            </p>
          </form>
          )}

          {board && (
            <div data-testid="panel-board-created" className="fade-in rounded-xl border border-accent/40 bg-secondary/60 p-7">
              <h2 className="font-serif text-4xl font-semibold leading-tight">{SETUP_RESULT.headline}</h2>
              <p data-testid="text-found" className="mt-2 text-lg text-muted-foreground min-h-[1.75rem]">
                {screen.data ? SETUP_RESULT.found(screen.data.needs.length, board.radiusKm, board.placeName) : "\u00a0"}
              </p>
              <div className="arch-rule my-5" />
              <div className="rounded-lg border border-card-border bg-card px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{SETUP_RESULT.shortLinkHeading}</p>
                <p data-testid="text-short-link" className="mt-1 font-mono text-lg text-muted-foreground break-all">
                  {shortTvLink("")}<span data-testid="text-short-code" className="block font-sans text-5xl font-bold tracking-[0.12em] text-foreground mt-1">{board.shortCode}</span>
                </p>
              </div>
              <input readOnly data-testid="text-screen-url" value={url} onFocus={(e) => e.target.select()} className="mt-4 w-full rounded-md border border-input bg-card px-3 py-2.5 font-mono text-sm" />
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button type="button" data-testid="button-open-fullscreen" onClick={openFull}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-primary text-primary-foreground px-3 py-3 text-sm font-semibold hover:bg-primary/90">
                  <Monitor className="h-4 w-4 shrink-0" /> {SETUP_RESULT.openHere}
                </button>
                <button type="button" data-testid="button-copy-url" onClick={copy}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-input bg-card px-3 py-3 text-sm font-semibold hover:border-primary">
                  {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}{copied ? SETUP_RESULT.copied : SETUP_RESULT.copyLink}
                </button>
                <Link href={`/poster/${board.shortCode}`} data-testid="link-print-poster"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-input bg-card px-3 py-3 text-sm font-semibold hover:border-primary">
                  <Printer className="h-4 w-4" /> {SETUP_RESULT.printPoster}
                </Link>
              </div>
            </div>
          )}

          {board && adminToken && (
            <div data-testid="panel-admin-link" className="fade-in mt-6 rounded-xl border-2 border-primary/40 bg-card p-7">
              <div className="flex items-start gap-3">
                <KeyRound className="h-5 w-5 text-primary mt-1 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-2xl font-semibold leading-tight">{SETUP_RESULT.privateHeading}</p>
                  <p className="text-sm text-muted-foreground mt-2">{SETUP_RESULT.privateText}</p>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <input readOnly data-testid="text-admin-url" value={admin} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 rounded-md border border-input bg-background px-3 py-2.5 font-mono text-xs" />
                <button type="button" data-testid="button-copy-admin-url" onClick={copyAdmin} className="inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-4 text-sm font-semibold hover:bg-primary/90 whitespace-nowrap">
                  {adminCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{adminCopied ? SETUP_RESULT.copied : SETUP_RESULT.copyPrivate}
                </button>
              </div>
            </div>
          )}

          {board && (
            <a href="#install" data-testid="link-install-guide" className="mt-5 inline-block text-sm font-semibold text-primary underline underline-offset-4">{SETUP_RESULT.installLink}</a>
          )}
        </div>
      </div>
      {board && (
        <div className="mx-auto max-w-5xl px-6 pb-16 fade-in">
          <InstallGuide shortLink={shortTvLink(board.shortCode)} code={board.shortCode} />
        </div>
      )}
    </div>
  );
}
