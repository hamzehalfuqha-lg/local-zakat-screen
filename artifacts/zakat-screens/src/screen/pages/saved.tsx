import { useEffect } from "react";
import { useParams } from "wouter";
import { getGetSavedScreenQueryKey, sendHeartbeat, useGetSavedScreen } from "@workspace/api-client-react";
import { V2 } from "@/screen/content";
import { allZakat, Celebration, Header, ScreenBody, SkeletonBody, useCelebration } from "@/screen/components/screen-view";
import { ScreenModeButton, ScreenShell } from "@/screen/components/screen-shell";
import { LAYOUTS, type Layout } from "@/screen/lib/fmt";

export default function SavedScreenPage() {
  const { code = "" } = useParams<{ code: string }>();
  const { data, isLoading, isError, refetch } = useGetSavedScreen(code, {
    query: {
      enabled: !!code,
      queryKey: getGetSavedScreenQueryKey(code),
      retry: 1,
      refetchInterval: (q) => (q.state.data?.data.refreshSeconds ?? 600) * 1000,
      refetchIntervalInBackground: true,
    },
  });
  const celebrating = useCelebration(data?.data);
  const s = data?.screen;
  const boardId = s?.id ?? "";
  // Tells the venue's dashboard the TV is on: once on open, then every 5 minutes.
  useEffect(() => {
    if (!boardId) return;
    const beat = () => { sendHeartbeat(boardId).catch(() => { /* offline: the dashboard will show it */ }); };
    beat();
    const t = setInterval(beat, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [boardId]);
  const layoutParam = new URLSearchParams(window.location.search).get("layout");
  const layout = LAYOUTS.includes(layoutParam as Layout) ? (layoutParam as Layout) : data?.screen.layout ?? "board";
  return (
    <ScreenShell brandColor={s?.brandColor ?? null}>
      {({ screenMode, enter }) => (
        <>
          <Header zakat={!!data && allZakat(data.data.needs)} place={s?.placeName || null} live={data?.data} logo={s?.logo ?? null} right={!screenMode && data && <div className="chrome"><ScreenModeButton onClick={enter} /></div>} />
          {isLoading ? <SkeletonBody /> : isError || !data ? (
            <div data-testid="state-error" className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="arch-rule w-[18vw] mb-[3vh]" />
              <h2 className="font-serif font-bold" style={{ fontSize: "5vh" }}>No screen with code {code.toUpperCase()}</h2>
              <p className="text-muted-foreground mt-[1.4vh]" style={{ fontSize: "2.6vh" }}>Check the link, or open the main screen.</p>
              <div className="flex gap-3 mt-[3vh] font-sans">
                <button data-testid="button-retry" onClick={() => refetch()} className="rounded-full brand-bg text-primary-foreground px-6 h-11 font-semibold">{V2.retry}</button>
                <a data-testid="link-home" href={import.meta.env.BASE_URL} className="rounded-full border border-card-border bg-card px-6 h-11 inline-flex items-center font-semibold">Open main screen</a>
              </div>
            </div>
          ) : (
            <ScreenBody data={data.data} layout={layout} boardId={data.screen.id} place={s?.placeName || null} />
          )}
          {celebrating && <Celebration need={celebrating} />}
        </>
      )}
    </ScreenShell>
  );
}
