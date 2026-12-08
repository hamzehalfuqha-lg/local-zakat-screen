import type { Board } from "@workspace/db";
import { getEligibleCampaigns, REFRESH_MS, type RawCampaign } from "./campaigns";
import { shortPlaceName } from "./geocode";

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
}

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
      distanceKm: Math.round(haversineKm(board.lat, board.lng, c.lat, c.lng) * 10) / 10,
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

  const needs = local.filter((n) => n.percentFunded < 100).sort(byFundedThenNearest);
  const recentlyMet = local.filter((n) => n.percentFunded >= 100).sort((a, b) => a.distanceKm - b.distanceKm);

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
    requestedRadiusKm: board.radiusKm,
    refreshSeconds: REFRESH_MS / 1000,
    generatedAt: new Date(),
  };
}

export type ScreenPayload = ReturnType<typeof assemble>;

/** Board as shown to users: short place name. */
export function presentBoard(board: Board): Board {
  return { ...board, placeName: shortPlaceName(board.placeName, board.postalCode) };
}

// Per-board cache. An entry is reused for 10 minutes, and only while the
// campaign list it was built from is still the current one.
const boardCache = new Map<string, { at: number; campaigns: RawCampaign[]; payload: ScreenPayload }>();

export async function buildScreen(board: Board): Promise<ScreenPayload> {
  const campaigns = await getEligibleCampaigns();
  const hit = boardCache.get(board.id);
  if (hit && hit.campaigns === campaigns && Date.now() - hit.at < REFRESH_MS) return hit.payload;
  const payload = assemble(board, campaigns);
  boardCache.set(board.id, { at: Date.now(), campaigns, payload });
  return payload;
}
