import { useLocation } from "wouter";
import { ArrowRight } from "lucide-react";
import { DEMO_TOUR, SETUP } from "@workspace/content";
import { setTour, useTourPaths } from "@/lib/tour";

/** /demo — the reviewer's starting point: every step of the tour on one page. */
export default function Demo() {
  const [, navigate] = useLocation();
  const paths = useTourPaths(true);
  const go = (i: number) => { if (!paths) return; setTour(true, i); navigate(paths[i]!); window.scrollTo(0, 0); };

  return (
    <div className="min-h-[100dvh] w-full">
      <main className="mx-auto max-w-3xl px-5 py-12 md:py-16 fade-in">
        <p lang="ar" dir="rtl" className="font-arabic text-accent text-3xl" style={{ textAlign: "left" }}>{SETUP.arabic}</p>
        <h1 className="font-serif text-5xl font-semibold leading-tight mt-2">{DEMO_TOUR.heading}</h1>
        <p className="text-lg text-muted-foreground mt-3 leading-relaxed">{DEMO_TOUR.intro}</p>
        <button type="button" data-testid="button-start-tour" disabled={!paths} onClick={() => go(0)}
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary text-primary-foreground px-6 py-3.5 text-base font-semibold hover:bg-primary/90 disabled:opacity-60">
          {DEMO_TOUR.start} <ArrowRight className="h-4 w-4" />
        </button>
        <div className="arch-rule my-10" />
        <ol className="space-y-2">
          {DEMO_TOUR.steps.map((s, i) => (
            <li key={s.title}>
              <button type="button" data-testid={`button-tour-step-${i + 1}`} disabled={!paths} onClick={() => go(i)}
                className="w-full text-left flex gap-4 items-start rounded-lg border border-card-border bg-card px-4 py-3.5 hover:border-primary/50 transition-colors">
                <span className="font-serif text-2xl text-primary w-7 shrink-0 leading-none mt-0.5">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">{s.who}</span>
                  <span className="block font-semibold text-foreground">{s.title}</span>
                  <span className="block text-sm text-muted-foreground mt-0.5">{s.text}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-muted-foreground">{DEMO_TOUR.sampleNote}</p>
        <p className="mt-2 text-sm text-muted-foreground">{DEMO_TOUR.opsNote}</p>
      </main>
    </div>
  );
}
