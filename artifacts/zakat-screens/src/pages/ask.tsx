import { useState } from "react";
import { useParams } from "wouter";
import { ArrowUpRight, User, Users } from "lucide-react";
import { ASK_PAGE } from "@workspace/content";

type Who = "self" | "other";

/** /ask/:boardId — opened from the small "Need zakat?" QR on the TV. Sends people to start a zakat request on LaunchGood. */
export default function AskPage() {
  const { boardId = "" } = useParams<{ boardId: string }>();
  const [who, setWho] = useState<Who>("self");
  const start = `${ASK_PAGE.startUrl}?utm_source=masjid_screen&utm_medium=qr&utm_campaign=${encodeURIComponent(`ask_${boardId}`)}`;
  const choice = (v: Who, label: string, Icon: typeof User) => (
    <button
      type="button"
      data-testid={`button-ask-${v}`}
      aria-pressed={who === v}
      onClick={() => setWho(v)}
      className={`flex-1 flex items-center justify-center gap-2 rounded-xl border-2 py-3.5 text-[0.95rem] font-semibold transition-colors ${who === v ? "border-primary bg-primary/10 text-primary" : "border-input bg-card text-foreground/80"}`}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );

  return (
    <div className="min-h-[100dvh] w-full">
      <main className="mx-auto max-w-md px-5 pt-7 pb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{ASK_PAGE.topLine}</p>
        <h1 data-testid="text-ask-heading" className="font-serif text-[1.9rem] leading-[1.15] font-semibold text-foreground mt-3">{ASK_PAGE.heading}</h1>
        <p className="mt-3 text-muted-foreground">{ASK_PAGE.intro}</p>

        <p className="mt-7 text-sm font-semibold text-foreground">{ASK_PAGE.whoQuestion}</p>
        <div className="mt-2 flex gap-3">
          {choice("self", ASK_PAGE.forSelf, User)}
          {choice("other", ASK_PAGE.forOther, Users)}
        </div>

        <p className="mt-7 text-sm font-semibold text-foreground">{ASK_PAGE.stepsHeading}</p>
        <ol data-testid="list-ask-steps" className="mt-3 space-y-3">
          {ASK_PAGE.steps[who].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="shrink-0 h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center">{i + 1}</span>
              <span className="text-[0.95rem] text-foreground/85 leading-snug">{step}</span>
            </li>
          ))}
        </ol>

        <a href={start} target="_blank" rel="noopener" data-testid="link-start-launchgood"
          className="mt-8 flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-4 text-lg font-semibold shadow-[0_12px_24px_-12px_hsl(186_52%_22%/0.6)]">
          {ASK_PAGE.startButton} <ArrowUpRight className="h-5 w-5" />
        </a>
        <p className="mt-2 text-center text-xs text-muted-foreground">{ASK_PAGE.startNote}</p>
        <p className="mt-4 text-center text-sm text-foreground/80">{ASK_PAGE.privacy}</p>

        <div className="mt-8 rounded-xl border border-card-border bg-card p-5">
          <p className="font-semibold text-foreground">{ASK_PAGE.talkHeading}</p>
          <p className="mt-1 text-sm text-muted-foreground">{ASK_PAGE.talkText}</p>
          <a href={ASK_PAGE.policyUrl} target="_blank" rel="noopener" data-testid="link-zakat-policy" className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">{ASK_PAGE.policyLink}</a>
        </div>
      </main>
    </div>
  );
}
