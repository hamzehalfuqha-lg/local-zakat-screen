import { haversineKm } from "./areas";
import type { LgCampaign } from "./campaigns/launchgood";

/**
 * Pure matching rules for the venue's own LaunchGood campaign (no network, no database), so they can be tested.
 *
 * Ownership limitation: the LaunchGood API gives only the creator's display name (`creatorName`, e.g. "MCWS").
 * There is no creator/account ID and `organization` is always null, so "belongs to this masjid" means "the
 * LaunchGood account that started it is named like this masjid" (full name, acronym or website name). Campaign
 * titles are never used to accept a pasted link.
 */

export interface HostCampaign {
  id: string;
  title: string;
  raised: number;
  goal: number;
  currency: string;
  percentFunded: number;
  donorCount: number;
  zakatVerified: boolean;
  /** True when the venue pasted its link; false when found automatically. */
  chosen: boolean;
  /** LaunchGood account that started it. */
  creator: string | null;
  /** Campaign page on LaunchGood. */
  url: string;
}

export interface Venue {
  point: { lat: number; lng: number } | null;
  place: string | null;
  site?: string | null;
  /** Screen area label, e.g. "Canton Township". */
  areaLabel?: string | null;
}

export type ChoiceCheck =
  | { ok: true; campaign: LgCampaign }
  | { ok: false; reason: "not_link" | "not_live" | "no_place" | "not_owner" | "not_local"; message: string };

export const NEAR_KM = 15;
const FILLER = new Set(["of", "the", "and", "for", "in", "at", "inc"]);
const GENERIC = new Set([
  ...FILLER, "masjid", "masjed", "mosque", "islamic", "center", "centre", "society", "association", "community",
  "muslim", "muslims", "foundation", "institute", "organization", "organisation", "jamia", "jame", "jami", "al", "el",
  "an", "ar", "as", "at", "ul", "musalla", "musallah", "school", "academy", "council", "inc",
]);

const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const hasWords = (hay: string, needle: string) => ` ${hay} `.includes(` ${needle} `);

/**
 * Ways the venue might be named on LaunchGood: full name, acronym, website name. `partial` keys may also
 * match inside a longer account name; a one-word place name (often a town, e.g. "Canton") must match exactly.
 */
export function venueKeys(place: string | null, site: string | null) {
  const keys = new Set<string>();
  const partial = new Set<string>();
  // Map listings often give two names in one: "MCWS (Muslim Community of Western Suburbs)", "… of America - MECCA".
  const parts = place ? place.split(/\s*[()\[\]]\s*|\s+[-–—|]\s+/).map((x) => x.trim()).filter(Boolean) : [];
  if (parts.length > 1) for (const part of parts) {
    const k = venueKeys(part, null);
    k.keys.forEach((x) => keys.add(x));
    k.partial.forEach((x) => partial.add(x));
  }
  const full = place ? norm(place) : "";
  const words = full.split(" ").filter((w) => w && !FILLER.has(w));
  if (full.length >= 3 && !GENERIC.has(full)) {
    keys.add(full);
    if (words.filter((w) => !GENERIC.has(w)).length >= 2 || (words.length >= 2 && full.length >= 8)) partial.add(full);
  }
  if (words.length >= 3) {
    const acr = words.map((w) => w[0]).join("");
    keys.add(acr);
    if (acr.length >= 4) partial.add(acr);
  }
  if (site) {
    try {
      const host = new URL(/^https?:/i.test(site) ? site : `https://${site}`).hostname.replace(/^www\./, "");
      const name = norm(host.split(".")[0] ?? "");
      if (name.length >= 3 && !GENERIC.has(name)) { keys.add(name); if (name.length >= 4) partial.add(name); }
    } catch { /* ignore */ }
  }
  return { keys: [...keys], partial: [...partial], full };
}

/** 2 = account name is the venue, 1 = account name contains a distinctive venue key, 0 = no. */
function creatorScore(c: LgCampaign, v: { keys: string[]; partial: string[] }): number {
  const creator = norm(c.creatorName ?? "");
  if (!creator) return 0;
  if (v.keys.some((k) => creator === k)) return 2;
  if (v.partial.some((k) => hasWords(creator, k))) return 1;
  return 0;
}

const kmFrom = (c: LgCampaign, p: { lat: number; lng: number }) =>
  c.latitude == null || c.longitude == null ? Infinity : haversineKm(p.lat, p.lng, c.latitude, c.longitude);

export function toHost(c: LgCampaign, chosen: boolean): HostCampaign {
  return {
    id: c.id,
    title: c.name.trim(),
    raised: c.raised.amountMinor / 100,
    goal: c.goal.amountMinor / 100,
    currency: c.goal.currency,
    percentFunded: Math.round(c.fundedPercentage ?? 0),
    donorCount: c.donationCount ?? 0,
    zakatVerified: c.zakatVerified === true,
    chosen,
    creator: c.creatorName?.trim() || null,
    url: c.url,
  };
}

