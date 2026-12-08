import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, RotateCcw } from "lucide-react";
import { DEMO_FLOW, DEMO_TOUR, SETUP, type FlowLane, type FlowNode } from "@workspace/content";
import { FlowArt } from "@/components/flow-art";
import { setTour, useTourPaths } from "@/lib/tour";

/**
 * /demo — the reviewer's starting point: the demo tour drawn as one connected system.
 * Four lanes (who), rows (when), and a gold thread for what passes between parts.
 */
const LANES: FlowLane[] = ["admin", "tv", "phone", "beyond"];
const GOLD = "hsl(40 70% 50%)";

type Box = { x: number; y: number; w: number; h: number };
type Drawn = { d: string; lx: number; ly: number; label: string; optional?: boolean; key: string };

function route(a: Box, b: Box): { d: string; lx: number; ly: number } {
  const sameRow = Math.abs(a.y - b.y) < 4;
  if (sameRow) {
    const right = b.x > a.x;
    const x0 = right ? a.x + a.w : a.x, y0 = a.y + a.h / 2;
    const x3 = right ? b.x : b.x + b.w, y3 = b.y + b.h / 2;
    const dx = (x3 - x0) / 2;
    return { d: `M${x0} ${y0} C${x0 + dx} ${y0} ${x3 - dx} ${y3} ${x3} ${y3}`, lx: (x0 + x3) / 2, ly: (y0 + y3) / 2 };
  }
  const x0 = a.x + a.w / 2, y0 = a.y + a.h;
  const x3 = b.x + b.w / 2, y3 = b.y;
  const k = Math.max(28, (y3 - y0) * 0.5);
  const [x1, y1, x2, y2] = [x0, y0 + k, x3, y3 - k];
  // Label sits a little past the middle, nearer the receiving part, so threads that share a start don't stack labels.
  const t = 0.62, u = 1 - t;
  const at = (p0: number, p1: number, p2: number, p3: number) => u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  return { d: `M${x0} ${y0} C${x1} ${y1} ${x2} ${y2} ${x3} ${y3}`, lx: at(x0, x1, x2, x3), ly: at(y0, y1, y2, y3) };
}

