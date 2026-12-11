import type { Board } from "@workspace/db";
import { getEligibleCampaigns, REFRESH_MS, type RawCampaign } from "./campaigns";
import { shortPlaceName } from "./geocode";
import { needSentence } from "@workspace/content";

export interface Need {
  id: string;
  title: string;
  url: string;
  neighbourhood: string;
  postalCode: string;
  goal: number;
  raised: number;
  currency: string;
  percentFunded: number;
  distanceKm: number;
  sentence: string;
  urgent: boolean;
  neededBy: string | null;
  donorCount: number;
  metAt: string | null;
  verifiedBy: string | null;
  verifiedType: "charity" | "imam" | "ambassador";
  postedAt: string | null;
}

/** At most this many needs carry the urgent label at once, so it keeps its meaning. */
const MAX_URGENT = 2;

const SYMBOLS: Record<string, string> = { USD: "$", CAD: "$", AUD: "$", GBP: "£", EUR: "€" };
function money(n: number, currency: string): string {
  return `${SYMBOLS[currency] ?? ""}${Math.round(n).toLocaleString("en-US")}${SYMBOLS[currency] ? "" : ` ${currency}`}`;
}

/** "A mother of three, 8 km from this masjid, needs help to keep her home." (wording lives in @workspace/content) */
function sentenceFor(c: RawCampaign, distanceKm: number, asMet = false): string {
  const dist = distanceKm < 1 ? "less than 1 km" : `${Math.round(distanceKm)} km`;
  return needSentence(c.who ?? null, dist, c.purpose ?? null, asMet || c.goal - c.raised <= 0);
}

/** Past-tense sentence for a need as seen from a board ("…needed help to keep her home."). */
export function metSentence(board: Board, c: RawCampaign): string {
  const d = c.lat == null || c.lng == null ? 0 : haversineKm(board.lat, board.lng, c.lat, c.lng);
  return sentenceFor(c, d, true);
}

export { money as formatMoney };

/** Widen the search through these radii until at least MIN_NEEDS open needs are found. */
const WIDEN_STEPS_KM = [25, 50, 75, 100];
const MIN_NEEDS = 3;

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** All needs with coordinates, with their distance from the board. */
function withDistance(board: Board, campaigns: RawCampaign[]): Need[] {
  const out: Need[] = [];
  for (const c of campaigns) {
    if (c.lat == null || c.lng == null || c.goal <= 0) continue;
    const distanceKm = Math.round(haversineKm(board.lat, board.lng, c.lat, c.lng) * 10) / 10;
    out.push({
      id: c.id,
      title: c.title,
      url: c.url,
      neighbourhood: c.city,
      postalCode: c.postal_code,
      goal: c.goal,
      raised: c.raised,
      currency: c.currency,
      percentFunded: Math.round((c.raised / c.goal) * 1000) / 10,
      distanceKm,
      sentence: sentenceFor(c, distanceKm),
      urgent: c.urgent,
      neededBy: c.needed_by,
      donorCount: c.donor_count,
      metAt: c.met_at,
      verifiedBy: c.verified_by ?? null,
      verifiedType: c.verified_type ?? "charity",
      postedAt: c.posted_at ?? null,
    });
  }
  return out;
}

/** Highest percent funded first, then nearest. */
function byFundedThenNearest(a: Need, b: Need): number {
  return b.percentFunded - a.percentFunded || a.distanceKm - b.distanceKm;
}