/** Accepts a LaunchGood campaign link (or a bare campaign ID/slug, used by saved screens). */
export function parseCampaignRef(ref: string): string | null {
  const s = ref.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s) || /^(www\.)?launchgood\.com\//i.test(s)) {
    try {
      const u = new URL(/^https?:/i.test(s) ? s : `https://${s}`);
      if (!/(^|\.)launchgood\.com$/i.test(u.hostname)) return null;
      const parts = u.pathname.split("/").filter(Boolean);
      const at = parts.findIndex((p) => p === "campaign");
      if (at < 0) return null;
      const slug = parts[at + 1];
      return slug && /^[\w-]{1,120}$/.test(slug) ? slug : null;
    } catch {
      return null;
    }
  }
  return /^[\w-]{1,120}$/.test(s) ? s : null;
}

const findRef = (all: LgCampaign[], ref: string) =>
  all.find((x) => x.id === ref || x.slug === ref || x.slug === ref.replace(/-/g, "_"));

/**
 * Checks a pasted link before it is saved: a live LaunchGood campaign, started by an account named like
 * this venue, and local to this screen. Local = within 15 km, or its city is the screen's area, or the same
 * account has another live campaign within 15 km (LaunchGood sometimes stores only a state-wide point).
 */
export function checkHostChoice(all: LgCampaign[], ref: string, venue: Venue): ChoiceCheck {
  const id = parseCampaignRef(ref);
  if (!id) return { ok: false, reason: "not_link", message: "That isn't a LaunchGood campaign link." };
  const c = findRef(all, id);
  if (!c || c.status !== "active") return { ok: false, reason: "not_live", message: "That campaign isn't live on LaunchGood right now." };
  const vk = venueKeys(venue.place, venue.site ?? null);
  if (!vk.keys.length) return { ok: false, reason: "no_place", message: "Add your place name first, so we can check the campaign is yours." };
  if (!creatorScore(c, vk)) {
    const by = c.creatorName?.trim();
    return { ok: false, reason: "not_owner", message: `That campaign was started by ${by ? `“${by}”` : "another account"}, not by ${venue.place?.trim()}.` };
  }
  const p = venue.point;
  if (p) {
    const city = norm((c.location ?? "").split(",")[0] ?? "");
    const area = norm(venue.areaLabel ?? "");
    const local =
      kmFrom(c, p) <= NEAR_KM ||
      (city.length >= 3 && area.length >= 3 && (hasWords(area, city) || hasWords(city, area))) ||
      all.some((o) => o.id !== c.id && o.status === "active" && norm(o.creatorName ?? "") === norm(c.creatorName ?? "") && kmFrom(o, p) <= NEAR_KM);
    if (!local) return { ok: false, reason: "not_local", message: "That campaign is by an account with your name, but it isn't near this screen." };
  }
  return { ok: true, campaign: c };
}

/**
 * Automatic match (unchanged strict rules): within 15 km and the account name is the venue, or contains it,
 * or a masjid/community campaign whose title contains the venue's full name. Among several campaigns by the
 * same venue: best match, then nearest, then the one still raising money, then the newest. When the pick is
 * already fully funded, the same account's live campaign that is still raising wins (even if LaunchGood placed it far).
 */
export function autoHostCampaign(all: LgCampaign[], venue: Venue): LgCampaign | null {
  if (!venue.point) return null;
  const vk = venueKeys(venue.place, venue.site ?? null);
  const full = vk.full;
  if (!vk.keys.length) return null;
  const p = venue.point;
  const ranked: { c: LgCampaign; score: number; km: number }[] = [];
  for (const c of all) {
    if (c.status !== "active") continue;
    const km = kmFrom(c, p);
    if (km > NEAR_KM) continue;
    const cs = creatorScore(c, vk);
    const score = cs ? cs + 1 : (c.categories ?? []).includes("mosque-community") && full.length >= 6 && hasWords(norm(c.name), full) ? 1 : 0;
    if (score) ranked.push({ c, score, km });
  }
  const open = (c: LgCampaign) => ((c.fundedPercentage ?? 0) < 100 ? 1 : 0);
  ranked.sort((a, b) => b.score - a.score || a.km - b.km || open(b.c) - open(a.c) || b.c.createdAt.localeCompare(a.c.createdAt));
  const best = ranked[0];
  if (!best) return null;
  // Matched by the account name: that account's other live campaigns count too, wherever LaunchGood placed them
  // (some carry only a state-wide point). Prefer one still raising money over one already fully funded.
  const account = norm(best.c.creatorName ?? "");
  if (best.score >= 2 && account && !open(best.c)) {
    const raising = all
      .filter((c) => c.status === "active" && c.id !== best.c.id && norm(c.creatorName ?? "") === account && open(c))
      .sort((a, b) => kmFrom(a, p) - kmFrom(b, p) || b.createdAt.localeCompare(a.createdAt));
    if (raising[0]) return raising[0];
  }
  return best.c;
}

/** A valid pasted link wins; otherwise (no link, or it no longer passes the check) the automatic match. "none" hides it. */
export function pickHostCampaign(all: LgCampaign[], venue: Venue, choice: string | null): { host: HostCampaign | null; choiceError: string | null } {
  const ch = choice?.trim() || null;
  if (ch === "none") return { host: null, choiceError: null };
  let choiceError: string | null = null;
  if (ch) {
    const r = checkHostChoice(all, ch, venue);
    if (r.ok) return { host: toHost(r.campaign, true), choiceError: null };
    choiceError = r.message;
  }
  const auto = autoHostCampaign(all, venue);
  return { host: auto ? toHost(auto, false) : null, choiceError };
}
