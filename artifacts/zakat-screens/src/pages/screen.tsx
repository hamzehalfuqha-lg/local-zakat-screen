import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "wouter";
import { QRCodeSVG } from "qrcode.react";
import { useGetBoardScreen, getGetBoardScreenQueryKey, type Need, type ScreenData } from "@workspace/api-client-react";
import { scanUrl, km, money, moneyWithCode, remaining } from "@/lib/format";

const FOOTER = "Verified zakat-eligible needs on LaunchGood";

function Header({ masjidName, radiusKm }: { masjidName: string; radiusKm?: number }) {
  return (
    <div className="flex justify-between items-baseline mb-[2vh]">
      <p data-testid="text-screen-header" className="font-serif font-semibold text-foreground truncate" style={{ fontSize: "3vh", lineHeight: 1.1 }}>
        Zakat needs near {masjidName}
      </p>
      {radiusKm != null && (
        <p data-testid="text-radius" className="uppercase font-semibold text-muted-foreground shrink-0 ml-[2vw]" style={{ fontSize: "1.6vh", letterSpacing: "0.14em" }}>
          Within {radiusKm} km
        </p>
      )}
    </div>
  );
}

function Shell({ children, footerLeft, header }: { children: ReactNode; footerLeft?: string; header?: ReactNode }) {
  return (
    <div className="screen-root flex flex-col" style={{ padding: "3.2vh 3.2vw 2.4vh" }}>
      {header}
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

const REFERRAL_URL = "https://zakat.com";

function Referral({ masjidName }: { masjidName: string }) {
  return (
    <Shell header={<Header masjidName={masjidName} />} footerLeft={masjidName}>
      <div data-testid="panel-referral" className="h-full flex items-center justify-center gap-[6vw] fade-in">
        <div className="max-w-[48vw]">
          <div className="arch-rule w-[14vw] mb-[4vh]" />
          <h1 className="font-serif font-semibold text-foreground" style={{ fontSize: "7vh", lineHeight: 1.08 }}>Know a neighbour in need?</h1>
          <p className="text-muted-foreground mt-[3vh]" style={{ fontSize: "3.4vh" }}>
            Refer them at <strong className="text-primary">zakat.com</strong>
          </p>
        </div>
        <Qr url={REFERRAL_URL} sizeVh={40} label="Scan to refer" />
      </div>
    </Shell>
  );
}

function Progress({ need, size }: { need: Need; size: number }) {
  const pct = Math.max(0, Math.min(100, need.percentFunded));
  return (
    <div>
      <p data-testid={`text-to-go-${need.id}`} className="font-serif font-semibold text-foreground" style={{ fontSize: `${size * 2}vh`, lineHeight: 1 }}>
        {money(remaining(need.goal, need.raised), need.currency)} <span className="text-primary">to go</span>
      </p>
      <div className="w-full rounded-full bg-muted overflow-hidden mt-[1.2vh]" style={{ height: `${size * 0.45}vh` }}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between items-baseline mt-[1vh]" style={{ fontSize: `${size}vh` }}>
        <span data-testid={`text-progress-${need.id}`} className="text-muted-foreground">of {moneyWithCode(need.goal, need.currency)}</span>
        <span className="text-accent font-semibold">{Math.round(need.percentFunded)}%</span>
      </div>
    </div>
  );
}

function Qr({ url, sizeVh, label = "Scan to give" }: { url: string; sizeVh: number; label?: string }) {
  return (
    <div className="flex flex-col items-center shrink-0">
      <div style={{ background: "#ffffff", width: `${sizeVh}vh`, height: `${sizeVh}vh`, borderRadius: "0.8vh" }} className="shadow-sm">
        <QRCodeSVG value={url} marginSize={2} level="M" bgColor="#ffffff" fgColor="#0b1a1c" style={{ width: "100%", height: "100%" }} />
      </div>
      <span className="mt-[1vh] font-semibold uppercase text-primary" style={{ fontSize: `${Math.max(1.5, sizeVh * 0.07)}vh`, letterSpacing: "0.16em" }}>{label}</span>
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
    <p className="uppercase font-semibold text-accent flex min-w-0 whitespace-nowrap" style={{ fontSize: `${size}vh`, letterSpacing: "0.14em" }}>
      <span className="truncate">{need.neighbourhood}</span>
      <span className="shrink-0">&nbsp;· {km(need.distanceKm)}</span>
    </p>
  );
}

function SingleLayout({ data }: { data: ScreenData }) {
  const idx = useRotation(data.needs.length, 12000);
  const need = data.needs[idx];
  return (
    <Shell footerLeft={data.board.masjidName} header={<Header masjidName={data.board.masjidName} radiusKm={data.radiusKm} />}>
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
        <Qr url={scanUrl(data.board.id, need.id)} sizeVh={54} />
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
    <Shell footerLeft={pages.length > 1 ? `Page ${p + 1} of ${pages.length}` : undefined} header={<Header masjidName={data.board.masjidName} />}>
      <div className="h-full grid gap-[2vw]" style={{ gridTemplateColumns: "1fr 24vw" }}>
        <div key={p} className="grid grid-cols-2 grid-rows-2 gap-[1.6vw] min-h-0 fade-in">
          {page.map((need) => (
            <div key={need.id} data-testid={`card-need-${need.id}`} className="rounded-[1.2vh] border border-card-border bg-card flex gap-[1.4vw] min-h-0 overflow-hidden" style={{ padding: "2.4vh 1.4vw" }}>
              <div className="flex-1 min-w-0 flex flex-col">
                <Place need={need} size={1.6} />
                <h2 className="font-serif font-semibold text-foreground mt-[1.2vh] line-clamp-3" style={{ fontSize: "3.3vh", lineHeight: 1.1 }}>{need.title}</h2>
                <div className="mt-auto"><Progress need={need} size={1.8} /></div>
              </div>
              <Qr url={scanUrl(data.board.id, need.id)} sizeVh={20} />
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
    query: {
      enabled: !!boardId,
      queryKey: getGetBoardScreenQueryKey(boardId),
      retry: 1,
      // Re-fetch every 10 minutes (server says how often); keep showing the last good data if a refresh fails.
      refetchInterval: (q) => (q.state.data?.refreshSeconds ?? 600) * 1000,
      refetchIntervalInBackground: true,
    },
  });

  if (isLoading) return <Calm title="Preparing the noticeboard" sub="Gathering verified needs nearby" />;
  if (error || !data) {
    if (error?.status === 404) return <Calm title="This screen could not be found" sub="Please create a new screen link from the setup page." />;
    return <Calm title="The noticeboard is resting" sub="We could not load needs right now." />;
  }
  if (data.needs.length === 0) return <Referral masjidName={data.board.masjidName} />;
  return data.board.layout === "single" ? <SingleLayout data={data} /> : <BoardLayoutView data={data} />;
}
