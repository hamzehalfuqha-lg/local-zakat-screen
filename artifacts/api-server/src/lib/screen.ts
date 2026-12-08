import type { Board } from "@workspace/db";
import { getEligibleCampaigns } from "./campaigns";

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

/** Builds everything the TV screen needs for one board. */
export async function buildScreen(board: Board) {
  const campaigns = await getEligibleCampaigns();

  const local: Need[] = [];
  for (const c of campaigns) {
    if (c.lat == null || c.lng == null || c.goal <= 0) continue;
    const distanceKm = haversineKm(board.lat, board.lng, c.lat, c.lng);
    if (distanceKm > board.radiusKm) continue;
    local.push({
      id: c.id,
      title: c.title,
      url: c.url,
      neighbourhood: c.city,
      postalCode: c.postal_code,
      goal: c.goal,
      raised: c.raised,
      currency: c.currency,
      percentFunded: Math.round((c.raised / c.goal) * 1000) / 10,
      distanceKm: Math.round(distanceKm * 10) / 10,
    });
  }
  local.sort((a, b) => a.distanceKm - b.distanceKm);

  const needs = local.filter((n) => n.percentFunded < 100);
  const recentlyMet = local.filter((n) => n.percentFunded >= 100);

  // Totals in the board's majority currency only (no exchange rates).
  const counts = new Map<string, number>();
  for (const n of local) counts.set(n.currency, (counts.get(n.currency) ?? 0) + 1);
  const currency =
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ??
    (/^\d/.test(board.postalCode) ? "USD" : "CAD");
  const inCurrency = local.filter((n) => n.currency === currency);

  return {
    board,
    needs,
    recentlyMet,
    totals: {
      currency,
      raised: inCurrency.reduce((s, n) => s + n.raised, 0),
      goal: inCurrency.reduce((s, n) => s + n.goal, 0),
      needCount: inCurrency.filter((n) => n.percentFunded < 100).length,
      metCount: inCurrency.filter((n) => n.percentFunded >= 100).length,
    },
    radiusKm: board.radiusKm,
    generatedAt: new Date(),
  };
}
