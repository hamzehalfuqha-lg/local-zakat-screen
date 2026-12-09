import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams, useSearch } from "wouter";
import { QRCodeSVG } from "qrcode.react";
import {
  useGetBoardScreen,
  sendHeartbeat,
  getGetBoardScreenQueryKey,
  useGetBoardByCode,
  getGetBoardByCodeQueryKey,
  useGetScreenPreview,
  getGetScreenPreviewQueryKey,
  type Need,
  type ScreenData,
} from "@workspace/api-client-react";
import { askUrl, money, moneyWithCode, remaining, scanUrl } from "@/lib/format";
import { VerifiedBadge } from "@/components/verified-badge";
import { TV, ROTATION_CARDS, CELEBRATION, EMPTY_STATE, type RotationCard } from "@workspace/content";

/*
 * TV sizing (1080p, read from ~5 m): headings ≈ 1/20 of screen height (5vh),
 * body text never below ≈ 1/40 (2.5vh). All wording comes from @workspace/content.
 */
const BODY = 2.5; // vh
const BOARD_PAGE_MS = 20_000;
const SINGLE_SLIDE_MS = 12_000;
const CARD_MS = 12_000;
const CELEBRATION_MS = 15_000;
/** Scrolling list: seconds each need takes to pass by (one full loop = needs × this). */
const SCROLL_SEC_PER_NEED = 7;

// ---------- small helpers ----------

function neededByLabel(neededBy: string | null): string {
  if (!neededBy) return TV.urgent(null);
  const [y, m, d] = neededBy.split("-").map(Number);
  const due = new Date(y!, m! - 1, d!);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (days <= 0) return TV.urgentToday;
  if (days === 1) return TV.urgent("tomorrow");
  if (days < 7) return TV.urgent(due.toLocaleDateString("en-US", { weekday: "long" }));
  return TV.urgent(due.toLocaleDateString("en-US", { month: "long", day: "numeric" }));
}

function metDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

const almostThere = (n: Need) => !n.urgent && n.percentFunded >= TV.almostThereAt && n.percentFunded < 100;

