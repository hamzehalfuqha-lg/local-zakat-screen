import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  useCreateBoard,
  useGetScreenPreview,
  getGetScreenPreviewQueryKey,
  type Board,
  type BoardLayout,
} from "@workspace/api-client-react";
import { ArrowRight, Check, Copy, KeyRound, Monitor, Printer, Tv } from "lucide-react";
import { SETUP, SETUP_RESULT } from "@workspace/content";
import { adminUrl, shortTvLink } from "@/lib/format";
import { InstallGuide } from "@/components/install-guide";

/**
 * Setup in four steps, results before any form:
 * 1. postcode → 2. live preview of the screen → 3. masjid name + style → 4. screen link.
 */
export default function Setup() {
  const [postcodeInput, setPostcodeInput] = useState("");
  const [postcode, setPostcode] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [board, setBoard] = useState<Board | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const params = { postalCode: postcode ?? "" };
  const preview = useGetScreenPreview(params, {
    query: { enabled: !!postcode, queryKey: getGetScreenPreviewQueryKey(params), retry: false, staleTime: 5 * 60_000 },
  });
  const [postcodeError, setPostcodeError] = useState<string | null>(null);
  useEffect(() => {
    if (preview.error) setPostcodeError(preview.error.data?.error ?? SETUP.postcodeError);
  }, [preview.error]);

  const lookUp = (e: React.FormEvent) => {
    e.preventDefault();
    setPostcodeError(null);
    setShowForm(false);
    const v = postcodeInput.trim();
    if (v.length < 3) return setPostcodeError(SETUP.errors.postcode);
    setPostcode(v.toUpperCase());
  };

  if (board && adminToken) return <Result board={board} adminToken={adminToken} />;

  const data = preview.data && !preview.error ? preview.data : null;
  const field = "w-full rounded-md border border-input bg-card px-4 py-3 text-lg outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

  return (
    <div className="min-h-[100dvh] w-full">
      <main className="mx-auto max-w-4xl px-5 py-10 md:py-16">
        {/* Step 1 */}
        <section className="text-center fade-in">
          <h1 data-testid="text-headline" className="font-serif text-4xl md:text-6xl font-semibold leading-[1.05] text-foreground">{SETUP.headline}</h1>
          <p className="mt-4 text-lg md:text-xl text-muted-foreground">{SETUP.sub}</p>
          <form onSubmit={lookUp} className="mx-auto mt-8 max-w-2xl">
            <label htmlFor="postal" className="block text-left text-sm font-semibold text-foreground mb-2">{SETUP.postcodeLabel}</label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input id="postal" data-testid="input-postal-code" value={postcodeInput} maxLength={12} autoComplete="postal-code"
                onChange={(e) => setPostcodeInput(e.target.value)} placeholder={SETUP.postcodePlaceholder}
                className="flex-1 min-w-0 rounded-lg border-2 border-input bg-card px-5 py-4 text-2xl font-semibold tracking-wide outline-none focus:border-primary focus:ring-4 focus:ring-primary/15" />
              <button type="submit" data-testid="button-see-needs" disabled={!!postcode && preview.isFetching}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground px-7 py-4 text-lg font-semibold hover:bg-primary/90 disabled:opacity-60 whitespace-nowrap">
                {postcode && preview.isFetching ? SETUP.postcodeBusy : SETUP.postcodeButton} <ArrowRight className="h-5 w-5" />
              </button>
            </div>
            {postcodeError && <p data-testid="text-postcode-error" className="mt-3 rounded-md bg-destructive/10 text-destructive px-4 py-3 text-sm text-left">{postcodeError}</p>}
          </form>
        </section>

        {/* Step 1 (before a postcode): what the screen looks like */}
        {!data && (
          <section className="mt-12 fade-in">
            <p className="text-center text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-3">{SETUP.exampleLabel}</p>
            <TvFrame>
              <img data-testid="img-example-screen" src={`${import.meta.env.BASE_URL}example-screen.jpg`} alt={SETUP.exampleAlt} className="block w-full h-full object-cover" />
            </TvFrame>
            <p className="mt-6 text-center">
              <Link href={`/b/${SETUP.demoBoardId}`} data-testid="link-demo" className="font-semibold text-primary underline underline-offset-4">{SETUP.demoLink}</Link>
              <span className="text-muted-foreground"> · </span>
              <Link href="/demo" data-testid="link-tour" className="font-semibold text-primary underline underline-offset-4">{SETUP.tourLink}</Link>
            </p>
          </section>
        )}

        {/* Step 2: live preview */}
        {data && postcode && (
          <section data-testid="panel-preview" className="mt-12 fade-in">
            <p data-testid="text-found" className="text-center font-serif text-3xl md:text-4xl font-semibold text-foreground">
              {data.needs.length > 0 ? SETUP.found(data.needs.length) : SETUP.foundNone}
            </p>
            <p className="mt-2 text-center text-sm text-muted-foreground">{SETUP.previewNote(data.board.placeName)}</p>
            <div className="mt-5"><LivePreview postcode={postcode} /></div>
            {!showForm && (
              <div className="mt-8 text-center">
                <button type="button" data-testid="button-put-on-screen" onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-8 py-4 text-lg font-semibold hover:bg-primary/90">
                  <Tv className="h-5 w-5" /> {SETUP.continueButton}
                </button>
              </div>
            )}
          </section>
        )}

        {/* Step 3: short form */}
        {data && postcode && showForm && (
          <DetailsForm postcode={postcode} field={field} onCreated={(b, t) => { setBoard(b); setAdminToken(t); window.scrollTo(0, 0); }} />
        )}
      </main>
    </div>
  );
}

