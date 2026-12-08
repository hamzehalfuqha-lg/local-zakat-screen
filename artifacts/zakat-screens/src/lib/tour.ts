import { useEffect, useState } from "react";
import { useGetBoardScreen, getGetBoardScreenQueryKey } from "@workspace/api-client-react";
import { DEMO_TOUR } from "@workspace/content";

/** The demo tour is "on" for this browser tab once a reviewer starts it from /demo. */
const ON_KEY = "stc-tour";
const STEP_KEY = "stc-tour-step";
const EVENT = "stc-tour-change";

export function tourOn(): boolean {
  try { return sessionStorage.getItem(ON_KEY) === "1"; } catch { return false; }
}
export function lastStep(): number {
  try { return Number(sessionStorage.getItem(STEP_KEY) ?? 0) || 0; } catch { return 0; }
}
export function setTour(on: boolean, step = 0) {
  try {
    if (on) { sessionStorage.setItem(ON_KEY, "1"); sessionStorage.setItem(STEP_KEY, String(step)); }
    else { sessionStorage.removeItem(ON_KEY); sessionStorage.removeItem(STEP_KEY); }
  } catch { /* private mode: the bar just won't persist */ }
  window.dispatchEvent(new Event(EVENT));
}

export function useTourOn(): boolean {
  const [on, setOn] = useState(tourOn);
  useEffect(() => {
    const f = () => setOn(tourOn());
    window.addEventListener(EVENT, f);
    return () => window.removeEventListener(EVENT, f);
  }, []);
  return on;
}

/** Step paths with {board}, {code} and {need} filled in from the demo masjid's live screen. */
export function useTourPaths(enabled: boolean): string[] | null {
  const id = DEMO_TOUR.boardId;
  const { data } = useGetBoardScreen(id, { query: { enabled, queryKey: getGetBoardScreenQueryKey(id), staleTime: 5 * 60_000 } });
  if (!data) return null;
  const need = data.needs[0]?.id ?? data.recentlyMet[0]?.id ?? "";
  return DEMO_TOUR.steps.map((s) => s.path.replace("{board}", id).replace("{code}", data.board.shortCode).replace("{need}", need));
}
