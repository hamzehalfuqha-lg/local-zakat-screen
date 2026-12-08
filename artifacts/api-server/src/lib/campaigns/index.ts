import { SAMPLE_CAMPAIGNS } from "./sample";
import type { CampaignSource, RawCampaign } from "./types";

export type { RawCampaign, CampaignSource } from "./types";

const sampleSource: CampaignSource = {
  name: "sample",
  load: async () => SAMPLE_CAMPAIGNS,
};

// Single swap point: replace with a CSV or LaunchGood API source later.
const activeSource: CampaignSource = sampleSource;

/**
 * Returns only campaigns that may be shown on screens:
 * status=active and zakat_verified=true.
 */
export async function getEligibleCampaigns(): Promise<RawCampaign[]> {
  const all = await activeSource.load();
  return all.filter((c) => c.status === "active" && c.zakat_verified === true);
}