/** A simple TV outline around 16:9 content. */
function TvFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-xl bg-[#1b1f1f] p-2 md:p-3 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.45)]">
        <div className="aspect-video overflow-hidden rounded-md bg-background">{children}</div>
      </div>
      <div className="mx-auto h-3 w-24 rounded-b-md bg-[#1b1f1f]/80" />
    </div>
  );
}

/** The real screen for this postcode, rendered at 1920×1080 in an iframe and scaled to fit. */
function LivePreview({ postcode }: { postcode: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / 1920);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <TvFrame>
      <div ref={box} className="relative w-full h-full">
        <iframe title="Live preview of your screen" data-testid="iframe-preview" src={`${import.meta.env.BASE_URL}preview/${encodeURIComponent(postcode)}`}
          tabIndex={-1} className="absolute left-0 top-0 border-0 pointer-events-none origin-top-left"
          style={{ width: 1920, height: 1080, transform: `scale(${scale})` }} />
      </div>
    </TvFrame>
  );
}

function DetailsForm({ postcode, field, onCreated }: { postcode: string; field: string; onCreated: (b: Board, token: string) => void }) {
  const [masjidName, setMasjidName] = useState("");
  const [layout, setLayout] = useState<BoardLayout>("board");
  const [error, setError] = useState<string | null>(null);
  const create = useCreateBoard();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    ref.current?.querySelector("input")?.focus({ preventScroll: true });
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const name = masjidName.trim();
    if (!name) return setError(SETUP.errors.name);
    if (name.length > 60) return setError(SETUP.errors.nameTooLong);
    create.mutate(
      { data: { masjidName: name, postalCode: postcode, radiusKm: SETUP.defaultRadiusKm, layout } },
      {
        onSuccess: (r) => onCreated(r.board, r.adminToken),
        onError: (err) => setError(err?.data?.error ?? (err?.status === 422 ? SETUP.postcodeError : SETUP.errors.generic)),
      },
    );
  };

  return (
    <form ref={ref} onSubmit={submit} data-testid="form-details"
      className="mx-auto mt-10 max-w-2xl rounded-xl border border-card-border bg-card p-6 md:p-8 shadow-[0_20px_40px_-24px_hsl(186_52%_22%/0.25)] space-y-6 fade-in">
      <h2 className="font-serif text-3xl font-semibold">{SETUP.formHeading}</h2>
      <div>
        <label className="block text-sm font-semibold mb-2" htmlFor="masjid">{SETUP.labels.masjidName}</label>
        <input id="masjid" data-testid="input-masjid-name" className={field} value={masjidName} maxLength={60}
          onChange={(e) => setMasjidName(e.target.value)} placeholder={SETUP.namePlaceholder} />
      </div>
      <div>
        <span className="block text-sm font-semibold mb-2">{SETUP.labels.layout}</span>
        <div className="grid sm:grid-cols-2 gap-3">
          {(["board", "single"] as const).map((v) => (
            <button type="button" key={v} data-testid={`button-layout-${v}`} onClick={() => setLayout(v)} aria-pressed={layout === v}
              className={`text-left rounded-lg border-2 p-4 transition-colors ${layout === v ? "border-primary bg-primary/5" : "border-input hover:border-primary/40"}`}>
              <div className="font-semibold text-lg">{SETUP.layouts[v].name}</div>
              <div className="text-sm text-muted-foreground mt-1">{SETUP.layouts[v].description}</div>
            </button>
          ))}
        </div>
      </div>
      {error && <p data-testid="text-form-error" className="rounded-md bg-destructive/10 text-destructive px-4 py-3 text-sm">{error}</p>}
      <div>
        <button type="submit" data-testid="button-create-board" disabled={create.isPending}
          className="w-full rounded-lg bg-primary text-primary-foreground py-4 text-lg font-semibold hover:bg-primary/90 disabled:opacity-60">
          {create.isPending ? SETUP.buttonBusy : SETUP.button}
        </button>
        <p className="mt-3 text-center text-sm text-muted-foreground">{SETUP.underButton}</p>
      </div>
    </form>
  );
}

