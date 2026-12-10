/** Who checked a need: a charity, the imam of a masjid, or a community ambassador. */
export type VerifiedType = "charity" | "imam" | "ambassador";

/** Kind of need, for the v2 illustrations. */
export type NeedCategory = "rent" | "utilities" | "food" | "medical" | "transport" | "school" | "newcomers";

/** The agreed campaign data contract (matches the future CSV columns). */
export interface RawCampaign {
  id: string;
  title: string;
  url: string;
  city: string;
  postal_code: string;
  lat: number | null;
  lng: number | null;
  goal: number;
  raised: number;
  currency: string;
  status: string;
  zakat_verified: boolean;
  /** Time-sensitive need (e.g. eviction notice, shut-off). */
  urgent: boolean;
  /** YYYY-MM-DD, optional. */
  needed_by: string | null;
  donor_count: number;
  /** Optional human copy: "A single mother of three" / "to keep her home". */
  who: string | null;
  purpose: string | null;
  /** When the need reached 100%, if the source knows. Otherwise first seen at 100% is recorded. */
  met_at: string | null;
  /** Charity that checked this need, e.g. "NZF Canada". */
  verified_by: string | null;
  /**
   * Who checked it: "charity" (verified_by = charity name), "imam" (verified_by = the imam's masjid),
   * or "ambassador" (a community ambassador; verified_by = area, optional). Defaults to "charity".
   */
  verified_type: VerifiedType;
  /** When the need was posted (ISO date-time), for "Waiting 3 weeks". */
  posted_at: string | null;
  /** Optional (v2): kind of need. Guessed from the title when missing. */
  category?: NeedCategory | null;
  /**
   * Optional tracking code for pooled campaigns: several needs share one
   * campaign URL and are told apart by ?src=<code> on the donation link.
   */
  src?: string | null;
  /** Optional (v2 pilot): LaunchGood account that runs the campaign. */
  account_id?: string | null;
  account_name?: string | null;
}

/** A source of campaigns. Swap implementations (sample, CSV, LaunchGood API) without touching callers. */
export interface CampaignSource {
  name: string;
  load(): Promise<RawCampaign[]>;
  /** Optional: changes when the source has new data before the normal refresh (e.g. new screen copy). */
  version?(): number;
}
