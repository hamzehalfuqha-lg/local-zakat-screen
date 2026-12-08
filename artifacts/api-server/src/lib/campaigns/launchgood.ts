import type { CampaignSource, RawCampaign } from "./types";

/**
 * LaunchGood API source (stub). The API docs are still pending, so this only
 * checks that the key is present in Secrets and then fails loudly. When the
 * docs arrive, map the response to RawCampaign here; nothing else changes.
 */
export const launchGoodSource: CampaignSource = {
  name: "launchgood",
  load: async (): Promise<RawCampaign[]> => {
    const key = process.env.LAUNCHGOOD_API_KEY;
    if (!key) throw new Error("LAUNCHGOOD_API_KEY is not set in Secrets");
    throw new Error("LaunchGood API source is not implemented yet (waiting for API docs)");
  },
};
