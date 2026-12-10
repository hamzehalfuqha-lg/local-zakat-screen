import { existsSync } from "node:fs";
import path from "node:path";
import { inArray } from "drizzle-orm";
import { db, metNeedsTable } from "@workspace/db";
import { geocodeCampaignPlace } from "../geocode";
import { logger } from "../logger";
import { csvSource } from "./csv";
import { launchGoodSource } from "./launchgood";
import { sampleCampaigns } from "./sample";
import type { CampaignSource, RawCampaign } from "./types";

export type { RawCampaign, CampaignSource } from "./types";

const sampleSource: CampaignSource = {
  name: "sample",
  load: async () => sampleCampaigns(),
};

/** First existing CSV: CAMPAIGNS_CSV_PATH, else data/campaigns.csv in the api-server folder. */
function findCsv(): string | null {
  const candidates = [
    process.env.CAMPAIGNS_CSV_PATH,
    path.resolve("data/campaigns.csv"), // dev: cwd is artifacts/api-server
    path.resolve("artifacts/api-server/data/campaigns.csv"), // prod: cwd is the repo root
  ].filter((p): p is string => !!p);
  return candidates.find((p) => existsSync(p)) ?? null;
}

/**
 * Single swap point for campaign data.
 * CAMPAIGN_SOURCE=launchgood|csv|sample forces a source. Otherwise a CSV is
 * used when present, then LaunchGood when its API keys are set, then the sample data.
 */
function pickSource(): CampaignSource {
  const forced = process.env.CAMPAIGN_SOURCE?.toLowerCase();
  if (forced === "launchgood") return launchGoodSource;
  if (forced === "sample") return sampleSource;
  const csv = findCsv();
  if (forced === "csv") {
    if (!csv) throw new Error("CAMPAIGN_SOURCE=csv but no campaign CSV was found");
    return csvSource(csv);
  }
  if (csv) return csvSource(csv);
  // Real LaunchGood data whenever the API keys are set.
  if (process.env.LAUNCHGOOD_CLIENT_ID && process.env.LAUNCHGOOD_CLIENT_SECRET) return launchGoodSource;
  return sampleSource;
}

export const REFRESH_MS = 10 * 60 * 1000;

/**
 * Fills in missing lat/lng. Geocodes each unique city + postal_code combination
 * once (results are also cached in the database), not each campaign.
 */
async function fillCoordinates(all: RawCampaign[]): Promise<RawCampaign[]> {
  const missing = all.filter((c) => c.lat == null || c.lng == null);
  if (!missing.length) return all;
  const combos = new Map<string, { city: string; postal: string }>();
  for (const c of missing) combos.set(`${c.city}|${c.postal_code}`, { city: c.city, postal: c.postal_code });

  const resolved = new Map<string, { lat: number; lng: number } | null>();
  for (const [key, { city, postal }] of combos) {
    try {
      resolved.set(key, await geocodeCampaignPlace(city, postal));
    } catch (err) {
      logger.warn({ err, city, postal }, "Could not geocode campaign location");
      resolved.set(key, null);
    }
  }
  logger.info({ campaigns: missing.length, uniqueLocations: combos.size }, "Geocoded campaigns without coordinates");

  return all.map((c) => {
    if (c.lat != null && c.lng != null) return c;
    const p = resolved.get(`${c.city}|${c.postal_code}`);
    return p ? { ...c, lat: p.lat, lng: p.lng } : c;
  });
}

/**
 * Records the first time each campaign is seen at 100% (or the source's own
 * met_at) and attaches that stable date to the campaign.
 */
async function attachMetDates(campaigns: RawCampaign[]): Promise<RawCampaign[]> {
  const met = campaigns.filter((c) => c.goal > 0 && c.raised >= c.goal);
  if (!met.length) return campaigns;
  await db
    .insert(metNeedsTable)
    .values(met.map((c) => ({ campaignId: c.id, metAt: c.met_at ? new Date(c.met_at) : new Date() })))
    .onConflictDoNothing();
  const rows = await db.select().from(metNeedsTable).where(inArray(metNeedsTable.campaignId, met.map((c) => c.id)));
  const dates = new Map(rows.map((r) => [r.campaignId, r.metAt.toISOString()]));
  return campaigns.map((c) => (dates.has(c.id) ? { ...c, met_at: dates.get(c.id)! } : c));
}

let cache: { at: number; version: number; source: string; all: RawCampaign[]; campaigns: RawCampaign[]; active: RawCampaign[] } | null = null;
let inflight: Promise<RawCampaign[]> | null = null;

/**
 * Returns only campaigns that may be shown on screens:
 * status=active and zakat_verified=true. Reloaded from the source at most
 * every 10 minutes.
 */
export async function getEligibleCampaigns(): Promise<RawCampaign[]> {
  const source = pickSource();
  const version = source.version?.() ?? 0;
  if (cache && Date.now() - cache.at < REFRESH_MS && cache.version === version) return cache.campaigns;
  if (inflight) return cache ? cache.campaigns : inflight;
  // Reloading all of LaunchGood takes ~40 s: keep serving the last data while it runs.
  const stale = cache?.campaigns;
  inflight = (async () => {
    let all: RawCampaign[];
    try {
      all = await source.load();
    } catch (err) {
      // Keep the screens running on the last good data; try again in a minute.
      if (!cache) throw err;
      logger.error({ err, source: source.name }, "Campaign source failed; serving the last good data");
      cache = { ...cache, at: Date.now() - REFRESH_MS + 60_000 };
      return cache.campaigns;
    }
    const eligible = all.filter((c) => c.status === "active" && c.zakat_verified === true);
    const campaigns = await attachMetDates(await fillCoordinates(eligible));
    // Active needs that are not zakat-eligible: only for v2 screens set to "All local needs".
    const otherActive = all.filter((c) => c.status === "active" && c.zakat_verified !== true);
    const active = [...campaigns, ...(otherActive.length ? await attachMetDates(await fillCoordinates(otherActive)) : [])];
    cache = { at: Date.now(), version, source: source.name, all, campaigns, active };
    logger.info({ source: source.name, total: all.length, eligible: eligible.length }, "Loaded campaigns");
    return campaigns;
  })().finally(() => {
    inflight = null;
  });
  if (stale) {
    inflight.catch(() => {});
    return stale;
  }
  return inflight;
}

/** All active campaigns, zakat-eligible or not (v2 "All local needs"). */
export async function getActiveCampaigns(): Promise<RawCampaign[]> {
  await getEligibleCampaigns();
  return cache?.active ?? [];
}

/**
 * Finds any campaign in the data by ID, including ones no longer shown on
 * screens (funded, closed, unverified). Used by the QR redirect.
 */
export async function findCampaign(id: string): Promise<RawCampaign | undefined> {
  await getEligibleCampaigns();
  return cache?.all.find((c) => c.id === id);
}

/** True while the demo sample data is in use (demo scans are only seeded then). */
export function usingSampleData(): boolean {
  try {
    return pickSource().name === "sample";
  } catch {
    return false;
  }
}
