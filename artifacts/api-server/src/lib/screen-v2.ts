import { needSentenceShort, needSentenceV2 } from "@workspace/content";
import { findHostCampaign } from "./host-campaign";
import { launchGoodLivePoints } from "./campaigns/launchgood";
import { getActiveCampaigns, getEligibleCampaigns, REFRESH_MS, type RawCampaign } from "./campaigns";
import type { NeedCategory } from "./campaigns/types";
import { iconUrlFor } from "./campaigns/need-icons";

/** v2 preview screen: one need as shown on the zero-setup screen. */
export interface LocalNeed {
  id: string;
  sentence: string;
  shortSentence: string;
  neighbourhood: string;
  category: NeedCategory;
  goal: number;
  raised: number;
  currency: string;
  percentFunded: number;
  distanceKm: number | null;
  urgent: boolean;
  neededBy: string | null;
  donorCount: number;
  zakatEligible: boolean;
  verifier: { type: "org" | "masjid_imam" | "local_volunteer"; name: string | null; logo: string | null } | null;
  metAt: string | null;
  accountId: string;
  accountName: string;
  /** Campaign page on LaunchGood (pooled campaigns include their src code). Screens add UTM tags. */
  url: string;
  /** AI-drawn card illustration (real campaigns, when an OpenAI key is set); null = use the line icon. */
  iconUrl: string | null;
}

export interface ScreenLocation {
  source: "near" | "ip" | "saved" | "none";
  label: string | null;
  query: string | null;
}

const MAX_URGENT = 2;
const WIDEN_STEPS_KM = [25, 50, 75, 100];
const MIN_NEEDS = 3;

/** Logo files in the web app's /logos folder, by organisation name. */
const LOGOS: Record<string, string> = {
  "nzf canada": "nzf.png",
  "canada zakat": "canada-zakat.png",
  "muslims for humanity": "muslims-for-humanity.png",
  "muslim food bank": "muslim-food-bank.png",
  "islamic relief canada": "islamic-relief-canada.png",
  launchgood: "zakat-verified.png",
};

/** Keyword guess when the data has no category. */
function guessCategory(title: string): NeedCategory {
  const t = title.toLowerCase();
  if (/heat|utilit|hydro|electric|gas bill|shut-off/.test(t)) return "utilities";
  if (/grocer|food|meal/.test(t)) return "food";
  if (/medic|dental|surgery|treatment|hospital/.test(t)) return "medical";
  if (/car|transport|bus|travel/.test(t)) return "transport";
  if (/school|student|books|supplies/.test(t)) return "school";
  if (/refugee|newcomer|newly arrived/.test(t)) return "newcomers";
  return "rent";
}

function verifierFor(c: RawCampaign): LocalNeed["verifier"] {
  if (c.verified_type === "imam") return c.verified_by ? { type: "masjid_imam", name: c.verified_by, logo: null } : null;
  if (c.verified_type === "ambassador") return { type: "local_volunteer", name: null, logo: null };
  if (!c.verified_by) return null;
  return { type: "org", name: c.verified_by, logo: LOGOS[c.verified_by.toLowerCase()] ?? null };
}

/**
 * LaunchGood account that runs the campaign. Real data will carry its own
 * account id; sample data gets made-up ids: the charity's account for charity
 * needs, the masjid's account for imam-confirmed needs, else a personal organiser.
 */
