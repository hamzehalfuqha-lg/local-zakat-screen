import { useEffect, useState } from "react";
import type { ScreenFilters } from "@workspace/api-client-react";
import { BROAD_FILTERS } from "@workspace/content";

/**
 * Pilot campaign filters. Kept on this device (localStorage). If this device
 * saved the screen, the settings page also pushes them to the saved screen.
 */
export const FILTERS_KEY = "v2-screen-filters";
export const SAVED_KEY = "v2-saved-screen";

export type View = ScreenFilters["mode"];

export function readFilters(): ScreenFilters {
  try {
    return { ...BROAD_FILTERS, ...JSON.parse(localStorage.getItem(FILTERS_KEY) || "{}") };
  } catch {
    return { ...BROAD_FILTERS };
  }
}

export function writeFilters(f: ScreenFilters) {
  try { localStorage.setItem(FILTERS_KEY, JSON.stringify(f)); } catch { /* ignore */ }
}

/** Filters, kept in sync when another tab or a preview frame changes them. */
export function useFilters(): [ScreenFilters, (f: ScreenFilters) => void] {
  const [f, setF] = useState<ScreenFilters>(() => readFilters());
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === FILTERS_KEY) setF(readFilters()); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  return [f, (next) => { setF(next); writeFilters(next); }];
}

/** `?view=broad|curated` overrides the saved choice (used by the side-by-side previews). */
export function viewOverride(): View | null {
  const v = new URLSearchParams(window.location.search).get("view");
  return v === "broad" || v === "curated" ? v : null;
}

export const isEmbed = () => new URLSearchParams(window.location.search).get("embed") === "1";

export interface SavedOnDevice { code: string; adminToken: string; placeName: string }
export function readSavedOnDevice(): SavedOnDevice | null {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "null"); } catch { return null; }
}
export function writeSavedOnDevice(s: SavedOnDevice) {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export type Exclusion = "hidden" | "not-checked" | "account" | null;
/** Why a campaign would be left out of "Your selection" (first reason wins). */
export function exclusionReason(id: string, accountId: string, f: ScreenFilters): Exclusion {
  if (f.hidden.includes(id)) return "hidden";
  if (f.onlyVenueVerified && !f.venueVerified.includes(id)) return "not-checked";
  if (f.onlyAccounts && !f.accountIds.some((a) => a.trim().toUpperCase() === accountId.toUpperCase())) return "account";
  return null;
}
