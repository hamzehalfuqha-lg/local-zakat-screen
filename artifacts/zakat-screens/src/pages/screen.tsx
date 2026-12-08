import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "wouter";
import { QRCodeSVG } from "qrcode.react";
import { useGetBoardScreen, getGetBoardScreenQueryKey, type Need, type ScreenData } from "@workspace/api-client-react";
import { km, money, moneyWithCode } from "@/lib/format";

const FOOTER = "Verified zakat-eligible needs on LaunchGood";

function Shell({ children, footerLeft }: { children: ReactNode; footerLeft?: string }) {
  return (
    <div className="screen-root flex flex-col" style={{ padding: "3.2vh 3.2vw 2.4vh" }}>
      <div className="flex-1 min-h-0">{children}</div>
      <div className="arch-rule mt-[2vh]" />
      <div className="flex justify-between items-center pt-[1.4vh] text-muted-foreground" style={{ fontSize: "1.5vh", letterSpacing: "0.14em" }}>
        <span className="uppercase font-semibold">{footerLeft ?? ""}</span>
        <span data-testid="text-footer" className="uppercase font-semibold">{FOOTER}</span>
      </div>
    </div>
  );
}

function Calm({ title, sub }: { title: string; sub?: string }) {
  return (
    <Shell>
      <div className="h-full flex flex-col items-center justify-center text-center fade-in">
        <div className="arch-rule w-[18vw] mb-[4vh]" />
        <h1 className="font-serif font-semibold text-foreground" style={{ fontSize: "6vh", lineHeight: 1.1 }}>{title}</h1>
        {sub && <p className="text-muted-foreground mt-[2vh]" style={{ fontSize: "2.4vh" }}>{sub}</p>}
        <div className="arch-rule w-[18vw] mt-[4vh]" />
      </div>
    </Shell>
  );
}

function Progress({ need, size }: { need: Need; size: number }) {
  const pct = Math.max(0, Math.min(100, need.percentFunded));
  return (
    <div>
      <div className="w-full rounded-full bg-muted overflow-hidden" style={{ height: `${size * 0.45}vh` }}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between items-baseline mt-[1vh]" style={{ fontSize: `${size}vh` }}>
        <span data-testid={`text-progress-${need.id}`}>
          <strong className="font-semibold text-foreground">{money(need.raised, need.currency)}</strong>
          <span className="text-muted-foreground"> of {moneyWithCode(need.goal, need.currency)}</span>
        </span>
        <span className="text-accent font-semibold">{Math.round(need.percentFunded)}%</span>
      </div>
    </div>
  );
}

function Qr({ url, sizeVh }: { url: string; sizeVh: number }) {
  return (
    <div className="flex flex-col items-center shrink-0">
      <div style={{ background: "#ffffff", width: `${sizeVh}vh`, height: `${sizeVh}vh`, borderRadius: "0.8vh" }} className="shadow-sm">
        <QRCodeSVG value={url} marginSize={2} level="M" bgColor="#ffffff" fgColor="#0b1a1c" style={{ width: "100%", height: "100%" }} />
      </div>
      <span className="mt-[1vh] font-semibold uppercase text-primary" style={{ fontSize: `${Math.max(1.5, sizeVh * 0.07)}vh`, letterSpacing: "0.16em" }}>Scan to give</span>
    </div>
  );
}

function useRotation(count: number, ms: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (count <= 1) return;
    const t = setInterval(() => setI((x) => (x + 1) % count), ms);
    return () => clearInterval(t);
  }, [count, ms]);
  return count ? i % count : 0;
}

function Place({ need, size }: { need: Need; size: number }) {
  return (
    <p className="uppercase font-semibold text-accent" style={{ fontSize: `${size}vh`, letterSpacing: "0.14em" }}>
      {need.neighbourhood} · {km(need.distanceKm)}
    </p>
  );
}

function SingleLayout({ data }: { data: ScreenData }) {
  const idx = useRotation(data.needs.length, 12000);
  const need = data.needs[idx];
  return (
    <Shell footerLeft={data.board.masjidName}>
      <div key={need.id} className="h-full flex items-center gap-[5vw] fade-in">
        <div className="flex-1 min-w-0">
          <Place need={need} size={2.4} />
          <h1 data-testid="text-need-title" className="font-serif font-semibold text-foreground mt-[2.5vh]" style={{ fontSize: "7.4vh", lineHeight: 1.05 }}>{need.title}</h1>
          <div className="mt-[6vh] max-w-[46vw]"><Progress need={need} size={2.8} /></div>
          {data.needs.length > 1 && (
            <div className="flex gap-[0.6vw] mt-[5vh]">
              {data.needs.map((n, i) => (
                <span key={n.id} className={`rounded-full ${i === idx ? "bg-primary" : "bg-muted"}`} style={{ width: "1vh", height: "1vh" }} />
              ))}
            </div>
          )}
        </div>
        <Qr url={need.url} sizeVh={54} />
      </div>
    </Shell>
  );
}