const ORG_ACCOUNTS: Record<string, string> = {
  "nzf canada": "LG-20417",
  "canada zakat": "LG-31188",
  "muslims for humanity": "LG-27503",
  "muslim food bank": "LG-18842",
  "islamic relief canada": "LG-10029",
};
function shortHash(s: string): string {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return String(10000 + (h % 89999));
}
function accountFor(c: RawCampaign): { accountId: string; accountName: string } {
  if (c.account_id) return { accountId: c.account_id, accountName: c.account_name ?? c.account_id };
  const name = c.verified_by ?? "";
  if (c.verified_type === "charity" && name)
    return { accountId: ORG_ACCOUNTS[name.toLowerCase()] ?? `LG-${shortHash(name)}`, accountName: name };
  if (c.verified_type === "imam" && name) return { accountId: `LG-${shortHash(name)}`, accountName: name };
  return { accountId: `LG-${shortHash(c.id)}`, accountName: "Individual organiser" };
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function campaignLink(c: RawCampaign): string {
  if (!c.src) return c.url;
  try { const u = new URL(c.url); u.searchParams.set("src", c.src); return u.toString(); } catch { return c.url; }
}

function toNeed(c: RawCampaign, distanceKm: number | null): LocalNeed {
  const met = c.goal - c.raised <= 0;
  const place =
    distanceKm == null
      ? { neighbourhood: c.city }
      : { distance: distanceKm < 1 ? "less than 1 km" : `${Math.round(distanceKm)} km` };
  return {
    id: c.id,
    sentence: needSentenceV2(c.who ?? null, place, c.purpose ?? null, met),
    shortSentence: needSentenceShort(c.who ?? null, c.purpose ?? null, met),
    neighbourhood: c.city,
    category: c.category ?? guessCategory(c.title),
    goal: c.goal,
    raised: c.raised,
    currency: c.currency,
    percentFunded: Math.round((c.raised / c.goal) * 1000) / 10,
    distanceKm,
    urgent: c.urgent,
    neededBy: c.needed_by,
    donorCount: c.donor_count,
    zakatEligible: c.zakat_verified === true,
    verifier: verifierFor(c),
    metAt: c.met_at,
    iconUrl: iconUrlFor(c.id),
    url: campaignLink(c),
    ...accountFor(c),
  };
}

const today = () => new Date().toISOString().slice(0, 10);
const bySoonest = (a: LocalNeed, b: LocalNeed) =>
  (a.neededBy ?? "9999").localeCompare(b.neededBy ?? "9999") || b.percentFunded - a.percentFunded;
const byFundedThenNearest = (a: LocalNeed, b: LocalNeed) =>
  b.percentFunded - a.percentFunded || (a.distanceKm ?? 0) - (b.distanceKm ?? 0);

/** Urgent first (max 2, soonest due), then the rest in the given order. */
function order(open: LocalNeed[], rest: (a: LocalNeed, b: LocalNeed) => number): LocalNeed[] {
  const t = today();
  const urgent = open
    .filter((n) => n.urgent && (!n.neededBy || n.neededBy >= t))
    .sort(bySoonest)
    .slice(0, MAX_URGENT);
  const ids = new Set(urgent.map((n) => n.id));
  return [...urgent, ...open.filter((n) => !ids.has(n.id)).map((n) => ({ ...n, urgent: false })).sort(rest)];
}

export interface LocalScreenInput {
  point: { lat: number; lng: number } | null;
  location: ScreenLocation;
  notFound: boolean;
  radiusKm: number;
  zakatOnly: boolean;
}

/**
 * Builds the v2 screen. With a location: needs within the radius, widened
 * 25/50/75/100 km until at least 3 open needs. Without one (or nothing within
 * 100 km): every need, soonest needed first, and location.source = "none".
 */
export async function buildLocalScreen(input: LocalScreenInput & { place?: string | null; site?: string | null; hostChoice?: string | null }) {
  const campaigns = (input.zakatOnly ? await getEligibleCampaigns() : await getActiveCampaigns()).filter(
    (c) => c.lat != null && c.lng != null && c.goal > 0,
  );

  let location = input.location;
  let radiusKm = input.radiusKm;
  let local: LocalNeed[] = [];
  if (input.point) {
    const { lat, lng } = input.point;
    const all = campaigns.map((c) => toNeed(c, Math.round(haversineKm(lat, lng, c.lat!, c.lng!) * 10) / 10));
    for (const r of [input.radiusKm, ...WIDEN_STEPS_KM.filter((s) => s > input.radiusKm)]) {
      radiusKm = r;
      local = all.filter((n) => n.distanceKm! <= r);
      if (local.filter((n) => n.percentFunded < 100).length >= MIN_NEEDS) break;
    }
    if (!local.some((n) => n.percentFunded < 100)) local = [];
  }
  const located = local.length > 0;
  if (!located) {
    local = campaigns.map((c) => toNeed(c, null));
    if (location.source !== "saved") location = { ...location, source: "none" };
  }

  const open = local.filter((n) => n.percentFunded < 100);
  const needs = order(open, located ? byFundedThenNearest : bySoonest);
  const recentlyMet = local
    .filter((n) => n.percentFunded >= 100)
    .map((n) => ({ ...n, urgent: false }))
    .sort((a, b) => (b.metAt ?? "").localeCompare(a.metAt ?? ""));
  const month = new Date().toISOString().slice(0, 7);
  // All live LaunchGood campaigns in this area (same radius and zakat setting), including ones
  // the screen can't show (masjid/organisation projects). Null when there is no area or no LaunchGood data.
  let liveInArea: number | null = null;
  const points = launchGoodLivePoints();
  if (located && input.point && points.length) {
    const { lat, lng } = input.point;
    liveInArea = points.filter((p) => (!input.zakatOnly || p.zakat) && haversineKm(lat, lng, p.lat, p.lng) <= radiusKm).length;
  }

  const { host: hostCampaign, choiceError: hostChoiceError } = findHostCampaign({
    point: input.point, place: input.place ?? null, site: input.site ?? null, areaLabel: location.label, choice: input.hostChoice ?? null,
  });
  return {
    location,
    notFound: input.notFound,
    // The venue's own campaign has its own box; never show it twice.
    needs: hostCampaign ? needs.filter((n) => n.id !== hostCampaign.id) : needs,
    recentlyMet,
    metThisMonth: recentlyMet.filter((n) => n.metAt?.startsWith(month)).length,
    peopleGave: local.reduce((s, n) => s + n.donorCount, 0),
    radiusKm,
    liveInArea,
    hostCampaign,
    hostChoiceError,
    zakatOnly: input.zakatOnly,
    refreshSeconds: REFRESH_MS / 1000,
    generatedAt: new Date(),
  };
}
