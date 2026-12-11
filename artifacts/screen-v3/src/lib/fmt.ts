import type { LocalNeed } from "@workspace/api-client-react";
import { V2 } from "@/content";

const DOLLAR = new Set(["USD", "CAD", "AUD", "NZD"]);
export function money(n: number, currency: string): string {
  const v = Math.max(0, Math.round(n)).toLocaleString("en-US");
  return DOLLAR.has(currency.toUpperCase()) ? `$${v}` : `${v} ${currency.toUpperCase()}`;
}
export const toGo = (n: LocalNeed) => money(n.goal - n.raised, n.currency);

export function urgentLabel(neededBy: string | null): string {
  if (!neededBy) return V2.urgent(null);
  const [y, m, d] = neededBy.split("-").map(Number);
  const due = new Date(y!, m! - 1, d!);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (days <= 0) return V2.urgentToday;
  if (days === 1) return V2.urgent("tomorrow");
  if (days < 7) return V2.urgent(due.toLocaleDateString("en-US", { weekday: "long" }));
  return V2.urgent(due.toLocaleDateString("en-US", { month: "long", day: "numeric" }));
}

export const almostThere = (n: LocalNeed) => !n.urgent && n.percentFunded >= 80 && n.percentFunded < 100;

/**
 * QR target: the campaign page on LaunchGood itself (no stop on our server), with UTM tags so LaunchGood
 * can see which screen sent the donor. Scans are therefore not counted on our dashboards.
 */
export function scanUrl(boardId: string, campaignUrl: string, kind = "qr"): string {
  try {
    const u = new URL(campaignUrl);
    u.searchParams.set("utm_source", "masjid_screen");
    u.searchParams.set("utm_medium", kind);
    u.searchParams.set("utm_campaign", boardId);
    return u.toString();
  } catch {
    return campaignUrl;
  }
}

export function initials(name: string): string {
  const words = name.split(/\s+/);
  if (/^[A-Z]{2,5}$/.test(words[0]!)) return words[0]!.slice(0, 3);
  return words.filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("") || name[0]!.toUpperCase();
}

export type Layout = "board" | "single" | "vertical" | "horizontal";
export const LAYOUTS: Layout[] = ["board", "single", "vertical", "horizontal"];
export interface ScreenSettings {
  placeName: string;
  near: string;
  radiusKm: number;
  layout: Layout;
  brandColor: string | null;
  /** Venue logo (small data URL), shown in the header. Kept in this browser; saved screens store it on the server. */
  logo: string | null;
  /** Sandbox: colours read from the venue's website (see VenueTheme). */
  theme: VenueTheme | null;
  zakatOnly: boolean;
  /** The venue's own LaunchGood campaign: null = find it from the place name, "none" = hide, else its link/ID. */
  hostCampaign: string | null;
}
/**
 * Venue colours from its website. Used selectively: a thin top strip, the side panel's top box and
 * the live dot. Donation actions ("Scan to give", progress bars, QR codes) stay LaunchGood green.
 */
export interface VenueTheme { site: string; name: string | null; primary: string; accent: string | null; soft: string | null }
export const DEFAULTS: ScreenSettings = { placeName: "", near: "", radiusKm: 15, layout: "horizontal", brandColor: null, logo: null, theme: null, zakatOnly: true, hostCampaign: null };
/** Bumped when a default changes: older stored settings drop the layout so they get the new default. */
const SETTINGS_VERSION = 2;
const LS = "v3-screen-settings";

/** URL parameters that fix the screen's postal code (e.g. ?postal=M5V 2T6). The postcode box is then hidden. */
const POSTAL_KEYS = ["postal", "postcode", "zip"];
const postalParam = (p: URLSearchParams) => POSTAL_KEYS.find((k) => p.get(k)?.trim());

/** True when the link fixes the postal code, so the screen hides its postcode box. */
export const postalFromUrl = () => !!postalParam(new URLSearchParams(window.location.search));

/** URL wins over localStorage, localStorage over defaults. */
export function readSettings(): ScreenSettings {
  let s: ScreenSettings = { ...DEFAULTS };
  try {
    const stored = JSON.parse(localStorage.getItem(LS) || "{}") as Partial<ScreenSettings> & { v?: number };
    if ((stored.v ?? 1) < SETTINGS_VERSION) delete stored.layout; // default is now "Scroll sideways"
    delete stored.v;
    s = { ...s, ...stored };
  } catch { /* ignore */ }
  const p = new URLSearchParams(window.location.search);
  if (p.has("near")) s.near = p.get("near") || "";
  const pk = postalParam(p);
  if (pk) s.near = p.get(pk)!.trim();
  if (p.has("place")) s.placeName = p.get("place") || "";
  if (p.get("radius")) s.radiusKm = Math.min(100, Math.max(1, Number(p.get("radius")) || s.radiusKm));
  const l = p.get("layout");
  if (LAYOUTS.includes(l as Layout)) s.layout = l as Layout;
  const c = p.get("color");
  if (c && /^[0-9a-fA-F]{6}$/.test(c)) s.brandColor = `#${c}`;
  if (p.get("all") === "1") s.zakatOnly = false;
  return s;
}

export function writeSettings(s: ScreenSettings) {
  try { localStorage.setItem(LS, JSON.stringify({ ...s, v: SETTINGS_VERSION })); } catch { /* ignore */ }
  const p = new URLSearchParams(window.location.search);
  const set = (k: string, v: string | null) => (v ? p.set(k, v) : p.delete(k));
  const pk = postalParam(p);
  if (pk) set(pk, s.near.trim() || null); // keep the fixed postal code under the name the link used
  else set("near", s.near.trim() || null);
  set("place", s.placeName.trim() || null);
  set("radius", s.radiusKm !== DEFAULTS.radiusKm ? String(s.radiusKm) : null);
  set("layout", s.layout !== DEFAULTS.layout ? s.layout : null);
  set("color", s.brandColor ? s.brandColor.slice(1) : null);
  set("all", s.zakatOnly ? null : "1");
  const q = p.toString();
  window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : ""));
}
