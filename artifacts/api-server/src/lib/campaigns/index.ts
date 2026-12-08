import { existsSync } from "node:fs";
import path from "node:path";
import { geocodeCampaignPlace } from "../geocode";
import { logger } from "../logger";
import { csvSource } from "./csv";
import { launchGoodSource } from "./launchgood";
import { SAMPLE_CAMPAIGNS } from "./sample";
import type { CampaignSource, RawCampaign } from "./types";

export type { RawCampaign, CampaignSource } from "./types";

const sampleSource: CampaignSource = {
  name: "sample",
  load: async () => SAMPLE_CAMPAIGNS,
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
 * used when present, then the sample data.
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
  return csv ? csvSource(csv) : sampleSource;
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

let cache: { at: number; source: string; all: RawCampaign[]; campaigns: RawCampaign[] } | null = null;
let inflight: Promise<RawCampaign[]> | null = null;

/**
 * Returns only campaigns that may be shown on screens:
 * status=active and zakat_verified=true. Reloaded from the source at most
 * every 10 minutes.
 */
export async function getEligibleCampaigns(): Promise<RawCampaign[]> {
  if (cache && Date.now() - cache.at < REFRESH_MS) return cache.campaigns;
  if (inflight) return inflight;
  inflight = (async () => {
    const source = pickSource();
    const all = await source.load();
    const eligible = all.filter((c) => c.status === "active" && c.zakat_verified === true);
    const campaigns = await fillCoordinates(eligible);
    cache = { at: Date.now(), source: source.name, all, campaigns };
    logger.info({ source: source.name, total: all.length, eligible: eligible.length }, "Loaded campaigns");
    return campaigns;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

/**
 * Finds any campaign in the data by ID, including ones no longer shown on
 * screens (funded, closed, unverified). Used by the QR redirect.
 */
export async function findCampaign(id: string): Promise<RawCampaign | undefined> {
  await getEligibleCampaigns();
  return cache?.all.find((c) => c.id === id);
}
