import { useEffect } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, ArrowRight, List, X } from "lucide-react";
import { DEMO_TOUR } from "@workspace/content";
import { lastStep, setTour, useTourOn, useTourPaths } from "@/lib/tour";

/** Floating Back / Next bar shown on every page while the demo tour is on. */
export function TourBar() {
  const on = useTourOn();
  const [location, navigate] = useLocation();
  const search = useSearch();
  const paths = useTourPaths(on);

  const here = search ? `${location}?${search}` : location;
  const exact = paths?.indexOf(here) ?? -1;
  const byPath = exact >= 0 ? exact : (paths?.findIndex((p) => p === location) ?? -1);
  const idx = byPath >= 0 ? byPath : -1;

  useEffect(() => { if (on && idx >= 0) setTour(true, idx); }, [on, idx]);

  if (!on || !paths || location === "/demo" || location.startsWith("/preview/")) return null;
  const total = paths.length;
  const current = idx >= 0 ? idx : lastStep();
  const step = DEMO_TOUR.steps[current]!;
  const go = (i: number) => { setTour(true, i); navigate(paths[i]!); window.scrollTo(0, 0); };
  const btn = "inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold";

  return (
    <>
      <div className="h-36 print:hidden" aria-hidden="true" />
      <div data-testid="bar-tour" className="fixed inset-x-0 bottom-3 z-[1000] flex justify-center px-3 print:hidden" style={{ cursor: "auto" }}>
        <div className="w-full max-w-3xl rounded-xl border border-accent/40 bg-card/95 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.35)] backdrop-blur px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                {DEMO_TOUR.barLabel} · {idx >= 0 ? DEMO_TOUR.stepOf(current + 1, total) : DEMO_TOUR.offPath} · {step.who}
              </p>
              {idx >= 0 ? (
                <>
                  <p data-testid="text-tour-title" className="font-serif text-lg font-semibold leading-tight mt-0.5">{step.title}</p>
                  <p className="text-sm text-muted-foreground leading-snug mt-0.5">{step.text}</p>
                </>
              ) : (
                <button type="button" onClick={() => go(current)} className="mt-1 text-sm font-semibold text-primary underline underline-offset-4">{DEMO_TOUR.returnTo}: {step.title}</button>
              )}
            </div>
            <button type="button" aria-label={DEMO_TOUR.exit} title={DEMO_TOUR.exit} data-testid="button-tour-exit" onClick={() => setTour(false)} className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-secondary"><X className="h-4 w-4" /></button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <button type="button" data-testid="button-tour-back" disabled={idx === 0} onClick={() => go(Math.max(0, (idx >= 0 ? idx : current + 1) - 1))} className={`${btn} border border-input bg-card hover:border-primary disabled:opacity-40`}>
              <ArrowLeft className="h-4 w-4" /> {DEMO_TOUR.back}
            </button>
            <Link href="/demo" data-testid="link-tour-all" className={`${btn} text-muted-foreground hover:text-foreground`}><List className="h-4 w-4" /> {DEMO_TOUR.allSteps}</Link>
            <div className="flex-1" />
            {idx === total - 1 ? (
              <Link href="/demo" onClick={() => setTour(true, 0)} className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}>{DEMO_TOUR.finish}</Link>
            ) : (
              <button type="button" data-testid="button-tour-next" onClick={() => go(idx >= 0 ? idx + 1 : current)} className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}>
                {DEMO_TOUR.next} <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