function BoardLayoutView({ data }: { data: ScreenData }) {
  const pages: Need[][] = [];
  for (let i = 0; i < data.needs.length; i += 4) pages.push(data.needs.slice(i, i + 4));
  const p = useRotation(pages.length, 20000);
  const page = pages[p] ?? [];
  const t = data.totals;
  return (
    <Shell footerLeft={pages.length > 1 ? `Page ${p + 1} of ${pages.length}` : undefined}>
      <div className="h-full grid gap-[2vw]" style={{ gridTemplateColumns: "1fr 24vw" }}>
        <div key={p} className="grid grid-cols-2 grid-rows-2 gap-[1.6vw] min-h-0 fade-in">
          {page.map((need) => (
            <div key={need.id} data-testid={`card-need-${need.id}`} className="rounded-[1.2vh] border border-card-border bg-card flex gap-[1.4vw] min-h-0 overflow-hidden" style={{ padding: "2.4vh 1.4vw" }}>
              <div className="flex-1 min-w-0 flex flex-col">
                <Place need={need} size={1.6} />
                <h2 className="font-serif font-semibold text-foreground mt-[1.2vh] line-clamp-3" style={{ fontSize: "3.3vh", lineHeight: 1.1 }}>{need.title}</h2>
                <div className="mt-auto"><Progress need={need} size={1.8} /></div>
              </div>
              <Qr url={need.url} sizeVh={20} />
            </div>
          ))}
        </div>
        <aside className="rounded-[1.2vh] bg-primary text-primary-foreground flex flex-col min-h-0 overflow-hidden" style={{ padding: "3.4vh 1.8vw" }}>
          <p className="uppercase font-semibold opacity-70" style={{ fontSize: "1.4vh", letterSpacing: "0.18em" }}>Zakat noticeboard</p>
          <h1 data-testid="text-masjid-name" className="font-serif font-semibold mt-[1vh]" style={{ fontSize: "4.4vh", lineHeight: 1.05 }}>{data.board.masjidName}</h1>
          <div className="h-px bg-primary-foreground/20 my-[3vh]" />
          <p data-testid="text-totals-raised" className="font-serif font-semibold" style={{ fontSize: "4.6vh", lineHeight: 1 }}>{moneyWithCode(t.raised, t.currency)}</p>
          <p className="opacity-75 mt-[0.8vh]" style={{ fontSize: "1.9vh" }}>raised locally of {moneyWithCode(t.goal, t.currency)}</p>
          <div className="flex gap-[2vw] mt-[2.4vh]" style={{ fontSize: "1.9vh" }}>
            <div><div className="font-serif font-semibold" style={{ fontSize: "3.6vh" }}>{t.needCount}</div><div className="opacity-75">open needs</div></div>
            <div><div className="font-serif font-semibold" style={{ fontSize: "3.6vh" }}>{t.metCount}</div><div className="opacity-75">met</div></div>
            <div><div className="font-serif font-semibold" style={{ fontSize: "3.6vh" }}>{data.radiusKm}</div><div className="opacity-75">km radius</div></div>
          </div>
          <div className="h-px bg-primary-foreground/20 my-[3vh]" />
          <p className="uppercase font-semibold opacity-70" style={{ fontSize: "1.4vh", letterSpacing: "0.18em" }}>Recently met</p>
          <ul className="mt-[1.4vh] space-y-[1.6vh] min-h-0 overflow-hidden">
            {data.recentlyMet.length === 0 && <li className="opacity-60" style={{ fontSize: "1.8vh" }}>None yet nearby.</li>}
            {data.recentlyMet.slice(0, 5).map((n) => (
              <li key={n.id} data-testid={`row-met-${n.id}`}>
                <div className="font-serif line-clamp-2" style={{ fontSize: "2.2vh", lineHeight: 1.15 }}>{n.title}</div>
                <div className="opacity-65" style={{ fontSize: "1.5vh" }}>{n.neighbourhood}</div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </Shell>
  );
}

export default function Screen() {
  const { boardId = "" } = useParams<{ boardId: string }>();
  const { data, isLoading, error } = useGetBoardScreen(boardId, {
    query: { enabled: !!boardId, queryKey: getGetBoardScreenQueryKey(boardId), retry: 1 },
  });

  if (isLoading) return <Calm title="Preparing the noticeboard" sub="Gathering verified needs nearby" />;
  if (error || !data) {
    if (error?.status === 404) return <Calm title="This screen could not be found" sub="Please create a new screen link from the setup page." />;
    return <Calm title="The noticeboard is resting" sub="We could not load needs right now." />;
  }
  if (data.needs.length === 0) return <Calm title={`No verified needs within ${data.radiusKm} km right now`} sub={data.board.masjidName} />;
  return data.board.layout === "single" ? <SingleLayout data={data} /> : <BoardLayoutView data={data} />;
}
