import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateBoard, type Board, type BoardLayout } from "@workspace/api-client-react";
import { Check, Copy, MapPin, Monitor } from "lucide-react";
import { screenUrl } from "@/lib/format";

export default function Setup() {
  const [, setLocation] = useLocation();
  const [masjidName, setMasjidName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [radius, setRadius] = useState("25");
  const [layout, setLayout] = useState<BoardLayout>("board");
  const [board, setBoard] = useState<Board | null>(null);
  const [copied, setCopied] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateBoard();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const r = Number(radius);
    if (!masjidName.trim()) return setFormError("Please enter the masjid name.");
    if (postalCode.trim().length < 3) return setFormError("Please enter a postal or zip code.");
    if (!Number.isFinite(r) || r < 1 || r > 100) return setFormError("Radius must be between 1 and 100 km.");
    create.mutate(
      { data: { masjidName: masjidName.trim(), postalCode: postalCode.trim(), radiusKm: Math.round(r), layout } },
      {
        onSuccess: (b) => { setBoard(b); setCopied(false); },
        onError: (err) => {
          const msg = err?.data?.error;
          setFormError(err?.status === 422 ? msg ?? "We couldn't locate that postal code." : msg ?? "Something went wrong. Please try again.");
        },
      },
    );
  };

  const url = board ? screenUrl(board.id) : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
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
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">For masjid admins and boards</p>
          <h1 className="font-serif text-5xl md:text-6xl font-semibold leading-[1.02] mt-4 text-foreground">
            Turn the foyer screen into a zakat noticeboard.
          </h1>
          <div className="arch-rule my-8 max-w-xs" />
          <p className="text-lg text-muted-foreground leading-relaxed max-w-md">
            Enter your postal code once. The TV quietly shows verified zakat-eligible needs from LaunchGood near your masjid, each with a QR code congregants can scan on the way out.
          </p>
          <ol className="mt-8 space-y-3 text-muted-foreground">
            {["Fill in the form", "Open the screen link on the TV browser", "Leave it running. No mouse or keyboard needed."].map((t, i) => (
              <li key={t} className="flex gap-4 items-baseline">
                <span className="font-serif text-2xl text-primary w-6">{i + 1}</span><span>{t}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="fade-in">
          <form onSubmit={submit} className="rounded-xl border border-card-border bg-card p-7 md:p-9 shadow-[0_1px_0_hsl(38_22%_80%),0_20px_40px_-24px_hsl(186_52%_22%/0.25)] space-y-6">
            <div>
              <label className={label} htmlFor="masjid">Masjid name</label>
              <input id="masjid" data-testid="input-masjid-name" className={field} value={masjidName} maxLength={120} onChange={(e) => setMasjidName(e.target.value)} placeholder="Masjid Al-Noor" />
            </div>
            <div className="grid grid-cols-[1.4fr_1fr] gap-4">
              <div>
                <label className={label} htmlFor="postal">Zip / postal code</label>
                <input id="postal" data-testid="input-postal-code" className={field} value={postalCode} maxLength={12} onChange={(e) => setPostalCode(e.target.value)} placeholder="M1B 3C5" />
              </div>
              <div>
                <label className={label} htmlFor="radius">Radius (km)</label>
                <input id="radius" data-testid="input-radius" type="number" min={1} max={100} className={field} value={radius} onChange={(e) => setRadius(e.target.value)} />
              </div>
            </div>
            <div>
              <span className={label}>Layout</span>
              <div className="grid grid-cols-2 gap-3">
                {([["board", "Board", "Up to 4 needs at once, with local totals"], ["single", "Single slide", "One need at a time, large QR code"]] as const).map(([v, t, d]) => (
                  <button type="button" key={v} data-testid={`button-layout-${v}`} onClick={() => setLayout(v)}
                    className={`text-left rounded-lg border p-4 transition-colors ${layout === v ? "border-primary bg-primary/5" : "border-input hover:border-primary/40"}`}>
                    <div className="font-serif text-xl font-semibold">{t}</div>
                    <div className="text-sm text-muted-foreground mt-1">{d}</div>
                  </button>
                ))}
              </div>
            </div>
            {formError && <p data-testid="text-form-error" className="rounded-md bg-destructive/10 text-destructive px-4 py-3 text-sm">{formError}</p>}
            <button type="submit" data-testid="button-create-board" disabled={create.isPending}
              className="w-full rounded-md bg-primary text-primary-foreground py-3.5 text-base font-semibold tracking-wide hover:bg-primary/90 disabled:opacity-60 transition-colors">
              {create.isPending ? "Locating your masjid..." : "Create screen"}
            </button>
          </form>

          {board && (
            <div data-testid="panel-board-created" className="fade-in mt-6 rounded-xl border border-accent/40 bg-secondary/60 p-7">
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-accent mt-1 shrink-0" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Located near</p>
                  <p data-testid="text-place-name" className="font-serif text-2xl font-semibold">{board.placeName}</p>
                  <p className="text-sm text-muted-foreground">{board.masjidName} · within {board.radiusKm} km · {board.layout === "board" ? "Board" : "Single slide"}</p>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                <input readOnly data-testid="text-screen-url" value={url} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 rounded-md border border-input bg-card px-3 py-2.5 font-mono text-sm" />
                <button type="button" data-testid="button-copy-url" onClick={copy} className="inline-flex items-center gap-2 rounded-md border border-input bg-card px-4 text-sm font-semibold hover:border-primary">
                  {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy"}
                </button>
              </div>
              <button type="button" data-testid="button-open-fullscreen" onClick={openFull}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-md bg-accent text-accent-foreground py-3 font-semibold hover:bg-accent/90">
                <Monitor className="h-4 w-4" /> Open full screen
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