/** Steps through items, each shown for its own duration. Resets when the sequence changes. */
function useSequence(length: number, durationAt: (i: number) => number, resetKey: string, paused: boolean, start = 0) {
  const [i, setI] = useState(start);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setI(0);
  }, [resetKey]);
  useEffect(() => {
    if (paused || length <= 1) return;
    const t = setTimeout(() => setI((x) => x + 1), durationAt(i % length));
    return () => clearTimeout(t);
  }, [i, length, paused, resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Also return how many full rotations have finished, so each rotation can show the next card.
  return { idx: length ? i % length : 0, rotation: length ? Math.floor(i / length) : 0 };
}

// ---------- building blocks ----------

function CommunityPanel({ data }: { data: ScreenData }) {
  const gave = [...data.needs, ...data.recentlyMet].reduce((s, n) => s + n.donorCount, 0);
  const stats = TV.sideStats(data.metThisMonth, gave, data.needs.length);
  return (
    <div data-testid="panel-community" className="text-right shrink-0">
      <p className="uppercase font-semibold text-accent" style={{ fontSize: `${BODY}vh`, letterSpacing: "0.14em" }}>{TV.sideHeading}</p>
      <p data-testid="text-community-stats" className="text-foreground mt-[0.5vh]" style={{ fontSize: `${BODY + 0.3}vh` }}>
        {stats.map((t, i) => (
          <span key={t}>{i > 0 && <span className="text-accent"> · </span>}<span className={i === 0 ? "font-semibold text-primary" : ""}>{t}</span></span>
        ))}
      </p>
    </div>
  );
}

function Header({ data }: { data: ScreenData }) {
  return (
    <div className="flex justify-between items-end gap-[3vw] mb-[1.6vh] shrink-0">
      <div className="min-w-0">
        <h1 data-testid="text-screen-header" className="font-serif font-semibold text-foreground" style={{ fontSize: "4.8vh", lineHeight: 1.05 }}>
          {TV.header}
        </h1>
        <p data-testid="text-near" className="text-muted-foreground mt-[0.6vh] truncate" style={{ fontSize: `${BODY + 0.3}vh` }}>
          {TV.subHeader}
        </p>
      </div>
      <CommunityPanel data={data} />
    </div>
  );
}

function Footer({ data, position }: { data: ScreenData; position?: string }) {
  return (
    <div className="shrink-0 mt-[1.4vh]">
      <div className="arch-rule mb-[1vh]" />
      <div className="flex justify-between text-muted-foreground" style={{ fontSize: `${BODY}vh` }}>
        <span data-testid="text-footer-masjid" className="font-semibold text-foreground/80 truncate">{data.board.masjidName}</span>
        <span>{position ? `${position} · ` : ""}{TV.footerRight}</span>
      </div>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="screen-root flex flex-col" style={{ padding: "2.6vh 3vw 2vh" }}>
      {children}
    </div>
  );
}

function Qr({ url, sizeVh, label = TV.qrLabel }: { url: string; sizeVh: number; label?: string }) {
  return (
    <div className="flex flex-col items-center shrink-0">
      <div style={{ background: "#ffffff", width: `${sizeVh}vh`, height: `${sizeVh}vh`, borderRadius: "0.8vh" }} className="shadow-sm">
        <QRCodeSVG value={url} marginSize={2} level="M" bgColor="#ffffff" fgColor="#0b1a1c" style={{ width: "100%", height: "100%" }} />
      </div>
      <span className="mt-[0.6vh] font-semibold uppercase text-primary text-center" style={{ fontSize: `${BODY}vh`, letterSpacing: "0.12em", lineHeight: 1.1 }}>{label}</span>
    </div>
  );
}

function Tag({ need, size = BODY }: { need: Need; size?: number }) {
  if (need.urgent) {
    return (
      <span data-testid={`tag-urgent-${need.id}`} className="urgent-tag inline-block rounded-full font-semibold whitespace-nowrap" style={{ fontSize: `${size}vh`, padding: "0.4vh 1.2vh" }}>
        {neededByLabel(need.neededBy)}
      </span>
    );
  }
  if (almostThere(need)) {
    return (
      <span data-testid={`tag-almost-${need.id}`} className="almost-tag inline-block rounded-full font-semibold whitespace-nowrap truncate max-w-full" style={{ fontSize: `${size}vh`, padding: "0.4vh 1.2vh" }}>
        {TV.almostThere}
      </span>
    );
  }
  return null;
}

function Bar({ pct, h }: { pct: number; h: number }) {
  return (
    <div className="w-full rounded-full bg-muted overflow-hidden" style={{ height: `${h}vh` }}>
      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

/** "$1,650 to go" large, then "of $4,800 CAD" and the percent, then people. */
function Money({ need, big }: { need: Need; big: number }) {
  return (
    <div>
      <p data-testid={`text-to-go-${need.id}`} className="font-serif font-semibold text-foreground" style={{ fontSize: `${big}vh`, lineHeight: 1 }}>
        {money(remaining(need.goal, need.raised), need.currency)} <span className="text-primary">{TV.toGo}</span>
      </p>
      <div className="mt-[1vh]"><Bar pct={need.percentFunded} h={0.9} /></div>
      <div className="flex justify-between items-baseline mt-[0.8vh]" style={{ fontSize: `${BODY}vh` }}>
        <span className="text-muted-foreground">{TV.of(moneyWithCode(need.goal, need.currency))}</span>
        <span className="text-accent font-semibold">{Math.round(need.percentFunded)}%</span>
      </div>
      {need.donorCount > 0 && (
        <p data-testid={`text-donors-${need.id}`} className="text-foreground/80 mt-[0.6vh]" style={{ fontSize: `${BODY}vh`, lineHeight: 1.2 }}>{TV.people(need.donorCount)}</p>
      )}
    </div>
  );
}

function Neighbourhood({ need }: { need: Need }) {
  return (
    <p className="uppercase font-semibold text-accent truncate" style={{ fontSize: `${BODY}vh`, letterSpacing: "0.12em" }}>{need.neighbourhood}</p>
  );
}

// ---------- full-screen cards (both layouts) ----------

function LineCard({ card }: { card: RotationCard }) {
  return (
    <div data-testid="card-zakat-line" className="h-full flex flex-col items-center justify-center text-center fade-in px-[8vw]">
      <div className="arch-rule w-[18vw] mb-[5vh]" />
      <p className="font-serif font-semibold text-foreground" style={{ fontSize: "7vh", lineHeight: 1.15 }}>{card.large}</p>
      {card.small && <p className="text-muted-foreground mt-[3vh]" style={{ fontSize: "3.4vh" }}>{card.small}</p>}
      <div className="arch-rule w-[18vw] mt-[5vh]" />
    </div>
  );
}

function RecentlyMetCard({ data }: { data: ScreenData }) {
  return (
    <div data-testid="card-recently-met" className="h-full flex flex-col fade-in px-[2vw]">
      <h2 className="font-serif font-semibold text-foreground" style={{ fontSize: "5.4vh", lineHeight: 1.1 }}>{TV.recentlyMetHeading}</h2>
      <div className="arch-rule my-[3vh]" />
      <ul className="space-y-[3vh] min-h-0 overflow-hidden">
        {data.recentlyMet.slice(0, 4).map((n) => (
          <li key={n.id} data-testid={`row-met-${n.id}`} className="flex justify-between items-baseline gap-[3vw]">
            <div className="min-w-0">
              <p className="font-serif font-semibold text-foreground" style={{ fontSize: "3.4vh", lineHeight: 1.15 }}>{n.sentence}</p>
              <p className="text-muted-foreground mt-[0.6vh]" style={{ fontSize: `${BODY}vh` }}>{TV.metTotals(moneyWithCode(n.raised, n.currency), n.donorCount)}</p>
            </div>
            <p className="shrink-0 font-semibold text-primary whitespace-nowrap" style={{ fontSize: `${BODY}vh` }}>{TV.metOn(metDate(n.metAt))}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Confetti: fixed positions so every TV renders the same light animation.
const CONFETTI_COLORS = ["hsl(42 80% 58%)", "hsl(186 45% 35%)", "hsl(34 70% 70%)", "hsl(150 35% 55%)"];
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: 4 + ((i * 37) % 92),
  dx: `${(((i * 17) % 11) - 5) * 1.2}vw`,
  w: 0.9 + ((i * 7) % 4) * 0.25,
  h: 1.6 + ((i * 5) % 3) * 0.4,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
  duration: 7 + ((i * 5) % 5),
  delay: -((i * 13) % 10) / 1.5,
}));

function Celebration({ need }: { need: Need }) {
  return (
    <div data-testid="screen-celebration" className="screen-root flex items-center justify-center overflow-hidden fade-in">
      <div className="celebrate-light" />
      {CONFETTI.map((c, i) => (
        <span key={i} className="confetti" style={{ left: `${c.left}%`, width: `${c.w}vh`, height: `${c.h}vh`, background: c.color, animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s`, ["--dx" as string]: c.dx }} />
      ))}
      <div className="relative z-10 text-center px-[10vw]">
        <div className="arch-rule w-[20vw] mx-auto mb-[4vh]" />
        <h1 className="font-serif font-semibold text-foreground" style={{ fontSize: "7.6vh", lineHeight: 1.1 }}>{CELEBRATION.large}</h1>
        <p className="text-foreground/80 mt-[2vh]" style={{ fontSize: "3.6vh" }}>{CELEBRATION.under}</p>
        <p data-testid="text-celebration-sentence" className="font-serif text-foreground/85 mt-[4vh]" style={{ fontSize: "3.8vh", lineHeight: 1.25 }}>{need.sentence}</p>
        <p data-testid="text-celebration-totals" className="font-semibold text-primary mt-[2.4vh]" style={{ fontSize: "3.4vh" }}>
          {CELEBRATION.totals(money(need.raised, need.currency), need.donorCount)}
        </p>
      </div>
    </div>
  );
}

// ---------- slide sequences ----------

type Slide =
  | { kind: "scroll" }
  | { kind: "need"; need: Need }
  | { kind: "card" }
  | { kind: "met" };

/** After every full pass through the needs: the next rotation card, then the "met" card if there is one. */
function endOfRotation(data: ScreenData): Slide[] {
  const out: Slide[] = [];
  if (ROTATION_CARDS.length) out.push({ kind: "card" });
  if (data.recentlyMet.length) out.push({ kind: "met" });
  return out;
}

/** Several needs at once: one full loop of the scrolling list, then the next message card. */
function boardSlides(): Slide[] {
  return [{ kind: "scroll" }, ...(ROTATION_CARDS.length ? [{ kind: "card" } as Slide] : [])];
}

/** Spotlight: an urgent need every other slide. */
function singleSlides(data: ScreenData): Slide[] {
  const urgent = data.needs.filter((n) => n.urgent);
  const normal = data.needs.filter((n) => !n.urgent);
  const order: Need[] = [];
  if (urgent.length && normal.length) {
    normal.forEach((n, j) => order.push(urgent[j % urgent.length]!, n));
  } else order.push(...data.needs);
  return [...order.map((need): Slide => ({ kind: "need", need })), ...endOfRotation(data)];
}

// ---------- layouts ----------

/** Charity logo / imam / ambassador badge, then "Verified by …". */
function Verified({ need, size = BODY }: { need: Need; size?: number }) {
  return (
    <span className="text-muted-foreground min-w-0 inline-flex" style={{ fontSize: `${size}vh` }}>
      <VerifiedBadge need={need} size={`${size * 1.8}vh`} />
    </span>
  );
}

function waitingLabel(postedAt: string | null): string | null {
  if (!postedAt) return null;
  return TV.waiting(Math.max(0, Math.floor((Date.now() - new Date(postedAt).getTime()) / 86_400_000)));
}

function ListCard({ need, boardId }: { need: Need; boardId: string }) {
  const waiting = waitingLabel(need.postedAt);
  return (
    <div data-testid={`card-need-${need.id}`} className={`rounded-[1.8vh] bg-card border border-card-border flex items-stretch ${need.urgent ? "urgent-card" : ""}`} style={{ padding: "2.4vh 2vw", gap: "2vw" }}>
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center gap-[1vw] min-w-0" style={{ minHeight: "3.4vh" }}>
          <Neighbourhood need={need} />
          <Tag need={need} />
        </div>
        <p className="font-serif font-semibold text-foreground mt-[0.8vh] line-clamp-2" style={{ fontSize: "3.2vh", lineHeight: 1.22 }}>{need.sentence}</p>
        <div className="flex-1 min-h-[1.2vh]" />
        <div className="flex justify-between items-baseline">
          <p data-testid={`text-to-go-${need.id}`} className="font-serif font-semibold text-foreground" style={{ fontSize: "3.6vh", lineHeight: 1 }}>
            {money(remaining(need.goal, need.raised), need.currency)} <span className="text-primary">{TV.toGo}</span>
          </p>
          <span className="text-muted-foreground" style={{ fontSize: `${BODY}vh` }}>{TV.of(moneyWithCode(need.goal, need.currency))}</span>
        </div>
        <div className="mt-[1vh]"><Bar pct={need.percentFunded} h={0.9} /></div>
        <div className="flex justify-between items-baseline gap-[1.4vw] mt-[0.8vh]" style={{ fontSize: `${BODY}vh` }}>
          <span className="text-foreground/80 truncate">{need.donorCount > 0 ? TV.peopleShort(need.donorCount) : ""}</span>
          {waiting && <span data-testid={`text-waiting-${need.id}`} className="text-muted-foreground shrink-0">{waiting}</span>}
        </div>
        <div className="mt-[1.2vh] min-w-0 flex"><Verified need={need} /></div>
      </div>
      <div className="shrink-0 border-l border-card-border pl-[2vw] flex items-center"><Qr url={scanUrl(boardId, need.id)} sizeVh={25} /></div>
    </div>
  );
}

/** Small QR for people who need zakat: opens the ask page (for themselves or someone they know). */
function AskBox({ boardId, qrVh = 11 }: { boardId: string; qrVh?: number }) {
  return (
    <div data-testid="panel-ask" className="flex items-center gap-[1.2vw] rounded-[1.6vh] border border-dashed border-accent/60 bg-card/60" style={{ padding: "1.4vh 1.2vw" }}>
      <div className="shrink-0 bg-white rounded-[0.6vh]" style={{ width: `${qrVh}vh`, height: `${qrVh}vh` }}>
        <QRCodeSVG value={askUrl(boardId)} marginSize={2} level="M" bgColor="#ffffff" fgColor="#0b1a1c" style={{ width: "100%", height: "100%" }} />
      </div>
      <div className="min-w-0">
        <p className="font-semibold text-foreground" style={{ fontSize: "3vh", lineHeight: 1.1 }}>{TV.askHeading}</p>
        <p className="text-muted-foreground mt-[0.5vh]" style={{ fontSize: `${BODY}vh`, lineHeight: 1.25 }}>{TV.askText}</p>
        <p className="uppercase font-semibold text-accent mt-[0.8vh]" style={{ fontSize: `${BODY - 0.2}vh`, letterSpacing: "0.12em" }}>{TV.askQrLabel}</p>
      </div>
    </div>
  );
}

/** Left column: what this is, this community's impact, recently met needs. */
function ImpactColumn({ data }: { data: ScreenData }) {
  return (
    <div className="h-full flex flex-col min-h-0">
      <h1 data-testid="text-screen-header" className="font-serif font-semibold text-foreground" style={{ fontSize: "5.2vh", lineHeight: 1.08 }}>{TV.header}</h1>
      <p data-testid="text-near" className="text-muted-foreground mt-[1vh]" style={{ fontSize: "2.8vh" }}>{TV.subHeader}</p>
      <div data-testid="panel-community" className="mt-[2.4vh] rounded-[2vh] bg-card border border-card-border flex-1 min-h-0 flex flex-col overflow-hidden" style={{ padding: "2.4vh 1.8vw" }}>
        <p className="flex items-center gap-[0.8vh] uppercase font-semibold text-muted-foreground" style={{ fontSize: `${BODY}vh`, letterSpacing: "0.14em" }}>
          <span className="inline-block rounded-full bg-primary" style={{ width: "1.1vh", height: "1.1vh" }} />{TV.impactHeading}
        </p>
        <div className="grid grid-cols-[auto_1fr] gap-x-[2.4vw] mt-[1.4vh]">
          <p data-testid="text-impact-met" className="font-serif font-semibold text-foreground" style={{ fontSize: "6.2vh", lineHeight: 1 }}>{data.metThisMonth}</p>
          <p data-testid="text-impact-given" className="font-serif font-semibold text-foreground" style={{ fontSize: "6.2vh", lineHeight: 1 }}>{money(data.totals.raised, data.totals.currency)}</p>
          <p className="uppercase text-muted-foreground mt-[1vh]" style={{ fontSize: `${BODY - 0.3}vh`, letterSpacing: "0.1em", lineHeight: 1.2 }}>{TV.impactMet}</p>
          <p className="uppercase text-muted-foreground mt-[1vh]" style={{ fontSize: `${BODY - 0.3}vh`, letterSpacing: "0.1em", lineHeight: 1.2 }}>{TV.impactGiven}</p>
        </div>
        {data.recentlyMet.length > 0 && (
          <>
            <div className="border-t border-card-border my-[1.8vh]" />
            <p className="uppercase font-semibold text-muted-foreground" style={{ fontSize: `${BODY}vh`, letterSpacing: "0.14em" }}>{TV.recentlyMetHeading}</p>
            <ul className="mt-[1vh] space-y-[1.2vh] min-h-0 overflow-hidden">
              {data.recentlyMet.slice(0, 2).map((n) => (
                <li key={n.id} data-testid={`row-met-${n.id}`} className="flex items-center justify-between gap-[1vw]">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate" style={{ fontSize: `${BODY + 0.2}vh` }}>{n.title}</p>
                    <p className="uppercase text-muted-foreground truncate" style={{ fontSize: `${BODY - 0.4}vh`, letterSpacing: "0.08em" }}>{n.neighbourhood}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-card-border bg-background font-semibold text-primary" style={{ fontSize: `${BODY - 0.3}vh`, padding: "0.3vh 1.1vh" }}>{TV.metChip}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="shrink-0 mt-[1.8vh]"><AskBox boardId={data.board.id} /></div>
      <div className="shrink-0 mt-[1.4vh]" style={{ fontSize: `${BODY}vh`, lineHeight: 1.3 }}>
        <p data-testid="text-footer-masjid" className="font-semibold text-foreground/80 truncate">{data.board.masjidName}</p>
      </div>
    </div>
  );
}

/** Right column: every open need, scrolling up slowly in a loop (CSS transform only, light on TV browsers). */
function ScrollingNeeds({ data }: { data: ScreenData }) {
  const needs = data.needs;
  const loop = needs.length >= 3;
  const items = loop ? [...needs, ...needs] : needs;
  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex items-center gap-[1.4vw] shrink-0" style={{ fontSize: `${BODY}vh` }}>
        <span data-testid="text-open-count" className="text-muted-foreground whitespace-nowrap">{TV.openCount(needs.length)}</span>
        <span className="flex-1 border-t border-card-border" />
      </div>
      <div className="scroll-mask relative flex-1 min-h-0 overflow-hidden mt-[1.6vh]">
        <div className={loop ? "need-scroll" : ""} style={loop ? { animationDuration: `${needs.length * SCROLL_SEC_PER_NEED}s` } : undefined}>
          {items.map((n, i) => (
            <div key={`${n.id}-${i}`} style={{ paddingBottom: "2vh" }}><ListCard need={n} boardId={data.board.id} /></div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ScrollBoard({ data }: { data: ScreenData }) {
  return (
    <div className="h-full grid fade-in" style={{ gridTemplateColumns: "29vw 1fr", gap: "3vw" }}>
      <ImpactColumn data={data} />
      <ScrollingNeeds data={data} />
    </div>
  );
}

function SingleNeed({ need, boardId }: { need: Need; boardId: string }) {
  return (
    <div className="h-full flex items-center gap-[4vw] fade-in">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-[1.4vw]">
          <Neighbourhood need={need} />
          <Tag need={need} size={3} />
        </div>
        <h2 data-testid="text-need-sentence" className="font-serif font-semibold text-foreground mt-[2vh]" style={{ fontSize: "5.6vh", lineHeight: 1.12 }}>{need.sentence}</h2>
        <div className="mt-[3.5vh] max-w-[46vw]"><Money need={need} big={6.4} /></div>
        <div className="mt-[3vh]"><Verified need={need} size={2.8} /></div>
        <div className="mt-[3vh] max-w-[30vw]"><AskBox boardId={boardId} qrVh={10} /></div>
      </div>
      <Qr url={scanUrl(boardId, need.id)} sizeVh={52} />
    </div>
  );
}

function Rotation({ data, slides, needMs, startCard, jumpToCard }: { data: ScreenData; slides: Slide[]; needMs: number; startCard: number; jumpToCard: boolean }) {
  const key = slides.map((s) => (s.kind === "need" ? s.need.id : s.kind)).join("|") + `|${data.needs.map((n) => n.id).join(",")}`;
  const scrollMs = Math.max(data.needs.length, 3) * SCROLL_SEC_PER_NEED * 1000;
  const duration = (i: number) => (slides[i]?.kind === "scroll" ? scrollMs : slides[i]?.kind === "need" ? needMs : CARD_MS);
  const { idx, rotation } = useSequence(slides.length, duration, key, false, jumpToCard ? Math.max(0, slides.findIndex((s) => s.kind === "card")) : 0);
  const slide = slides[idx]!;
  const isNeed = slide.kind === "need";
  const needSlides = slides.filter((s) => s.kind === "need").length;
  const position = slides.slice(0, idx + 1).filter((s) => s.kind === "need").length;
  const card = ROTATION_CARDS[(startCard + rotation) % ROTATION_CARDS.length]!;
  if (slide.kind === "scroll") {
    return <Frame><div className="flex-1 min-h-0" key={`${rotation}-${idx}`}><ScrollBoard data={data} /></div></Frame>;
  }
  return (
    <Frame>
      {(isNeed || slide.kind === "met") && <Header data={data} />}
      <div className="flex-1 min-h-0" key={`${rotation}-${idx}`}>
        {slide.kind === "need" && <SingleNeed need={slide.need} boardId={data.board.id} />}
        {slide.kind === "card" && <LineCard card={card} />}
        {slide.kind === "met" && <RecentlyMetCard data={data} />}
      </div>
      <Footer data={data} position={isNeed && needSlides > 1 ? TV.pageOf(position, needSlides) : undefined} />
    </Frame>
  );
}

// ---------- states ----------

function Calm({ title, sub }: { title: string; sub?: string }) {
  return (
    <Frame>
      <div className="h-full flex flex-col items-center justify-center text-center fade-in">
        <div className="arch-rule w-[18vw] mb-[4vh]" />
        <h1 className="font-serif font-semibold text-foreground" style={{ fontSize: "6vh", lineHeight: 1.1 }}>{title}</h1>
        {sub && <p className="text-muted-foreground mt-[2vh]" style={{ fontSize: "3vh" }}>{sub}</p>}
        <div className="arch-rule w-[18vw] mt-[4vh]" />
      </div>
    </Frame>
  );
}

function Referral({ data }: { data: ScreenData }) {
  return (
    <Frame>
      <Header data={data} />
      <div data-testid="panel-referral" className="flex-1 min-h-0 flex items-center justify-center gap-[6vw] fade-in">
        <div className="max-w-[50vw]">
          <div className="arch-rule w-[14vw] mb-[4vh]" />
          <h2 className="font-serif font-semibold text-foreground" style={{ fontSize: "6.6vh", lineHeight: 1.1 }}>{EMPTY_STATE.large}</h2>
          <p className="text-muted-foreground mt-[3vh]" style={{ fontSize: "3.4vh", lineHeight: 1.35 }}>{EMPTY_STATE.small}</p>
        </div>
        <Qr url={EMPTY_STATE.referUrl} sizeVh={44} label={EMPTY_STATE.qrLabel} />
      </div>
      <Footer data={data} />
    </Frame>
  );
}

// ---------- celebration detection ----------

/**
 * Watches refreshes: a need that was open last time and is now met gets a
 * 15-second celebration. ?demo=celebrate shows one on demand.
 */
function useCelebrations(data: ScreenData | undefined, demo: boolean) {
  const prevOpen = useRef<Set<string> | null>(null);
  const demoDone = useRef(false);
  const [queue, setQueue] = useState<Need[]>([]);

  useEffect(() => {
    if (!data) return;
    const newlyMet = prevOpen.current ? data.recentlyMet.filter((n) => prevOpen.current!.has(n.id)) : [];
    prevOpen.current = new Set(data.needs.map((n) => n.id));
    const add: Need[] = [...newlyMet];
    if (demo && !demoDone.current) {
      demoDone.current = true;
      const sample = data.recentlyMet[0] ?? (data.needs[0] && { ...data.needs[0], raised: data.needs[0].goal, percentFunded: 100 });
      if (sample) add.push(sample);
    }
    if (add.length) setQueue((q) => [...q, ...add]);
  }, [data, demo]);

  useEffect(() => {
    if (!queue.length) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), CELEBRATION_MS);
    return () => clearTimeout(t);
  }, [queue]);

  return queue[0] ?? null;
}

// ---------- pages ----------

/** Tells the masjid dashboard the TV is on: once on open, then every 5 minutes. */
function useHeartbeat(boardId: string) {
  useEffect(() => {
    if (!boardId) return;
    const beat = () => { sendHeartbeat(boardId).catch(() => { /* offline: the dashboard will show it */ }); };
    beat();
    const t = setInterval(beat, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [boardId]);
}

export function BoardScreen({ boardId }: { boardId: string }) {
  useHeartbeat(boardId);
  const params = new URLSearchParams(useSearch());
  const demo = params.get("demo") === "celebrate";
  // ?card=1-3 starts the rotation on that card, for demos and screenshots.
  const cardParam = params.get("card");
  const startCard = Math.max(0, (Number(cardParam) || 1) - 1);
  const jumpToCard = cardParam != null;
  const { data, isLoading, error } = useGetBoardScreen(boardId, {
    query: {
      enabled: !!boardId,
      queryKey: getGetBoardScreenQueryKey(boardId),
      retry: 1,
      // Re-fetch every 10 minutes; keep showing the last good data if a refresh fails.
      refetchInterval: (q) => (q.state.data?.refreshSeconds ?? 600) * 1000,
      refetchIntervalInBackground: true,
    },
  });
  const celebrating = useCelebrations(data, demo);
  // ?layout=single|board previews the other screen style (demo tour).
  const layoutParam = params.get("layout");
  const layout = layoutParam === "single" || layoutParam === "board" ? layoutParam : data?.board.layout;
  const slides = useMemo(() => (data ? (layout === "single" ? singleSlides(data) : boardSlides()) : []), [data, layout]);

  if (isLoading) return <Calm title={TV.loading} />;
  if (error || !data) {
    if (error?.status === 404) return <Calm title={TV.notFound} sub={TV.notFoundSub} />;
    return <Calm title={TV.offline} />;
  }
  if (data.board.paused) return <Calm title={TV.paused} sub={data.board.masjidName} />;
  if (celebrating) return <Celebration need={celebrating} />;
  if (data.needs.length === 0) return <Referral data={data} />;
  return <Rotation data={data} slides={slides} startCard={startCard} jumpToCard={jumpToCard} needMs={layout === "single" ? SINGLE_SLIDE_MS : BOARD_PAGE_MS} />;
}

export default function Screen() {
  const { boardId = "" } = useParams<{ boardId: string }>();
  // Remount when the query changes (?card=, ?demo=, ?layout=) so demo links start fresh.
  return <BoardScreen key={useSearch()} boardId={boardId} />;
}

/** /m/:code — short link that's easy to type on a TV remote. */
export function ShortCodeScreen() {
  const { code = "" } = useParams<{ code: string }>();
  const { data, isLoading, error } = useGetBoardByCode(code, {
    query: { enabled: !!code, queryKey: getGetBoardByCodeQueryKey(code), retry: 1 },
  });
  if (isLoading) return <Calm title={TV.loading} />;
  if (error || !data) return <Calm title={TV.noCode(code.toUpperCase())} sub={TV.noCodeSub} />;
  return <BoardScreen boardId={data.id} />;
}

/**
 * /preview/:postcode — the screen for a postcode before the masjid is saved (setup step 2).
 * The setup page shows it scaled down in an iframe, so it renders at real TV proportions.
 */
export function PreviewScreen() {
  const { postcode = "" } = useParams<{ postcode: string }>();
  const params = { postalCode: decodeURIComponent(postcode) };
  const { data, isLoading, error } = useGetScreenPreview(params, {
    query: { enabled: !!postcode, queryKey: getGetScreenPreviewQueryKey(params), retry: false, staleTime: 5 * 60_000 },
  });
  const slides = useMemo(() => (data ? boardSlides() : []), [data]);
  if (isLoading) return <Calm title={TV.loading} />;
  if (error || !data) return <Calm title={TV.offline} />;
  if (data.needs.length === 0) return <Referral data={data} />;
  return <Rotation data={data} slides={slides} startCard={0} jumpToCard={false} needMs={BOARD_PAGE_MS} />;
}
