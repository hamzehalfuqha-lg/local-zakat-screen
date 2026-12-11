import { haversineKm } from "./areas";
import { launchGoodActiveCampaigns, type LgCampaign } from "./campaigns/launchgood";

/**
 * The venue's own LaunchGood campaign (e.g. MCWS running "Building a Beautiful Community").
 * Screens normally show only personal/family needs, so a masjid's own appeal would never appear.
 * It is shown in its own labelled box, never mixed in with the needs, and only when:
 *  - the venue chose it (pasted its LaunchGood link), or
 *  - it clearly matches the venue's name: the campaign creator IS the venue (name, acronym or
 *    website name), or a masjid/community campaign whose title contains the venue's full name,
 *    and it is near the screen. A vague match ("Canton" in a family's title) never counts.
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
  chosen: boolean;
}

const NEAR_KM = 15;
const FILLER = new Set(["of", "the", "and", "for", "in", "at", "inc"]);
const GENERIC = new Set([
  ...FILLER, "masjid", "masjed", "mosque", "islamic", "center", "centre", "society", "association", "community",
  "muslim", "muslims", "foundation", "institute", "organization", "organisation", "jamia", "jame", "jami", "al", "el",
  "an", "ar", "as", "at", "ul", "musalla", "musallah", "school", "academy", "council", "inc",
]);

const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const hasWords = (hay: string, needle: string) => ` ${hay} `.includes(` ${needle} `);

/** Ways the venue might be named on LaunchGood: full name, acronym, website name. */
function venueKeys(place: string | null, site: string | null) {
  const keys = new Set<string>();
  const full = place ? norm(place) : "";
  if (full.length >= 3 && !GENERIC.has(full)) keys.add(full);
  const words = full.split(" ").filter((w) => w && !FILLER.has(w));
  if (words.length >= 3) keys.add(words.map((w) => w[0]).join(""));
  if (site) {
    try {
      const host = new URL(/^https?:/i.test(site) ? site : `https://${site}`).hostname.replace(/^www\./, "");
      const name = norm(host.split(".")[0] ?? "");
      if (name.length >= 3 && !GENERIC.has(name)) keys.add(name);
    } catch { /* ignore */ }
  }
  return { keys: [...keys], full };
}

function toHost(c: LgCampaign, chosen: boolean): HostCampaign {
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
  };
}

/** Accepts a campaign ID, slug, or full LaunchGood link. */
export function parseCampaignRef(ref: string): string | null {
  const s = ref.trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:/i.test(s) ? s : `https://${s}`);
    if (/launchgood\.com$/i.test(u.hostname)) {
      const parts = u.pathname.split("/").filter(Boolean);
      const at = parts.findIndex((p) => p === "campaign");
      return (at >= 0 ? parts[at + 1] : parts[parts.length - 1]) ?? null;
    }
  } catch { /* not a URL */ }
  return /^[\w-]{1,120}$/.test(s) ? s : null;
}

export function findHostCampaign(input: {
  point: { lat: number; lng: number } | null;
  place: string | null;
  site?: string | null;
  choice?: string | null;
}): HostCampaign | null {
  const all = launchGoodActiveCampaigns();
  if (!all.length) return null;
  const choice = input.choice?.trim() || null;
  if (choice === "none") return null;
  if (choice) {
    const ref = parseCampaignRef(choice);
    const c = ref ? all.find((x) => x.id === ref || x.slug === ref || x.slug === ref.replace(/-/g, "_")) : undefined;
    return c ? toHost(c, true) : null;
  }

  if (!input.point) return null;
  const { keys, full } = venueKeys(input.place, input.site ?? null);
  if (!keys.length) return null;
  const { lat, lng } = input.point;
  let best: { c: LgCampaign; score: number; km: number } | null = null;
  for (const c of all) {
    if (c.latitude == null || c.longitude == null) continue;
    const km = haversineKm(lat, lng, c.latitude, c.longitude);
    if (km > NEAR_KM) continue;
    const creator = norm(c.creatorName ?? "");
    const title = norm(c.name);
    const masjidCause = (c.categories ?? []).includes("mosque-community");
    let score = 0;
    if (creator && keys.some((k) => creator === k)) score = 3;
    else if (creator && keys.some((k) => k.length >= 4 && hasWords(creator, k))) score = 2;
    else if (masjidCause && full.length >= 6 && hasWords(title, full)) score = 1;
    if (!score) continue;
    if (!best || score > best.score || (score === best.score && km < best.km)) best = { c, score, km };
  }
  return best ? toHost(best.c, false) : null;
}
