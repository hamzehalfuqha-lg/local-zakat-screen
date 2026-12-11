import { launchGoodActiveCampaigns } from "./campaigns/launchgood";
import { checkHostChoice, pickHostCampaign, type ChoiceCheck, type HostCampaign, type Venue } from "./host-campaign-match";

/**
 * The venue's own LaunchGood campaign (e.g. MCWS running "Building a Beautiful Community").
 * Shown in its own labelled box, never mixed in with the needs. Rules live in host-campaign-match.ts.
 */
export type { HostCampaign } from "./host-campaign-match";
export { parseCampaignRef } from "./host-campaign-match";

export function findHostCampaign(venue: Venue & { choice?: string | null }): { host: HostCampaign | null; choiceError: string | null } {
  const all = launchGoodActiveCampaigns();
  if (!all.length) return { host: null, choiceError: null };
  return pickHostCampaign(all, venue, venue.choice ?? null);
}

/** Null when LaunchGood data isn't loaded yet. */
export function checkHostLink(ref: string, venue: Venue): ChoiceCheck | null {
  const all = launchGoodActiveCampaigns();
  if (!all.length) return null;
  return checkHostChoice(all, ref, venue);
}
