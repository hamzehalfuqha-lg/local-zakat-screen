import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { HostCampaign, LocalNeed, LocalScreen } from "@workspace/api-client-react";
import { V2, duration } from "@/content";
import { almostThere, initials, money, scanUrl, toGo, urgentLabel, type Layout } from "@/lib/fmt";
import { ART_MODE, CardTop, RowTop, SidePicture, SingleArt } from "@/components/need-art";

/** Sandbox picture modes put a big picture beside the one-at-a-time text, so text and QR give up a little room. */
const SINGLE_PIC = ART_MODE !== "icon";
import { CheckCircle2, Lock, MapPin, ShieldCheck } from "lucide-react";

const LOGO = (f: string) => `${import.meta.env.BASE_URL}logos/${f}`;
const ZAKAT_GREEN = "#3f8f5a";
const LG_GREEN = "hsl(145 40% 40%)";
/** "Need zakat?": LaunchGood's start page (for yourself or someone you know). UTM tags show which screen sent people. */
export const askUrl = (boardId: string) =>
  `https://www.launchgood.com/start?utm_source=masjid_screen&utm_medium=qr&utm_campaign=${encodeURIComponent(`ask_${boardId}`)}`;
/** LaunchGood's guided "start a fundraiser" flow (with Aya). UTM tags show which screen sent people. */
export const startUrl = (boardId: string) =>
  `https://www.launchgood.com/v4/create?utm_source=masjid_screen&utm_medium=qr&utm_campaign=${encodeURIComponent(`start_${boardId}`)}`;
/** True when every need on screen is zakat-verified, so the badge is shown once instead of on each card. */
export const allZakat = (needs: LocalNeed[]) => needs.length > 0 && needs.every((n) => n.zakatEligible);

export function ZakatMark({ size }: { size: string }) {
  return <img src={LOGO("zakat-verified.png")} alt="" className="shrink-0" style={{ width: size, height: size }} />;
}

const BODY = 2.3; // vh
/** Side panel width: 15vw on a TV, wider on taller screens so its text never runs off the bottom. */
const SIDE_W = "max(15vw, 27vh)";
/** Card sentence size: shrinks on narrow screens so 4 lines always fit. */
const SENT = "min(2.7vh, 1.55vw)";
const PAGE_MS = 12_000;
const CELEBRATION_MS = 15_000;

/**
 * LaunchGood symbol in the middle of every QR code, on a white circle so it stays clearly visible.
 * Level "H" lets a scanner rebuild up to 30% of the code; the circle covers about 6%.
 */
const QR_LOGO = { src: `${import.meta.env.BASE_URL}logos/lg-symbol-qr.svg`, height: 32, width: 32, excavate: false };

function Qr({ url, sizeVh, label = V2.qrLabel, testId }: { url: string; sizeVh: number; label?: string; testId?: string }) {
  return (
    <div className="flex flex-col items-center shrink-0" data-testid={testId}>
      <div style={{ background: "#fff", width: `${sizeVh}vh`, height: `${sizeVh}vh`, borderRadius: "1vh" }} className="border border-card-border">
        <QRCodeSVG value={url} marginSize={2} level="H" imageSettings={QR_LOGO} bgColor="#ffffff" fgColor="#171717" style={{ width: "100%", height: "100%" }} />
      </div>
      <span className="shrink-0 mt-[1.2vh] lg-pill text-white text-center inline-block" style={{ background: "var(--brand, " + LG_GREEN + ")", fontSize: `${BODY + 0.1}vh`, padding: "0.9vh 2.2vh", lineHeight: 1.1 }}>{label}</span>
    </div>
  );
}

/** QR that grows to fill the card's free height (up to maxVh), so cards never overflow. */
/**
 * QR codes that fill the space left in a card. Cards differ (longer type line, picture or not), so every code on
 * screen takes the smallest space any card has: all need codes are the same size.
 */
const qrFits = new Map<object, number>();
let qrMin = 0;
const qrSubs = new Set<() => void>();
function setQrFit(key: object, px: number | null) {
  if (px == null) qrFits.delete(key); else qrFits.set(key, px);
  const m = qrFits.size ? Math.min(...qrFits.values()) : 0;
  if (m !== qrMin) { qrMin = m; qrSubs.forEach((f) => f()); }
}
const useQrMin = () => useSyncExternalStore((cb) => { qrSubs.add(cb); return () => { qrSubs.delete(cb); }; }, () => qrMin);

function FitQr({ url, maxVh, testId }: { url: string; maxVh: number; testId?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const key = useRef({}).current;
  const shared = useQrMin();
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const free = el.clientHeight - (pill.current?.offsetHeight ?? 0) - window.innerHeight * 0.012;
      setQrFit(key, Math.max(0, Math.floor(Math.min(free, el.clientWidth, window.innerHeight * maxVh / 100))));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => { ro.disconnect(); setQrFit(key, null); };
  }, [key, maxVh]);
  const size = shared > 0 ? { height: `${shared}px`, width: `${shared}px` } : { height: `min(${maxVh}vh, 100%)`, maxWidth: "100%" };
  return (
    <div ref={box} className="flex-1 min-h-0 flex flex-col items-center justify-center mt-[1.6vh]" style={{ minHeight: "24vh" }} data-testid={testId}>
      <div className="min-h-0 aspect-square border border-card-border" style={{ flex: "0 0 auto", ...size, background: "#fff", borderRadius: "1vh" }}>
        <QRCodeSVG value={url} marginSize={2} level="H" imageSettings={QR_LOGO} bgColor="#ffffff" fgColor="#171717" style={{ width: "100%", height: "100%" }} />
      </div>
      <span ref={pill} className="shrink-0 mt-[1.2vh] lg-pill text-white text-center inline-block" style={{ background: "var(--brand, " + LG_GREEN + ")", fontSize: `${BODY + 0.1}vh`, padding: "0.9vh 2.2vh", lineHeight: 1.1 }}>{V2.qrLabel}</span>
    </div>
  );
}

