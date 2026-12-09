import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import {
  useGetNeedPage,
  getGetNeedPageQueryKey,
  useFollowNeed,
  logScan,
} from "@workspace/api-client-react";
import { Bell, Check, HeartHandshake, ShieldCheck } from "lucide-react";
import { money, moneyWithCode, giveUrl, remaining } from "@/lib/format";
import { NEED_PAGE, TV } from "@workspace/content";

function neededLabel(neededBy: string | null): string {
  if (!neededBy) return TV.urgent(null);
  const [y, m, d] = neededBy.split("-").map(Number);
  return TV.urgent(new Date(y!, m! - 1, d!).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }));
}

/** /n/:boardId/:campaignId — the short phone page a QR code opens. */
export default function NeedPage() {
  const { boardId = "", campaignId = "" } = useParams<{ boardId: string; campaignId: string }>();
  const { data, isLoading, error } = useGetNeedPage(boardId, campaignId, {
    query: { queryKey: getGetNeedPageQueryKey(boardId, campaignId), retry: 1, refetchOnWindowFocus: false },
  });

  // Log the scan once per page open (the server also collapses repeats within 10 s).
  const logged = useRef(false);
  useEffect(() => {
    if (logged.current || !boardId || !campaignId) return;
    logged.current = true;
    logScan({ boardId, campaignId }).catch(() => { /* never block the page */ });
  }, [boardId, campaignId]);

  if (isLoading) return <Shell><p className="text-muted-foreground py-16 text-center">{TV.loading}</p></Shell>;
  if (error || !data) {
    return (
      <Shell>
        <h1 className="font-serif text-3xl font-semibold mt-6">{NEED_PAGE.notListed}</h1>
        <p className="text-muted-foreground mt-3">{NEED_PAGE.notListedText}</p>
        <a href="https://www.launchgood.com/" className="mt-6 block rounded-xl bg-primary text-primary-foreground text-center py-4 text-lg font-semibold">{NEED_PAGE.goToLaunchGood}</a>
      </Shell>
    );
  }

  const { need, board, status } = data;
  const met = status === "met";
  const left = remaining(need.goal, need.raised);

  return (
    <Shell>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{NEED_PAGE.topLine(board.masjidName)}</p>
      {need.urgent && !met && <span className="mt-3 inline-block rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">{neededLabel(need.neededBy)}</span>}
      <h1 data-testid="text-need-sentence" className="font-serif text-[1.9rem] leading-[1.15] font-semibold text-foreground mt-3">{need.sentence}</h1>

      <div className="mt-5">
        <div className="flex items-baseline justify-between">
          <span data-testid="text-to-go" className="text-2xl font-semibold text-foreground">{met ? NEED_PAGE.met : NEED_PAGE.toGo(money(left, need.currency))}</span>
          <span className="text-sm text-muted-foreground">{Math.round(Math.min(100, need.percentFunded))}%</span>
        </div>
        <div className="mt-2 h-2.5 rounded-full bg-secondary overflow-hidden">
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, need.percentFunded)}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {NEED_PAGE.raisedOf(money(need.raised, need.currency), moneyWithCode(need.goal, need.currency))}
          {need.donorCount > 0 && ` · ${TV.people(need.donorCount)}`} · {need.neighbourhood}
        </p>
        {need.verifiedBy && (
          <p data-testid="text-verified" className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-foreground/80">
            <ShieldCheck className="h-4 w-4 text-primary" /> {TV.verifiedBy(need.verifiedBy)}
          </p>
        )}
      </div>

      <a
        href={giveUrl(board.id, need.id)}
        data-testid="button-give"
        className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-4 text-lg font-semibold shadow-[0_10px_24px_-12px_hsl(186_52%_22%/0.6)] active:bg-primary/90"
      >
        <HeartHandshake className="h-5 w-5" /> {NEED_PAGE.giveButton}
      </a>
      <p className="mt-2 text-center text-xs text-muted-foreground">{NEED_PAGE.giveNote}</p>

      {!met && <FollowForm boardId={board.id} campaignId={need.id} consentText={data.consentText} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] w-full">
      <main className="mx-auto max-w-md px-5 pt-7 pb-12">{children}</main>
    </div>
  );
}

function FollowForm({ boardId, campaignId, consentText }: { boardId: string; campaignId: string; consentText: string }) {
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [removeToken, setRemoveToken] = useState<string | null>(null);
  const follow = useFollowNeed();

  if (removeToken) {
    return (
      <section data-testid="panel-follow-done" className="mt-8 rounded-xl border border-primary/30 bg-primary/5 p-5 fade-in">
        <div className="flex gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-5 w-5" /></span>
          <p className="font-serif text-xl leading-snug font-semibold text-foreground">{NEED_PAGE.confirmation}</p>
        </div>
        <Link href={`/remove/${removeToken}`} data-testid="link-remove-number" className="mt-4 inline-block text-sm text-muted-foreground underline underline-offset-4">{NEED_PAGE.removeLink}</Link>
      </section>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (phone.replace(/\D/g, "").length < 8) return setErr(NEED_PAGE.errors.phone);
    if (!consent) return setErr(NEED_PAGE.errors.consent);
    follow.mutate(
      { data: { boardId, campaignId, phone, consent } },
      {
        onSuccess: (r) => setRemoveToken(r.removeToken),
        onError: (e) => setErr(e?.data?.error ?? NEED_PAGE.errors.generic),
      },
    );
  };

  return (
    <form onSubmit={submit} data-testid="form-follow" className="mt-8 rounded-xl border border-card-border bg-card p-5">
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-accent" />
        <h2 className="font-semibold text-foreground">{NEED_PAGE.followHeading}</h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{NEED_PAGE.followText}</p>
      <label htmlFor="phone" className="mt-4 block text-sm text-muted-foreground">{NEED_PAGE.fieldLabel}</label>
      <input
        id="phone"
        data-testid="input-phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={32}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder={NEED_PAGE.fieldPlaceholder}
        className="mt-1.5 w-full rounded-lg border border-input bg-background px-3.5 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
      />
      <label className="mt-4 flex gap-3 items-start text-sm text-muted-foreground leading-snug">
        <input type="checkbox" data-testid="checkbox-consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(186_52%_22%)]" />
        <span>{consentText}</span>
      </label>
      {err && <p data-testid="text-follow-error" className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</p>}
      <button type="submit" data-testid="button-follow" disabled={follow.isPending}
        className="mt-4 w-full rounded-lg border border-primary text-primary py-3 font-semibold active:bg-primary/5 disabled:opacity-60">
        {follow.isPending ? NEED_PAGE.followBusy : NEED_PAGE.followButton}
      </button>
      <p className="mt-3 text-xs text-muted-foreground">{NEED_PAGE.privacy}</p>
    </form>
  );
}