export default function DemoFlow() {
  const [, navigate] = useLocation();
  const paths = useTourPaths(true);
  const open = (step: number) => {
    if (!paths) return;
    setTour(true, step - 1);
    navigate(paths[step - 1]!);
    window.scrollTo(0, 0);
  };

  const wrap = useRef<HTMLDivElement>(null);
  const nodeEls = useRef<Record<string, HTMLElement | null>>({});
  const [drawn, setDrawn] = useState<{ w: number; h: number; edges: Drawn[] } | null>(null);

  const measure = useCallback(() => {
    const root = wrap.current;
    if (!root || root.offsetParent === null) return setDrawn(null);
    const r0 = root.getBoundingClientRect();
    const box = (id: string): Box | null => {
      const el = nodeEls.current[id];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left - r0.left, y: r.top - r0.top, w: r.width, h: r.height };
    };
    const edges: Drawn[] = [];
    for (const e of DEMO_FLOW.edges) {
      const a = box(e.from), b = box(e.to);
      if (a && b) edges.push({ ...route(a, b), label: e.label, optional: e.optional, key: `${e.from}-${e.to}` });
    }
    setDrawn({ w: r0.width, h: r0.height, edges });
  }, []);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const byId = Object.fromEntries(DEMO_FLOW.nodes.map((n) => [n.id, n]));
  const rows = Math.max(...DEMO_FLOW.nodes.map((n) => n.row));
  // Phone layout follows the main thread first, then the poster branch.
  const PHONE_ORDER = ["setup", "board", "spotlight", "story", "need", "launchgood", "celebrate", "message", "dashboard", "poster", "list", "community"];
  const ordered = PHONE_ORDER.map((id) => byId[id]!).filter(Boolean);

  return (
    <div className="min-h-[100dvh] w-full">
      <style>{`@keyframes stc-thread{to{stroke-dashoffset:-24}}.stc-thread{animation:stc-thread 1.6s linear infinite}@media (prefers-reduced-motion:reduce){.stc-thread{animation:none}}`}</style>
      <main className="mx-auto max-w-6xl px-5 py-12 md:py-16 fade-in">
        <header className="max-w-3xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">{DEMO_FLOW.eyebrow}</p>
          <p lang="ar" dir="rtl" className="font-arabic text-accent text-3xl mt-2" style={{ textAlign: "left" }}>{SETUP.arabic}</p>
          <h1 className="font-serif text-4xl md:text-5xl font-semibold leading-tight mt-1">{DEMO_FLOW.heading}</h1>
          <p className="text-lg text-muted-foreground mt-3 leading-relaxed">{DEMO_FLOW.intro}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button type="button" data-testid="button-flow-start" disabled={!paths} onClick={() => open(1)}
              className="inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-6 py-3.5 text-base font-semibold hover:bg-primary/90 disabled:opacity-60">
              {DEMO_FLOW.start} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <Legend />
        </header>

        <div className="arch-rule my-10" />

        {/* Desktop: lanes and threads */}
        <div className="hidden md:block">
          <div className="grid grid-cols-4 gap-x-8 mb-4">
            {LANES.map((l) => (
              <div key={l} className="border-b-2 border-primary/15 pb-2">
                <p className="font-serif text-xl font-semibold">{DEMO_FLOW.lanes[l].title}</p>
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{DEMO_FLOW.lanes[l].sub}</p>
              </div>
            ))}
          </div>
          <div ref={wrap} className="relative grid grid-cols-4 gap-x-8 gap-y-14" style={{ gridTemplateRows: `repeat(${rows}, auto)` }}>
            {LANES.map((l, i) => (
              <div key={l} aria-hidden="true" className={`rounded-xl ${i % 2 ? "bg-secondary/40" : "bg-card/30"}`}
                style={{ gridColumn: i + 1, gridRow: `1 / span ${rows}`, margin: "-12px -12px" }} />
            ))}
            {drawn && (
              <svg className="pointer-events-none absolute inset-0 z-[1]" width={drawn.w} height={drawn.h} aria-hidden="true">
                <defs>
                  <marker id="stc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0 0L10 5L0 10z" fill={GOLD} />
                  </marker>
                </defs>
                {drawn.edges.map((e) => (
                  <g key={e.key}>
                    <path d={e.d} fill="none" stroke="hsl(40 70% 50% / .18)" strokeWidth={7} strokeLinecap="round" />
                    <path d={e.d} fill="none" stroke={GOLD} strokeWidth={2} strokeDasharray={e.optional ? "3 6" : "8 4"}
                      className={e.optional ? undefined : "stc-thread"} markerEnd="url(#stc-arrow)" opacity={e.optional ? 0.75 : 1} />
                  </g>
                ))}
              </svg>
            )}
            {drawn?.edges.map((e) => (
              <span key={e.key} className="absolute z-[3] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-accent/40 bg-card px-2.5 py-0.5 text-[11px] font-semibold text-accent shadow-sm"
                style={{ left: e.lx, top: e.ly }}>{e.label}</span>
            ))}
            {DEMO_FLOW.nodes.map((n) => (
              <div key={n.id} className="relative z-[2]" style={{ gridColumn: LANES.indexOf(n.lane) + 1, gridRow: n.row }}>
                <NodeCard n={n} disabled={!paths} onOpen={open} refCb={(el) => { nodeEls.current[n.id] = el; }} />
              </div>
            ))}
          </div>
        </div>

        {/* Phone: one column, the thread runs down the left */}
        <ol className="md:hidden relative space-y-6 pl-6">
          <span aria-hidden="true" className="absolute left-2 top-2 bottom-2 w-0.5" style={{ background: `repeating-linear-gradient(${GOLD} 0 8px, transparent 8px 12px)` }} />
          {ordered.map((n) => (
            <li key={n.id} className="relative">
              <span aria-hidden="true" className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-card" style={{ background: GOLD }} />
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-1.5">{DEMO_FLOW.lanes[n.lane].title}</p>
              <NodeCard n={n} disabled={!paths} onOpen={open} />
              <ul className="mt-2 space-y-1">
                {DEMO_FLOW.edges.filter((e) => e.from === n.id).map((e) => (
                  <li key={e.to} className="text-xs text-muted-foreground">
                    <span className="font-semibold text-accent">{e.label}</span> → {byId[e.to]?.title}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <p className="mt-12 flex items-center justify-center gap-2 text-center font-serif text-xl text-primary">
          <RotateCcw className="h-5 w-5 text-accent" /> {DEMO_FLOW.loopNote}
        </p>
        <div className="arch-rule my-10" />
        <p className="text-sm text-muted-foreground">{DEMO_TOUR.sampleNote}</p>
        <p className="mt-2 text-sm text-muted-foreground">{DEMO_TOUR.opsNote}</p>
      </main>
    </div>
  );
}

function NodeCard({ n, disabled, onOpen, refCb }: { n: FlowNode; disabled: boolean; onOpen: (step: number) => void; refCb?: (el: HTMLElement | null) => void }) {
  const inner = (
    <>
      <div className="relative rounded-md bg-background/70 border border-card-border/70 grid place-items-center py-2">
        <FlowArt name={n.art} className="h-16 w-auto" />
        {n.step ? (
          <span className="absolute -top-3 -left-3 grid h-8 w-8 place-items-center rounded-full bg-primary font-serif text-lg font-semibold text-primary-foreground shadow">{n.step}</span>
        ) : null}
      </div>
      <p className="mt-2.5 font-semibold leading-tight text-foreground">{n.title}</p>
      <p className="mt-0.5 text-sm text-muted-foreground leading-snug">{n.text}</p>
    </>
  );
  if (!n.step) {
    return (
      <div ref={refCb} data-testid={`flow-node-${n.id}`} className="rounded-xl border border-dashed border-accent/60 bg-card/80 p-3">
        {inner}
      </div>
    );
  }
  return (
    <button ref={refCb} type="button" data-testid={`flow-node-${n.id}`} disabled={disabled} onClick={() => onOpen(n.step!)}
      className="block w-full text-left rounded-xl border border-card-border bg-card p-3 shadow-[0_6px_18px_-12px_rgba(0,0,0,0.35)] transition hover:-translate-y-0.5 hover:border-primary/60">
      {inner}
    </button>
  );
}

function Legend() {
  return (
    <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-2">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">1</span>{DEMO_FLOW.legendStep}
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-4 w-6 rounded border border-dashed border-accent/70" />{DEMO_FLOW.legendContext}
      </span>
      <span className="inline-flex items-center gap-2">
        <svg width="28" height="6" aria-hidden="true"><path d="M0 3h28" stroke={GOLD} strokeWidth="2" strokeDasharray="3 6" /></svg>{DEMO_FLOW.legendOptional}
      </span>
    </div>
  );
}
