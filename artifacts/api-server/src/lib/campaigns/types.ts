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
}

/** A source of campaigns. Swap implementations (sample, CSV, LaunchGood API) without touching callers. */
export interface CampaignSource {
  name: string;
  load(): Promise<RawCampaign[]>;
}