/** Builds everything the TV screen needs for one board. */
function assemble(board: Board, campaigns: RawCampaign[]) {
  const all = withDistance(board, campaigns);
  const steps = [board.radiusKm, ...WIDEN_STEPS_KM.filter((r) => r > board.radiusKm)];

  let radiusKm = steps[0]!;
  let local: Need[] = [];
  for (const r of steps) {
    radiusKm = r;
    local = all.filter((n) => n.distanceKm <= r);
    if (local.filter((n) => n.percentFunded < 100).length >= MIN_NEEDS) break;
  }

  // Urgent first (soonest needed_by), capped at MAX_URGENT; past-due dates lose the label.
  const today = new Date().toISOString().slice(0, 10);
  const open = local.filter((n) => n.percentFunded < 100);
  const urgent = open
    .filter((n) => n.urgent && (!n.neededBy || n.neededBy >= today))
    .sort((a, b) => (a.neededBy ?? "9999").localeCompare(b.neededBy ?? "9999") || byFundedThenNearest(a, b))
    .slice(0, MAX_URGENT);
  const urgentIds = new Set(urgent.map((n) => n.id));
  const rest = open
    .filter((n) => !urgentIds.has(n.id))
    .map((n) => ({ ...n, urgent: false }))
    .sort(byFundedThenNearest);
  const needs = [...urgent, ...rest];
  const recentlyMet = local
    .filter((n) => n.percentFunded >= 100)
    .map((n) => ({ ...n, urgent: false }))
    .sort((a, b) => (b.metAt ?? "").localeCompare(a.metAt ?? "") || a.distanceKm - b.distanceKm);
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const metThisMonth = recentlyMet.filter((n) => n.metAt?.startsWith(monthPrefix)).length;

  // Totals in the board's majority currency only (no exchange rates).
  const counts = new Map<string, number>();
  for (const n of local) counts.set(n.currency, (counts.get(n.currency) ?? 0) + 1);
  const currency =
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
    (/^\d/.test(board.postalCode) ? "USD" : "CAD");
  const inCurrency = local.filter((n) => n.currency === currency);

  return {
    board: presentBoard(board),
    needs,
    recentlyMet,
    totals: {
      currency,
      raised: inCurrency.reduce((s, n) => s + n.raised, 0),
      goal: inCurrency.reduce((s, n) => s + n.goal, 0),
      needCount: inCurrency.filter((n) => n.percentFunded < 100).length,
      metCount: inCurrency.filter((n) => n.percentFunded >= 100).length,
    },
    radiusKm,
    metThisMonth,
    requestedRadiusKm: board.radiusKm,
    refreshSeconds: REFRESH_MS / 1000,
    generatedAt: new Date(),
  };
}

export type ScreenPayload = ReturnType<typeof assemble>;

/** Board as shown publicly: short place name, and never the admin token hash or heartbeat. */
export function presentBoard(board: Board) {
  return {
    id: board.id,
    masjidName: board.masjidName,
    postalCode: board.postalCode,
    radiusKm: board.radiusKm,
    layout: board.layout,
    lat: board.lat,
    lng: board.lng,
    placeName: shortPlaceName(board.placeName, board.postalCode),
    shortCode: board.shortCode ?? "",
    paused: board.paused,
    approved: board.approved,
    createdAt: board.createdAt,
  };
}

/** Drop a board's cached screen after its settings change. */
export function invalidateBoardScreen(boardId: string) {
  boardCache.delete(boardId);
}

// Per-board cache. An entry is reused for 10 minutes, and only while the
// campaign list it was built from is still the current one.
const boardCache = new Map<string, { at: number; campaigns: RawCampaign[]; payload: ScreenPayload }>();

/** Screen for a postcode before any masjid is saved (setup preview). Not cached per board. */
export async function buildPreview(postalCode: string, point: { lat: number; lng: number; placeName: string }, radiusKm: number): Promise<ScreenPayload> {
  const now = new Date();
  const board: Board = {
    id: "preview", masjidName: "Your masjid", postalCode, radiusKm, layout: "board",
    lat: point.lat, lng: point.lng, placeName: point.placeName, shortCode: null, adminTokenHash: null,
    approved: false, paused: false, isDemo: false, lastSeenAt: null, createdAt: now,
    nearQuery: null, brandColor: null, logo: null, hostCampaign: null, zakatOnly: true, screenFilters: null,
  };
  return assemble(board, await getEligibleCampaigns());
}

export async function buildScreen(board: Board): Promise<ScreenPayload> {
  const campaigns = await getEligibleCampaigns();
  const hit = boardCache.get(board.id);
  if (hit && hit.campaigns === campaigns && Date.now() - hit.at < REFRESH_MS) return hit.payload;
  const payload = assemble(board, campaigns);
  boardCache.set(board.id, { at: Date.now(), campaigns, payload });
  return payload;
}
