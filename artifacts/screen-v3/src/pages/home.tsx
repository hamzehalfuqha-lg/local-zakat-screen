import { useCallback, useEffect, useMemo, useState } from "react";
import { getGetLocalScreenQueryKey, useGetLocalScreen, type LocalScreen } from "@workspace/api-client-react";
import { V2 } from "@/content";
import { postalFromUrl, readSettings, writeSettings, type ScreenSettings } from "@/lib/fmt";
import { allZakat, Celebration, Header, ScreenBody, SkeletonBody, useCelebration } from "@/components/screen-view";
import { GearButton, ScreenModeButton, ScreenShell } from "@/components/screen-shell";
import { SettingsDrawer } from "@/components/settings-drawer";
import { NearBox } from "@/components/near-box";
import { MasjidPicker } from "@/components/masjid-picker";
import { applyScreenFilters } from "@workspace/content";
import { isEmbed, useFilters, viewOverride, writeSavedOnDevice } from "@/lib/filters";

const BOARD_KEY = "v3-saved-board-id";

function LocationLine({ data, onChange }: { data: LocalScreen | undefined; onChange?: () => void }) {
  if (!data) return <div className="h-5" />;
  const { source, label, query } = data.location;
  const text = data.notFound && query ? V2.notFound(query) : source !== "none" && label ? V2.showingNear(label) : V2.showingAll;
  return (
    <p data-testid="text-location" className="font-sans text-sm text-muted-foreground text-right">
      {text}{onChange && <> · <button data-testid="button-change-location" onClick={onChange} className="font-semibold brand-text underline underline-offset-2">{V2.change}</button></>}
    </p>
  );
}

export default function Home() {
  const [settings, setSettings] = useState<ScreenSettings>(() => readSettings());
  const [drawer, setDrawer] = useState(false);
  const [boardId, setBoardId] = useState<string>(() => localStorage.getItem(BOARD_KEY) || "v2-local");

  const update = useCallback((s: ScreenSettings) => { setSettings(s); writeSettings(s); }, []);
  useEffect(() => { writeSettings(settings); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = { near: settings.near || undefined, radiusKm: settings.radiusKm, zakatOnly: settings.zakatOnly, place: settings.placeName.trim() || undefined, hostCampaign: settings.hostCampaign || undefined, site: settings.theme?.site || undefined };
  const { data, isLoading, isError, refetch } = useGetLocalScreen(params, {
    query: {
      queryKey: getGetLocalScreenQueryKey(params),
      placeholderData: (prev) => prev,
      refetchInterval: (q) => (q.state.data?.refreshSeconds ?? 600) * 1000,
      refetchIntervalInBackground: true,
    },
  });
  const [filters, setFilters] = useFilters();
  const [embed] = useState(isEmbed);
  const mode = viewOverride() ?? filters.mode;
  const shown = useMemo(() => (data ? { ...data, needs: applyScreenFilters(data.needs, { ...filters, mode }) } : undefined), [data, filters, mode]);
  const celebrating = useCelebration(shown);
  const unknown = !!data && (data.location.source === "none" || data.notFound);
  const place = settings.placeName.trim() || null;
  // One place to type the area: the big prompt when we don't know it yet, otherwise "Change" opens a small box.
  const [editingNear, setEditingNear] = useState(false);
  // ?postal= in the link fixes the area: no postcode box, no "Change" (settings drawer can still change it).
  const [fixedPostal] = useState(postalFromUrl);
  const submitNear = (near: string) => { update({ ...settings, near }); setEditingNear(false); };

  return (
    <ScreenShell brandColor={settings.brandColor} theme={settings.theme} onGear={() => setDrawer(true)}>
      {({ screenMode, enter }) => (
        <>
          <Header
            place={place}
            live={shown}
            logo={settings.logo}
            zakat={!!shown && allZakat(shown.needs)}
            right={!screenMode && !embed && (
              <div className="chrome flex flex-col items-end gap-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  {editingNear && !unknown && <NearBox value={settings.near} onSubmit={submitNear} inputId="near-input" autoFocus />}
                  <ScreenModeButton onClick={enter} />
                  <GearButton onClick={() => setDrawer(true)} />
                </div>
                {fixedPostal ? <LocationLine data={data} /> : !unknown && !editingNear && <LocationLine data={data} onChange={() => setEditingNear(true)} />}
              </div>
            )}
          />
          {unknown && !fixedPostal && !screenMode && !embed && (
            <div data-testid="panel-near-prompt" className="chrome rise mt-[2vh] rounded-[2vh] border border-dashed border-accent/60 bg-card/70 flex flex-wrap items-center justify-between gap-4 shrink-0" style={{ padding: "2vh 2vw" }}>
              <div>
                <p className="font-serif font-bold text-foreground" style={{ fontSize: "3vh" }}>{V2.promptTitle}</p>
                <p className="text-muted-foreground font-sans text-sm mt-1">{V2.promptText}</p>
              </div>
              <NearBox big value={settings.near} onSubmit={submitNear} />
            </div>
          )}
          {!screenMode && !embed && !place && settings.near && data?.location.source === "near" && !data.notFound && (
            <MasjidPicker key={settings.near} near={settings.near} onPick={(placeName) => update({ ...settings, placeName })} />
          )}
          {isLoading && !data ? <SkeletonBody /> : isError && !data ? (
            <div data-testid="state-error" className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="arch-rule w-[18vw] mb-[3vh]" />
              <h2 className="font-serif font-bold" style={{ fontSize: "5vh" }}>{V2.offline}</h2>
              <button data-testid="button-retry" onClick={() => refetch()} className="mt-[3vh] font-sans rounded-full brand-bg text-primary-foreground px-6 h-11 font-semibold">{V2.retry}</button>
            </div>
          ) : shown ? (
            <ScreenBody data={shown} layout={settings.layout} boardId={boardId} place={place} />
          ) : null}
          {celebrating && <Celebration need={celebrating} />}
          {!embed && (
            <SettingsDrawer open={drawer} settings={settings} onChange={update} onClose={() => setDrawer(false)}
              filters={filters} onFilters={setFilters} found={data?.needs ?? []} host={data?.hostCampaign ?? null} hostChoiceError={data?.hostChoiceError ?? null}
              onSaved={(r) => {
                setBoardId(r.screen.id);
                localStorage.setItem(BOARD_KEY, r.screen.id);
                writeSavedOnDevice({ code: r.screen.shortCode, adminToken: r.adminToken, placeName: r.screen.placeName });
              }} />
          )}
        </>
      )}
    </ScreenShell>
  );
}
