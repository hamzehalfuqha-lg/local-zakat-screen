import { useCallback, useEffect, useState } from "react";
import { getGetLocalScreenQueryKey, useGetLocalScreen, type LocalScreen } from "@workspace/api-client-react";
import { V2 } from "@/content";
import { readSettings, writeSettings, type ScreenSettings } from "@/lib/fmt";
import { Celebration, Header, ScreenBody, SkeletonBody, useCelebration } from "@/components/screen-view";
import { GearButton, ScreenModeButton, ScreenShell } from "@/components/screen-shell";
import { SettingsDrawer } from "@/components/settings-drawer";
import { NearBox } from "@/components/near-box";

const BOARD_KEY = "v2-saved-board-id";

function LocationLine({ data, onChange }: { data: LocalScreen | undefined; onChange: () => void }) {
  if (!data) return <div className="h-5" />;
  const { source, label, query } = data.location;
  const text = data.notFound && query ? V2.notFound(query) : source !== "none" && label ? V2.showingNear(label) : V2.showingAll;
  return (
    <p data-testid="text-location" className="font-sans text-sm text-muted-foreground text-right">
      {text} · <button data-testid="button-change-location" onClick={onChange} className="font-semibold brand-text underline underline-offset-2">{V2.change}</button>
    </p>
  );
}

export default function Home() {
  const [settings, setSettings] = useState<ScreenSettings>(() => readSettings());
  const [drawer, setDrawer] = useState(false);
  const [boardId, setBoardId] = useState<string>(() => localStorage.getItem(BOARD_KEY) || "v2-local");

  const update = useCallback((s: ScreenSettings) => { setSettings(s); writeSettings(s); }, []);
  useEffect(() => { writeSettings(settings); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = { near: settings.near || undefined, radiusKm: settings.radiusKm, zakatOnly: settings.zakatOnly };
  const { data, isLoading, isError, refetch } = useGetLocalScreen(params, {
    query: {
      queryKey: getGetLocalScreenQueryKey(params),
      placeholderData: (prev) => prev,
      refetchInterval: (q) => (q.state.data?.refreshSeconds ?? 600) * 1000,
      refetchIntervalInBackground: true,
    },
  });
  const celebrating = useCelebration(data);
  const unknown = !!data && (data.location.source === "none" || data.notFound);
  const place = settings.placeName.trim() || data?.location.label || null;
  const focusNear = () => document.getElementById("near-input")?.focus();

  return (
    <ScreenShell brandColor={settings.brandColor} onGear={() => setDrawer(true)}>
      {({ screenMode, enter }) => (
        <>
          <Header
            place={place}
            right={!screenMode && (
              <div className="chrome flex flex-col items-end gap-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  <NearBox value={settings.near} onSubmit={(near) => update({ ...settings, near })} inputId="near-input" />
                  <ScreenModeButton onClick={enter} />
                  <GearButton onClick={() => setDrawer(true)} />
                </div>
                <LocationLine data={data} onChange={focusNear} />
              </div>
            )}
          />
          {unknown && !screenMode && (
            <div data-testid="panel-near-prompt" className="chrome rise mt-[2vh] rounded-[2vh] border border-dashed border-accent/60 bg-card/70 flex flex-wrap items-center justify-between gap-4 shrink-0" style={{ padding: "2vh 2vw" }}>
              <div>
                <p className="font-serif font-semibold text-foreground" style={{ fontSize: "3vh" }}>{V2.promptTitle}</p>
                <p className="text-muted-foreground font-sans text-sm mt-1">{V2.promptText}</p>
              </div>
              <NearBox big value={settings.near} onSubmit={(near) => update({ ...settings, near })} />
            </div>
          )}
          {isLoading && !data ? <SkeletonBody /> : isError && !data ? (
            <div data-testid="state-error" className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="arch-rule w-[18vw] mb-[3vh]" />
              <h2 className="font-serif font-semibold" style={{ fontSize: "5vh" }}>{V2.offline}</h2>
              <button data-testid="button-retry" onClick={() => refetch()} className="mt-[3vh] font-sans rounded-full brand-bg text-primary-foreground px-6 h-11 font-semibold">{V2.retry}</button>
            </div>
          ) : data ? (
            <ScreenBody data={data} layout={settings.layout} boardId={boardId} />
          ) : null}
          {celebrating && <Celebration need={celebrating} />}
          <SettingsDrawer open={drawer} settings={settings} onChange={update} onClose={() => setDrawer(false)}
            onSaved={(id) => { setBoardId(id); localStorage.setItem(BOARD_KEY, id); }} />
        </>
      )}
    </ScreenShell>
  );
}