/** Step 4: the screen link, large, plus the private admin link. */
function Result({ board, adminToken }: { board: Board; adminToken: string }) {
  const [, setLocation] = useLocation();
  const [copied, setCopied] = useState(false);
  const [adminCopied, setAdminCopied] = useState(false);
  const link = shortTvLink(board.shortCode);
  const admin = adminUrl(adminToken);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${window.location.protocol}//${link}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };
  const copyAdmin = async () => {
    try { await navigator.clipboard.writeText(admin); setAdminCopied(true); } catch { /* ignore */ }
  };
  const openNow = () => {
    try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* ignore */ }
    setLocation(`/b/${board.id}`);
  };
  const btn = "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3.5 text-base font-semibold";

  return (
    <div className="min-h-[100dvh] w-full">
      <main className="mx-auto max-w-3xl px-5 py-10 md:py-16 fade-in">
        <div data-testid="panel-board-created" className="rounded-xl border border-card-border bg-card p-6 md:p-9 shadow-[0_20px_40px_-24px_hsl(186_52%_22%/0.25)]">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><Check className="h-4 w-4" /> {board.masjidName}</p>
          <h1 className="mt-2 font-serif text-4xl md:text-5xl font-semibold leading-tight">{SETUP_RESULT.headline}</h1>
          <p className="mt-6 text-lg text-foreground">{SETUP_RESULT.shortLinkHeading}</p>
          <div className="mt-3 flex flex-col sm:flex-row gap-3 sm:items-stretch">
            <p data-testid="text-short-link" className="flex-1 min-w-0 rounded-lg border-2 border-primary/30 bg-background px-5 py-4 font-mono text-xl md:text-2xl font-semibold text-foreground break-all">
              {link.slice(0, link.length - board.shortCode.length)}<span data-testid="text-short-code" className="text-primary">{board.shortCode}</span>
            </p>
            <button type="button" data-testid="button-copy-url" onClick={copy} className={`${btn} border-2 border-input bg-card hover:border-primary min-w-[7rem]`}>
              {copied ? <Check className="h-5 w-5 text-primary" /> : <Copy className="h-5 w-5" />}{copied ? SETUP_RESULT.copied : SETUP_RESULT.copyLink}
            </button>
          </div>
          <div className="mt-5 grid sm:grid-cols-3 gap-3">
            <button type="button" data-testid="button-open-fullscreen" onClick={openNow} className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}>
              <Monitor className="h-5 w-5 shrink-0" /> {SETUP_RESULT.openHere}
            </button>
            <Link href={`/poster/${board.shortCode}`} data-testid="link-print-poster" className={`${btn} border border-input bg-card hover:border-primary`}>
              <Printer className="h-5 w-5" /> {SETUP_RESULT.printPoster}
            </Link>
            <a href="#install" data-testid="link-install-guide" className={`${btn} border border-input bg-card hover:border-primary`}>
              <Tv className="h-5 w-5" /> {SETUP_RESULT.installLink}
            </a>
          </div>
        </div>

        <div data-testid="panel-admin-link" className="mt-6 rounded-xl border-2 border-accent/50 bg-secondary/50 p-6 md:p-7">
          <div className="flex items-start gap-3">
            <KeyRound className="h-5 w-5 text-accent mt-1 shrink-0" />
            <div>
              <p className="font-serif text-2xl font-semibold leading-tight">{SETUP_RESULT.privateHeading}</p>
              <p className="text-muted-foreground mt-1">{SETUP_RESULT.privateText}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <input readOnly data-testid="text-admin-url" value={admin} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 rounded-md border border-input bg-card px-3 py-2.5 font-mono text-xs" />
            <button type="button" data-testid="button-copy-admin-url" onClick={copyAdmin} className="inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-4 text-sm font-semibold hover:bg-primary/90 whitespace-nowrap">
              {adminCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{adminCopied ? SETUP_RESULT.copied : SETUP_RESULT.copyPrivate}
            </button>
          </div>
        </div>
      </main>
      <div className="mx-auto max-w-5xl px-5 pb-16">
        <InstallGuide shortLink={link} code={board.shortCode} />
      </div>
    </div>
  );
}