function Bar({ pct, h = 1 }: { pct: number; h?: number }) {
  return (
    <div className="w-full rounded-full bg-muted overflow-hidden" style={{ height: `${h}vh` }}>
      <div className="h-full rounded-full" style={{ background: `var(--brand, ${LG_GREEN})`, width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}

/** "8 km" (next to a pin), or the neighbourhood when the screen has no location. */
function whereText(need: LocalNeed): string {
  if (need.distanceKm == null) return need.neighbourhood;
  return need.distanceKm < 1 ? "<1 km" : `${Math.round(need.distanceKm)} km`;
}

function Tag({ need, size = BODY }: { need: LocalNeed; size?: number }) {
  const style = { fontSize: `${size}vh`, padding: "0.35vh 1.2vh" };
  if (need.urgent) return <span data-testid={`tag-urgent-${need.id}`} className="urgent-tag inline-block max-w-full truncate rounded-full font-semibold whitespace-nowrap" style={style}>{urgentLabel(need.neededBy)}</span>;
  if (almostThere(need)) return <span data-testid={`tag-almost-${need.id}`} className="almost-tag inline-block max-w-full truncate rounded-full font-semibold whitespace-nowrap" style={style}>{V2.almostThere}</span>;
  return null;
}

const INITIAL_COLORS = ["#2f7d8c", "#c27c2c", "#3f8a5a", "#4a6fa5", "#a8573f"];

function VerifierMark({ need, size }: { need: LocalNeed; size: string }) {
  const v = need.verifier!;
  const box = { width: size, height: size, borderRadius: "22%" } as const;
  // The logo is the zakat-verified mark: non-zakat campaigns get the plain check instead.
  if (v.type === "org" && v.logo && need.zakatEligible) {
    return <img src={`${import.meta.env.BASE_URL}logos/${v.logo}`} alt="" className="shrink-0 object-contain" style={box} />;
  }
  if (v.type === "local_volunteer" || !v.name || !need.zakatEligible) {
    return (
      <span className="inline-flex items-center justify-center shrink-0 text-white" style={{ ...box, background: "#8fb39a" }}>
        <svg viewBox="0 0 24 24" width="66%" height="66%" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
      </span>
    );
  }
  const color = INITIAL_COLORS[[...v.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % INITIAL_COLORS.length]!;
  return <span className="inline-flex items-center justify-center shrink-0 text-white font-bold font-sans" style={{ ...box, background: color, fontSize: `calc(${size} * 0.4)` }}>{initials(v.name)}</span>;
}

function confirmedLine(need: LocalNeed): string | null {
  const v = need.verifier;
  if (!v) return null;
  if (v.type === "org") {
    if (!v.name) return null;
    // "All local needs" mixes in non-zakat campaigns: only zakat-verified ones say so.
    return need.zakatEligible && v.name === "LaunchGood" ? V2.zakatVerifiedBy(v.name) : V2.confirmedOrg(v.name);
  }
  if (v.type === "masjid_imam") return v.name ? V2.confirmedImam(v.name) : V2.confirmedVolunteer;
  return V2.confirmedVolunteer;
}

function Badges({ need, size = BODY - 0.1, stack = true, zakatEach = false }: { need: LocalNeed; size?: number; stack?: boolean; zakatEach?: boolean }) {
  const line = confirmedLine(need);
  const icon = `${size * 1.55}vh`;
  return (
    <div className={`flex ${stack ? "flex-col gap-[0.7vh]" : "flex-wrap gap-x-[1.6vw] gap-y-[0.8vh]"} min-w-0 text-foreground/80`} style={{ fontSize: `${size}vh`, lineHeight: 1.15 }}>
      {line && (
        <span data-testid={`badge-confirmed-${need.id}`} className="inline-flex items-center gap-[0.7vh] min-w-0">
          <span className="shrink-0"><VerifierMark need={need} size={icon} /></span><span>{line}</span>
        </span>
      )}
      {zakatEach && need.zakatEligible && line !== V2.zakatVerifiedBy("LaunchGood") && (
        <span data-testid={`badge-zakat-${need.id}`} className="inline-flex items-center gap-[0.7vh] min-w-0 font-semibold" style={{ color: ZAKAT_GREEN }}>
          <ZakatMark size={icon} /><span>{V2.zakatShort}</span>
        </span>
      )}
    </div>
  );
}

// ---------- header + side panel ----------

/** `zakat` is still accepted from callers; the verified line now always shows. */
/** `live`: the screen data, for the "37 live campaigns near Hamtramck · 4 on this screen" count. */
/** `logo`: the venue logo (data URL), shown left of the heading. */
export function Header({ place, right, live, logo }: { place: string | null; right?: ReactNode; zakat?: boolean; live?: LocalScreen; logo?: string | null }) {
  return (
    <div className="flex justify-between items-start gap-[3vw] shrink-0">
      <div className="min-w-0 flex items-center gap-[1.6vw]">
        {logo && (
          <img data-testid="img-venue-logo" src={logo} alt="" className="shrink-0 object-contain" style={{ height: "9.5vh", maxWidth: "18vw" }} />
        )}
        <div className="min-w-0">
        <h1 data-testid="text-screen-header" className="font-serif font-extrabold text-foreground" style={{ fontSize: "5.2vh", lineHeight: 1.05 }}>{V2.header(place)}</h1>
        <div className="flex items-center gap-[1.4vw] mt-[0.6vh] min-w-0" style={{ fontSize: `${BODY + 0.5}vh` }}>
          <span data-testid="badge-verified" className="shrink-0 inline-flex items-center gap-[0.8vh] text-foreground/80">
            <ShieldCheck style={{ width: `${BODY + 1.4}vh`, height: `${BODY + 1.4}vh`, color: LG_GREEN }} strokeWidth={1.8} />
            {/* "Verified by [LaunchGood wordmark] and local partners." */}
            <span>{V2.verifiedBy}</span>
            <img src={LOGO("launchgood-wordmark.png")} alt="LaunchGood" className="shrink-0" style={{ height: "0.95em", width: "auto", transform: "translateY(0.06em)" }} />
            <span>{V2.andLocalPartners}</span>
          </span>
        </div>
        </div>
      </div>
      {/* Right column: setup buttons (hidden in screen mode), then the small live count, which always shows. */}
      <div className="flex flex-col items-end gap-[1vh] shrink-0">
        {right}
        {live && live.needs.length > 0 && (
          <span data-testid="text-live-count" className="inline-flex items-center gap-[0.7vh] text-foreground/70 whitespace-nowrap" style={{ fontSize: `${BODY - 0.4}vh` }}>
            <span aria-hidden className="live-dot rounded-full shrink-0" style={{ width: "0.9vh", height: "0.9vh", background: `var(--venue-accent, ${LG_GREEN})` }} />
            {V2.liveCount(live.liveInArea ?? null, live.needs.length, live.location.source !== "none" ? live.location.label : null)}
          </span>
        )}
      </div>
    </div>
  );
}

/** Seconds each of the two extra QR codes ("Need zakat?", "Start a fundraiser") stays in the side panel. */
const EXTRA_MS = PAGE_MS * 2;

/**
 * The side panel's one secondary QR. It takes turns between "Need zakat?" and "Start a local
 * fundraiser" so the screen never shows more than one non-donation code. Deliberately quieter
 * than the need cards: smaller code, grey frame, plain text label instead of a button.
 */
function ExtraQr({ boardId }: { boardId: string }) {
  const [which, setWhich] = useState<"ask" | "start">("ask");
  useEffect(() => {
    const t = setInterval(() => setWhich((w) => (w === "ask" ? "start" : "ask")), EXTRA_MS);
    return () => clearInterval(t);
  }, []);
  const ask = which === "ask";
  const heading = ask ? V2.askHeading : V2.startHeading;
  const text = V2.askText;
  const url = ask ? askUrl(boardId) : startUrl(boardId);
  const label = ask ? V2.askQrLabel : V2.startQrLabel;
  return (
    <div key={which} data-testid={ask ? "panel-ask" : "panel-start"} className="fade-in flex-1 min-h-0 flex flex-col items-center text-center">
      <p className="shrink-0 font-serif font-bold text-foreground" style={{ fontSize: "2.7vh", lineHeight: 1.1 }}>{heading}</p>
      {/* Only the short ask line; the fundraiser heading says enough, so the code keeps its room. */}
      {ask && <p className="shrink-0 text-muted-foreground mt-[0.6vh]" style={{ fontSize: `${BODY - 0.3}vh`, lineHeight: 1.25 }}>{text}</p>}
      {/* Fills the free height (never overflows onto the logo below). */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center mt-[1.2vh]">
        <div className="bg-white rounded-[0.8vh] border-2 border-muted-foreground/25 aspect-square" style={{ height: "min(19vh, 100%)", maxWidth: "100%" }}>
          <QRCodeSVG value={url} marginSize={2} level="H" imageSettings={QR_LOGO} bgColor="#ffffff" fgColor="#3f3f46" style={{ width: "100%", height: "100%" }} />
        </div>
      </div>
      <span className="shrink-0 mt-[0.8vh] text-muted-foreground font-semibold" style={{ fontSize: `${BODY - 0.3}vh` }}>{label}</span>
    </div>
  );
}

function GivenOn({ size = 3.4 }: { size?: number }) {
  return (
    <div data-testid="text-given-on" className="flex flex-col items-center text-center gap-[0.8vh]">
      <span className="text-muted-foreground inline-flex items-center gap-[0.4vw]" style={{ fontSize: `${BODY - 0.4}vh`, lineHeight: 1.2 }}>
        <Lock aria-hidden style={{ width: "1em", height: "1em" }} strokeWidth={2.4} />
        {V2.givenOn}
      </span>
      <img src={LOGO("launchgood.png")} alt="LaunchGood" style={{ height: `${size * 0.6}vh`, width: "auto", maxWidth: "100%" }} />
    </div>
  );
}

/**
 * Shown instead of the "Alhamdulillah" count when no need was met this month: a short hadith
 * encouraging giving (rotates with the extra QR), then the givers count.
 */
function Saying({ peopleGave, place }: { peopleGave: number; place: string | null }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % V2.sayings.length), EXTRA_MS);
    return () => clearInterval(t);
  }, []);
  const saying = V2.sayings[i]!;
  const [n, rest] = V2.giversLine(peopleGave, place);
  return (
    <div data-testid="panel-saying" className="shrink-0 text-center">
      <p className="font-semibold uppercase" style={{ color: `var(--venue, var(--brand, ${LG_GREEN}))`, fontSize: `${BODY - 0.5}vh`, letterSpacing: "0.08em" }}>
        <span aria-hidden className="block mb-[0.6vh]" style={{ fontSize: "2.2em", lineHeight: 1, letterSpacing: 0 }}>🤲</span>
        {V2.sayingEyebrow}
      </p>
      <div key={i} className="fade-in">
        <p data-testid="text-saying" className="font-serif font-bold text-foreground mt-[1vh]" style={{ fontSize: "2.5vh", lineHeight: 1.25 }}>“{saying.text}”</p>
        <p className="text-muted-foreground mt-[0.6vh]" style={{ fontSize: `${BODY - 0.5}vh` }}>{saying.source}</p>
      </div>
      {peopleGave > 0 && (
        <p className="text-foreground/85 mt-[1.4vh] pt-[1.2vh] border-t border-card-border" style={{ fontSize: `${BODY - 0.1}vh`, lineHeight: 1.3 }}>
          <span data-testid="text-people-gave" className="font-bold" style={{ color: `var(--venue, var(--brand, ${LG_GREEN}))` }}>{n}</span>{rest}
        </p>
      )}
    </div>
  );
}

/**
 * The venue's own LaunchGood campaign (e.g. its building appeal). Has its own labelled box with its own
 * code, instead of the hadith/met box, so it is never mistaken for one of the local needs.
 */
function HostBox({ host, boardId }: { host: HostCampaign; boardId: string }) {
  const place = useContext(PlaceCtx);
  const done = host.percentFunded >= 100;
  const accent = `var(--venue, var(--brand, ${LG_GREEN}))`;
  return (
    <div data-testid="panel-host" className="shrink-0 flex flex-col items-center text-center">
      <p className="font-semibold uppercase" style={{ color: accent, fontSize: `${BODY - 0.5}vh`, letterSpacing: "0.08em" }}>{V2.hostEyebrow(place)}</p>
      <p data-testid="text-host-title" className="font-serif font-bold text-foreground mt-[0.6vh] overflow-hidden" style={{ fontSize: "2.3vh", lineHeight: 1.2, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{host.title}</p>
      <p className="text-foreground mt-[0.8vh]" style={{ fontSize: `${BODY}vh`, lineHeight: 1.2 }}>
        {done
          ? <><span className="font-bold">{money(host.raised, host.currency)}</span> {V2.hostRaised} · {V2.hostDonors(host.donorCount)}</>
          : <><span className="font-bold">{money(host.goal - host.raised, host.currency)}</span> {V2.toGo}</>}
      </p>
      {!done && (
        <div className="w-full mt-[0.6vh] rounded-full bg-muted overflow-hidden" style={{ height: "0.7vh" }}>
          <div className="h-full rounded-full" style={{ background: accent, width: `${Math.max(2, Math.min(100, host.percentFunded))}%` }} />
        </div>
      )}
      <div className="bg-white rounded-[0.8vh] border border-card-border mt-[1.2vh]" style={{ width: "13vh", height: "13vh" }}>
        <QRCodeSVG value={scanUrl(boardId, host.url)} marginSize={2} level="H" imageSettings={QR_LOGO} bgColor="#ffffff" fgColor="#171717" style={{ width: "100%", height: "100%" }} />
      </div>
      <span className="text-muted-foreground mt-[0.8vh] inline-flex items-center gap-[0.3vw]" style={{ fontSize: `${BODY - 0.6}vh`, lineHeight: 1.2 }}>
        {host.zakatVerified && <ShieldCheck aria-hidden style={{ width: "1.1em", height: "1.1em", color: LG_GREEN }} strokeWidth={2} />}
        {host.zakatVerified ? V2.hostZakat : V2.hostNotZakat}
      </span>
    </div>
  );
}

/** Venue name ("Masjid Al-Noor"), used to credit the community in the side panel. */
const PlaceCtx = createContext<string | null>(null);

/** Side panel. The givers line names the area ("helped neighbours in Hamtramck"), not the masjid name. */
function SidePanel({ data, boardId }: { data: LocalScreen; boardId: string }) {
  const place = useContext(PlaceCtx);
  const met = data.metThisMonth;
  return (
    <aside data-testid="panel-side" className="h-full min-h-0 overflow-hidden flex flex-col" style={{ gap: "1.6vh" }}>
      <section className="shrink-0 rounded-[2vh] bg-secondary" style={{ padding: "2.6vh 1.4vw", background: "var(--venue-soft, hsl(var(--secondary)))" }}>
      {data.hostCampaign ? (
        <HostBox host={data.hostCampaign} boardId={boardId} />
      ) : met > 0 ? (
        <div data-testid="panel-met" className="shrink-0 text-center">
          <p className="font-semibold uppercase" style={{ color: `var(--venue, var(--brand, ${LG_GREEN}))`, fontSize: `${BODY - 0.4}vh`, letterSpacing: "0.08em" }}><span aria-hidden className="block mb-[0.6vh]" style={{ fontSize: "2.2em", lineHeight: 1, letterSpacing: 0 }}>🤲</span>{V2.metEyebrow}</p>
          <p data-testid="text-met-month" className="font-serif font-extrabold mt-[0.4vh]" style={{ color: `var(--venue, var(--brand, ${LG_GREEN}))`, fontSize: "7vh", lineHeight: 1 }}>{met}</p>
          <p className="text-foreground/85 mt-[0.8vh]" style={{ fontSize: `${BODY + 0.1}vh`, lineHeight: 1.3 }}>
            <span className="font-semibold text-foreground">{V2.metThisMonth(met, place)}</span>
            {(() => { const [a, n, b] = V2.withGivers(data.peopleGave); return <>{a}<span data-testid="text-people-gave" className="font-bold" style={{ color: `var(--venue, var(--brand, ${LG_GREEN}))` }}>{n}</span>{b}</>; })()}
          </p>
        </div>
      ) : (
        <Saying peopleGave={data.peopleGave} place={(data.location.source !== "none" ? data.location.label : null) ?? place} />
      )}
      </section>
      <section className="flex-1 min-h-0 flex flex-col rounded-[2vh] bg-secondary" style={{ padding: "2.6vh 1.4vw" }}>
        <ExtraQr boardId={boardId} />
        <div className="shrink-0 border-t border-card-border mt-[1.6vh] pt-[1.6vh]"><GivenOn /></div>
      </section>
    </aside>
  );
}

// ---------- board style ----------

function BoardCard({ need, boardId, i, zakatEach }: { need: LocalNeed; boardId: string; i: number; zakatEach: boolean }) {
  return (
    <article data-testid={`card-need-${need.id}`} className={`rise relative h-full min-h-0 rounded-[2vh] lg-card flex flex-col ${need.urgent ? "urgent-card" : ""}`} style={{ padding: "2.2vh 1.4vw", animationDelay: `${i * 120}ms` }}>
      <CardTop category={need.category} iconUrl={need.iconUrl} where={whereText(need)} tag={<Tag need={need} size={BODY - 0.6} />} />
      <p className="shrink-0 font-serif font-bold text-foreground overflow-hidden" style={{ fontSize: SENT, lineHeight: 1.22, height: `calc(${SENT} * 1.22 * 4)`, display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical" }}>{need.shortSentence}</p>
      <p data-testid={`text-to-go-${need.id}`} className="shrink-0 font-serif font-bold text-foreground mt-[1.6vh]" style={{ fontSize: "4vh", lineHeight: 1 }}>
        {toGo(need)} <span className="text-muted-foreground font-semibold" style={{ fontSize: "0.6em" }}>{V2.toGo}</span>
      </p>
      <div className="mt-[1vh]"><Bar pct={need.percentFunded} /></div>
      <FitQr url={scanUrl(boardId, need.url)} maxVh={26} testId={`qr-need-${need.id}`} />
      <div className="shrink-0 border-t border-card-border mt-[1.8vh] pt-[1.4vh]"><Badges need={need} size={BODY - 0.5} zakatEach={zakatEach} /></div>
    </article>
  );
}

function usePager(count: number, resetKey: string) {
  const [i, setI] = useState(0);
  useEffect(() => { setI(0); }, [resetKey]);
  useEffect(() => {
    if (count <= 1) return;
    const t = setTimeout(() => setI((x) => (x + 1) % count), PAGE_MS);
    return () => clearTimeout(t);
  }, [i, count, resetKey]);
  return Math.min(i, Math.max(0, count - 1));
}

/**
 * Small grey ring that fills once per full cycle (like a clock hand), so a viewer can see
 * when the needs start over. A ring, not a bar, so it never looks like a funding bar.
 */
function CycleRing({ sec, delaySec = 0, loop = false }: { sec: number; delaySec?: number; loop?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" style={{ width: "2.4vh", height: "2.4vh", transform: "rotate(-90deg)" }} data-testid="ring-cycle" aria-hidden>
      <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth="3" />
      <circle
        cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth="3" pathLength={100} strokeDasharray="100"
        className={loop ? "ring-fill-loop" : "ring-fill"}
        style={{ animationDuration: `${sec}s`, animationDelay: `${-delaySec}s` }}
      />
    </svg>
  );
}

/** Under the paged layouts: a ring for the full cycle, page number, and how often each page comes round. */
function PageTimer({ n, at, perPageSec }: { n: number; at: number; perPageSec: number }) {
  if (n <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-[0.7vw] text-muted-foreground" data-testid="text-page" style={{ fontSize: "1.9vh" }}>
      <CycleRing key={at === 0 ? "start" : "run"} sec={n * perPageSec} delaySec={at * perPageSec} />
      <span data-testid="text-page-of">
        {V2.pageOf(at + 1, n)} · {V2.backIn(duration(n * perPageSec))}
      </span>
    </div>
  );
}

/** Under the endless carousels: a ring that fills once per loop, plus a quiet line. */
function LoopNote({ sec }: { sec: number }) {
  return (
    <div className="flex items-center justify-center gap-[0.7vw] text-muted-foreground shrink-0 mt-[1vh]" data-testid="text-loop" style={{ fontSize: "1.9vh" }}>
      <CycleRing sec={sec} loop />
      <span>{V2.comesBack(duration(sec))}</span>
    </div>
  );
}

function BoardStyle({ data, boardId }: { data: LocalScreen; boardId: string }) {
  const pages = useMemo(() => {
    const out: LocalNeed[][] = [];
    for (let k = 0; k < data.needs.length; k += 3) out.push(data.needs.slice(k, k + 3));
    return out;
  }, [data.needs]);
  const at = usePager(pages.length, data.needs.map((n) => n.id).join(","));
  const page = pages[at] ?? [];
  return (
    <div className="flex-1 min-h-0 grid mt-[2.4vh]" style={{ gridTemplateColumns: `1fr ${SIDE_W}`, gap: "1.6vw" }}>
      <div className="min-h-0 flex flex-col">
        <div key={at} className="flex-1 min-h-0 grid" style={{ gridTemplateColumns: `repeat(${Math.max(page.length, 1)}, minmax(0, 1fr))`, gap: "1.4vw", maxWidth: page.length < 3 ? `${page.length * 27}vw` : undefined }}>
          {page.map((n, i) => <BoardCard key={n.id} need={n} boardId={boardId} i={i} zakatEach={!allZakat(data.needs)} />)}
        </div>
        <div className="flex justify-center mt-[1.4vh] shrink-0" style={{ minHeight: "1.4vh" }}><PageTimer n={pages.length} at={at} perPageSec={PAGE_MS / 1000} /></div>
      </div>
      <SidePanel data={data} boardId={boardId} />
    </div>
  );
}

// ---------- one at a time ----------

function SingleStyle({ data, boardId }: { data: LocalScreen; boardId: string }) {
  const at = usePager(data.needs.length, data.needs.map((n) => n.id).join(","));
  const need = data.needs[at]!;
  return (
    <div className="flex-1 min-h-0 grid mt-[2.4vh]" style={{ gridTemplateColumns: `1fr ${SIDE_W}`, gap: "1.6vw" }}>
      <div className="min-h-0 flex flex-col">
        <div key={need.id} data-testid={`card-need-${need.id}`} className={`rise flex-1 min-h-0 rounded-[2.4vh] lg-card flex items-center ${need.urgent ? "urgent-card" : ""}`} style={{ padding: "4vh 3vw", gap: "3vw" }}>
          <SidePicture category={need.category} iconUrl={need.iconUrl} sizeVh={32} />
          <div className="flex-1 min-w-0 flex flex-col">
            <SingleArt category={need.category} iconUrl={need.iconUrl} where={whereText(need)} />
            {(need.urgent || almostThere(need)) && <div className="mt-[2vh]"><Tag need={need} size={2.6} /></div>}
            <h2 data-testid="text-need-sentence" className="font-serif font-bold text-foreground mt-[3vh]" style={{ fontSize: SINGLE_PIC ? "4vh" : "5vh", lineHeight: 1.15 }}>{need.shortSentence}</h2>
            <p data-testid={`text-to-go-${need.id}`} className="font-serif font-bold text-foreground mt-[3.4vh]" style={{ fontSize: "6.4vh", lineHeight: 1 }}>
              {toGo(need)} <span className="text-muted-foreground font-semibold" style={{ fontSize: "0.6em" }}>{V2.toGo}</span>
            </p>
            <div className="mt-[1.6vh] max-w-[38vw]"><Bar pct={need.percentFunded} h={1.3} /></div>
            <p className="text-muted-foreground mt-[1vh]" style={{ fontSize: `${BODY + 0.2}vh` }}>{V2.of(money(need.goal, need.currency))}</p>
            <div className="mt-[3vh]"><Badges need={need} size={2.5} stack={false} zakatEach={!allZakat(data.needs)} /></div>
          </div>
          <Qr url={scanUrl(boardId, need.url)} sizeVh={SINGLE_PIC ? 40 : 46} testId={`qr-need-${need.id}`} />
        </div>
        <div className="flex justify-center mt-[1.4vh] shrink-0" style={{ minHeight: "1.4vh" }}><PageTimer n={data.needs.length} at={at} perPageSec={PAGE_MS / 1000} /></div>
      </div>
      <SidePanel data={data} boardId={boardId} />
    </div>
  );
}

// ---------- carousels (slow, endless scroll) ----------

const ROW_H = 32; // vh, one row in the vertical carousel
const ROW_GAP = 1.6; // vh
const UP_SEC = 9; // seconds per need
const ACROSS_SEC = 10;
/** Card width in the sideways carousel: about 3.2 cards visible next to the side panel. */
const ACROSS_W = `calc((100vw - ${SIDE_W} - 9vw) / 3.2)`;

function RowCard({ need, boardId, zakatEach }: { need: LocalNeed; boardId: string; zakatEach: boolean }) {
  return (
    <article data-testid={`card-need-${need.id}`} className={`rounded-[2vh] lg-card flex items-center ${need.urgent ? "urgent-card" : ""}`} style={{ height: `${ROW_H}vh`, marginBottom: `${ROW_GAP}vh`, padding: "2.4vh 2vw", gap: "2.4vw" }}>
      <SidePicture category={need.category} iconUrl={need.iconUrl} sizeVh={ROW_H - 4.8} />
      <div className="flex-1 min-w-0 flex flex-col">
        <RowTop category={need.category} iconUrl={need.iconUrl} where={whereText(need)} tag={<Tag need={need} size={BODY - 0.4} />} />
        <p className="font-serif font-bold text-foreground overflow-hidden" style={{ fontSize: "3vh", lineHeight: 1.2, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{need.shortSentence}</p>
        <p data-testid={`text-to-go-${need.id}`} className="font-serif font-bold text-foreground mt-[1.4vh]" style={{ fontSize: "4vh", lineHeight: 1 }}>
          {toGo(need)} <span className="text-muted-foreground font-semibold" style={{ fontSize: "0.6em" }}>{V2.toGo}</span>
        </p>
        <div className="mt-[0.8vh] max-w-[34vw]"><Bar pct={need.percentFunded} /></div>
        <div className="mt-[1.4vh]"><Badges need={need} size={BODY - 0.3} stack={false} zakatEach={zakatEach} /></div>
      </div>
      <Qr url={scanUrl(boardId, need.url)} sizeVh={ROW_H - 13} testId={`qr-need-${need.id}`} />
    </article>
  );
}

function VerticalStyle({ data, boardId }: { data: LocalScreen; boardId: string }) {
  const needs = data.needs;
  const move = needs.length > 2;
  const list = move ? [...needs, ...needs] : needs;
  const zakatEach = !allZakat(needs);
  return (
    <div className="flex-1 min-h-0 grid mt-[2.4vh]" style={{ gridTemplateColumns: `minmax(0, 1fr) ${SIDE_W}`, gap: "1.6vw" }}>
      <div className="min-h-0 min-w-0 flex flex-col">
        <div data-testid="carousel-vertical" className={`flex-1 min-h-0 overflow-hidden ${move ? "fade-y" : ""}`}>
          <div className={move ? "carousel-up" : ""} style={{ animationDuration: `${needs.length * UP_SEC}s` }}>
            {list.map((n, i) => <RowCard key={`${n.id}-${i}`} need={n} boardId={boardId} zakatEach={zakatEach} />)}
          </div>
        </div>
        {move && <LoopNote sec={needs.length * UP_SEC} />}
      </div>
      <SidePanel data={data} boardId={boardId} />
    </div>
  );
}

function HorizontalStyle({ data, boardId }: { data: LocalScreen; boardId: string }) {
  const needs = data.needs;
  const move = needs.length > 3;
  const list = move ? [...needs, ...needs] : needs;
  const zakatEach = !allZakat(needs);
  return (
    <div className="flex-1 min-h-0 grid mt-[2.4vh]" style={{ gridTemplateColumns: `minmax(0, 1fr) ${SIDE_W}`, gap: "1.6vw" }}>
      <div className="min-h-0 min-w-0 flex flex-col">
        <div data-testid="carousel-horizontal" className={`flex-1 min-h-0 overflow-hidden ${move ? "fade-x" : ""}`}>
          <div className={`h-full flex ${move ? "carousel-left" : ""}`} style={{ width: "max-content", animationDuration: `${needs.length * ACROSS_SEC}s` }}>
            {list.map((n, i) => (
              <div key={`${n.id}-${i}`} className="h-full shrink-0" style={{ width: ACROSS_W, marginRight: "1.4vw" }}>
                <BoardCard need={n} boardId={boardId} i={0} zakatEach={zakatEach} />
              </div>
            ))}
          </div>
        </div>
        {move && <LoopNote sec={needs.length * ACROSS_SEC} />}
      </div>
      <SidePanel data={data} boardId={boardId} />
    </div>
  );
}

// ---------- states ----------

/** One of the two equal QR blocks on the empty screen. */
function EmptyAction({ heading, text, url, label, testId }: { heading: string; text: string; url: string; label: string; testId: string }) {
  return (
    <div className="flex flex-col items-center text-center rounded-[2vh] bg-secondary" style={{ padding: "3vh 2vw", width: "26vw" }}>
      <p className="font-serif font-bold text-foreground flex items-end justify-center" style={{ fontSize: "3.8vh", lineHeight: 1.1, minHeight: "8.4vh" }}>{heading}</p>
      <p className="text-muted-foreground mt-[1vh] mb-[2.4vh]" style={{ fontSize: "2.4vh", lineHeight: 1.3, minHeight: "6.2vh" }}>{text}</p>
      <Qr url={url} sizeVh={28} label={label} testId={testId} />
    </div>
  );
}

/** No needs near here: say so, and give equal weight to starting a local fundraiser and asking for zakat. */
function Empty({ boardId }: { boardId: string }) {
  return (
    <div data-testid="state-empty" className="flex-1 min-h-0 flex items-center justify-center gap-[4vw] fade-in">
      <div className="max-w-[30vw]">
        <span className="inline-flex items-center justify-center rounded-full" style={{ width: "12vh", height: "12vh", background: "hsl(145 45% 93%)", color: "hsl(145 40% 32%)" }}><MapPin style={{ width: "6vh", height: "6vh" }} strokeWidth={1.6} /></span>
        <h2 className="font-serif font-bold text-foreground mt-[3vh]" style={{ fontSize: "5.4vh", lineHeight: 1.1 }}>{V2.emptyLarge}</h2>
        <p className="text-muted-foreground mt-[2vh]" style={{ fontSize: "2.8vh", lineHeight: 1.35 }}>{V2.emptySmall}</p>
        <div className="mt-[4vh] flex"><GivenOn size={5} /></div>
      </div>
      <div className="flex gap-[1.6vw]">
        <EmptyAction heading={V2.startHeading} text={V2.startText} url={startUrl(boardId)} label={V2.startQrLabel} testId="qr-start" />
        <EmptyAction heading={V2.askHeading} text={V2.askText} url={askUrl(boardId)} label={V2.askQrLabel} testId="qr-ask" />
      </div>
    </div>
  );
}

const CONFETTI_COLORS = ["#e6b85c", "#2f7a4b", "#62a87a", "#1e5b45"];
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  left: 3 + ((i * 37) % 94), dx: `${(((i * 17) % 11) - 5) * 1.2}vw`,
  w: 0.9 + ((i * 7) % 4) * 0.25, h: 1.6 + ((i * 5) % 3) * 0.4,
  color: CONFETTI_COLORS[i % 4]!, duration: 7 + ((i * 5) % 5), delay: -((i * 13) % 10) / 1.5,
}));

export function Celebration({ need }: { need: LocalNeed }) {
  return (
    <div data-testid="screen-celebration" className="absolute inset-0 z-30 flex items-center justify-center overflow-hidden fade-in bg-background">
      <div className="celebrate-light" />
      {CONFETTI.map((c, i) => (
        <span key={i} className="confetti" style={{ left: `${c.left}%`, width: `${c.w}vh`, height: `${c.h}vh`, background: c.color, animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s`, ["--dx" as string]: c.dx }} />
      ))}
      <div className="relative z-10 text-center px-[10vw] flex flex-col items-center">
        <CheckCircle2 style={{ width: "16vh", height: "16vh", color: "hsl(145 40% 40%)" }} strokeWidth={1.5} />
        <h1 className="font-serif font-bold text-foreground mt-[2vh]" style={{ fontSize: "8vh", lineHeight: 1.1 }}>{V2.celebrateLarge}</h1>
        <div className="arch-rule w-[20vw] my-[3vh]" />
        <p className="font-serif text-foreground/85" style={{ fontSize: "3.6vh", lineHeight: 1.25 }}>{need.sentence}</p>
        <p className="font-semibold brand-text mt-[2.4vh]" style={{ fontSize: "3.2vh" }}>{V2.celebrateTotals(money(need.raised, need.currency), need.donorCount)}</p>
        <p className="text-muted-foreground mt-[1.4vh]" style={{ fontSize: "2.6vh" }}>{V2.celebrateUnder}</p>
      </div>
    </div>
  );
}

/** A need open last refresh and now in recentlyMet gets 15 s of celebration. ?demo=celebrate forces one. */
export function useCelebration(data: LocalScreen | undefined) {
  const prevOpen = useRef<Set<string> | null>(null);
  const demoDone = useRef(false);
  const [queue, setQueue] = useState<LocalNeed[]>([]);
  useEffect(() => {
    if (!data) return;
    const add = prevOpen.current ? data.recentlyMet.filter((n) => prevOpen.current!.has(n.id)) : [];
    prevOpen.current = new Set(data.needs.map((n) => n.id));
    if (!demoDone.current && new URLSearchParams(window.location.search).get("demo") === "celebrate") {
      demoDone.current = true;
      const s = data.recentlyMet[0] ?? (data.needs[0] && { ...data.needs[0], raised: data.needs[0].goal, percentFunded: 100 });
      if (s) add.push(s);
    }
    if (add.length) setQueue((q) => [...q, ...add]);
  }, [data]);
  useEffect(() => {
    if (!queue.length) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), CELEBRATION_MS);
    return () => clearTimeout(t);
  }, [queue]);
  return queue[0] ?? null;
}

export function ScreenBody({ data, layout, boardId, place = null }: { data: LocalScreen; layout: Layout; boardId: string; place?: string | null }) {
  return <PlaceCtx.Provider value={place}><Body data={data} layout={layout} boardId={boardId} /></PlaceCtx.Provider>;
}

function Body({ data, layout, boardId }: { data: LocalScreen; layout: Layout; boardId: string }) {
  if (data.needs.length === 0 || new URLSearchParams(window.location.search).get("demo") === "empty") return <Empty boardId={boardId} />;
  if (layout === "single") return <SingleStyle data={data} boardId={boardId} />;
  if (layout === "vertical") return <VerticalStyle data={data} boardId={boardId} />;
  if (layout === "horizontal") return <HorizontalStyle data={data} boardId={boardId} />;
  return <BoardStyle data={data} boardId={boardId} />;
}

export function SkeletonBody() {
  return (
    <div data-testid="state-loading" className="flex-1 min-h-0 grid mt-[2.4vh]" style={{ gridTemplateColumns: `1fr ${SIDE_W}`, gap: "1.6vw" }}>
      <div className="grid grid-cols-3" style={{ gap: "1.4vw" }}>
        {[0, 1, 2].map((k) => (
          <div key={k} className="rounded-[2vh] bg-card border border-card-border animate-pulse flex flex-col" style={{ padding: "2.2vh 1.4vw", animationDelay: `${k * 150}ms` }}>
            <div className="rounded-[1vh] bg-muted" style={{ height: "11vh", width: "40%" }} />
            <div className="rounded bg-muted mt-[2vh]" style={{ height: "2.6vh" }} />
            <div className="rounded bg-muted mt-[1vh]" style={{ height: "2.6vh", width: "70%" }} />
            <div className="flex-1" />
            <div className="rounded-[1vh] bg-muted mx-auto" style={{ height: "21vh", width: "21vh" }} />
          </div>
        ))}
      </div>
      <div className="rounded-[2vh] bg-card/70 border border-card-border animate-pulse" />
    </div>
  );
}
