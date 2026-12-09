import { useParams } from "wouter";
import { QRCodeSVG } from "qrcode.react";
import {
  useGetBoardByCode,
  getGetBoardByCodeQueryKey,
  useGetBoardScreen,
  getGetBoardScreenQueryKey,
} from "@workspace/api-client-react";
import { POSTER, TV, EMPTY_STATE } from "@workspace/content";
import { money, moneyWithCode, needsListUrl, remaining, scanUrl, shortTvLink } from "@/lib/format";

function useBoardByCode() {
  const { code = "" } = useParams<{ code: string }>();
  const board = useGetBoardByCode(code, { query: { enabled: !!code, queryKey: getGetBoardByCodeQueryKey(code), retry: 1 } });
  return { code, board };
}

/** /poster/:code — printable A4 poster for screens that only play USB slides or PowerPoint. */
export function Poster() {
  const { code, board } = useBoardByCode();
  if (board.isLoading) return <p className="p-10 text-muted-foreground">Preparing your poster…</p>;
  if (!board.data) return <p className="p-10">No screen with the code {code.toUpperCase()}.</p>;
  const b = board.data;
  return (
    <div className="poster-page min-h-[100dvh] bg-secondary/40 py-8 print:p-0 print:bg-white">
      <div className="mx-auto mb-6 flex max-w-[210mm] items-center justify-between px-2 print:hidden">
        <p className="text-sm text-muted-foreground">A4 poster · print at 100% scale. You can also save it as a PDF or an image for a USB slide.</p>
        <button type="button" data-testid="button-print-poster" onClick={() => window.print()} className="rounded-md bg-primary text-primary-foreground px-5 py-2 font-semibold">Print</button>
      </div>
      <article data-testid="poster" className="poster-sheet mx-auto flex flex-col items-center bg-[hsl(42_45%_98%)] text-center shadow-xl print:shadow-none"
        style={{ width: "210mm", height: "297mm", padding: "22mm 20mm" }}>
        <p className="text-accent font-semibold uppercase tracking-[0.18em]" style={{ fontSize: "13pt" }}>{b.masjidName}</p>
        <div className="arch-rule w-40 my-6" />
        <h1 className="font-serif font-semibold leading-[1.05] text-foreground" style={{ fontSize: "40pt" }}>{POSTER.headline}</h1>
        <div className="mt-12 rounded-2xl border-2 border-accent/50 bg-white p-6">
          <QRCodeSVG value={needsListUrl(b.shortCode)} size={300} level="M" fgColor="#17302f" />
        </div>
        <p className="mt-8 font-serif text-[22pt] font-semibold text-foreground max-w-[160mm] leading-tight">{POSTER.line(b.masjidName)}</p>
        <div className="mt-auto">
          <div className="arch-rule w-40 mx-auto mb-4" />
          <p className="text-[11pt] text-muted-foreground">{POSTER.small}</p>
          <p className="text-[10pt] text-muted-foreground mt-1 font-mono">{needsListUrl(b.shortCode).replace(/^https?:\/\//, "")}</p>
        </div>
      </article>
    </div>
  );
}

/** /n/:code — phone-friendly list of current needs (poster QR target). */
export function NeedsList() {
  const { code, board } = useBoardByCode();
  const id = board.data?.id ?? "";
  const screen = useGetBoardScreen(id, { query: { enabled: !!id, queryKey: getGetBoardScreenQueryKey(id), retry: 1 } });
  if (board.isLoading || (id && screen.isLoading)) return <p className="p-8 text-muted-foreground">{TV.loading}</p>;
  if (!board.data) return <p className="p-8">No masjid with the code {code.toUpperCase()}.</p>;
  const d = screen.data;
  return (
    <div className="min-h-[100dvh] w-full">
      <div className="mx-auto max-w-xl px-5 py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{board.data.masjidName} · {TV.subHeader}</p>
        <h1 className="font-serif text-4xl font-semibold leading-tight mt-2">{TV.header}</h1>
        <div className="arch-rule my-6" />
        {!d || d.needs.length === 0 ? (
          <p className="text-muted-foreground">{EMPTY_STATE.large} {EMPTY_STATE.small}</p>
        ) : (
          <ul className="space-y-4">
            {d.needs.map((n) => (
              <li key={n.id} data-testid={`card-need-${n.id}`}>
                <a href={scanUrl(id, n.id)} className="block rounded-xl border border-card-border bg-card p-5 active:bg-secondary">
                  {n.urgent && <span className="mb-2 inline-block rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">Urgent</span>}
                  <p className="text-lg leading-snug text-foreground">{n.sentence}</p>
                  <div className="mt-3 h-1.5 rounded-full bg-secondary overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${Math.min(100, n.percentFunded)}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between text-sm text-muted-foreground">
                    <span>{money(remaining(n.goal, n.raised), n.currency)} to go of {moneyWithCode(n.goal, n.currency)}</span>
                    <span className="font-semibold text-primary">Give →</span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-8 text-center text-xs text-muted-foreground">{TV.footerRight} · {shortTvLink(board.data.shortCode).replace(/\/m\/.*/, "")}</p>
      </div>
    </div>
  );
}
