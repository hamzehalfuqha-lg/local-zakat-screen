import type { RawCampaign } from "./types";

/**
 * Sample campaigns for the demo, shaped exactly like the agreed data contract.
 * Generic descriptions only: no personal names, no photos.
 * A few rows are inactive or unverified so the filter is visibly doing work.
 * URLs point at LaunchGood's homepage (with a sample marker) until real
 * campaign URLs arrive from the API or CSV.
 */
const lg = (id: string) => `https://www.launchgood.com/?sample=${id}`;

export const SAMPLE_CAMPAIGNS: RawCampaign[] = [
  // Toronto / GTA (CAD)
  { id: "gta-01", title: "Rent support for a single mother of three", url: lg("gta-01"), city: "Scarborough", postal_code: "M1K 1A1", lat: 43.7287, lng: -79.2645, goal: 4800, raised: 3150, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-02", title: "Winter heating bills for an elderly couple", url: lg("gta-02"), city: "Thorncliffe Park", postal_code: "M4H 1A1", lat: 43.7053, lng: -79.3466, goal: 1800, raised: 1240, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-03", title: "Groceries for a newly arrived refugee family", url: lg("gta-03"), city: "Flemingdon Park", postal_code: "M3C 1A1", lat: 43.7182, lng: -79.3337, goal: 2500, raised: 2500, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-04", title: "Overdue utility bills after a job loss", url: lg("gta-04"), city: "Mississauga", postal_code: "L5B 1A1", lat: 43.5890, lng: -79.6441, goal: 3200, raised: 900, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-05", title: "Debt relief for a family facing eviction", url: lg("gta-05"), city: "Rexdale", postal_code: "M9V 1A1", lat: 43.7440, lng: -79.5860, goal: 7500, raised: 5620, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-06", title: "School supplies and winter coats for four children", url: lg("gta-06"), city: "Malvern", postal_code: "M1B 1A1", lat: 43.8066, lng: -79.2183, goal: 1500, raised: 1500, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-07", title: "Medical travel costs for a widow", url: lg("gta-07"), city: "Brampton", postal_code: "L6T 1A1", lat: 43.7315, lng: -79.7624, goal: 2200, raised: 610, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-08", title: "First and last month's rent for a family leaving a shelter", url: lg("gta-08"), city: "North York", postal_code: "M2N 1A1", lat: 43.7615, lng: -79.4111, goal: 5000, raised: 3980, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-09", title: "Food bank top-up for a family of six", url: lg("gta-09"), city: "Etobicoke", postal_code: "M9W 1A1", lat: 43.7068, lng: -79.5940, goal: 1200, raised: 470, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-10", title: "Car repair so a father can keep his delivery job", url: lg("gta-10"), city: "Markham", postal_code: "L3R 1A1", lat: 43.8561, lng: -79.3370, goal: 2800, raised: 2010, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-11", title: "Rent arrears for a student caring for a parent", url: lg("gta-11"), city: "Downtown Toronto", postal_code: "M5V 2T6", lat: 43.6426, lng: -79.3871, goal: 3600, raised: 1300, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-12", title: "Dental treatment for a senior on a fixed income", url: lg("gta-12"), city: "East York", postal_code: "M4C 1A1", lat: 43.6912, lng: -79.3280, goal: 2000, raised: 2000, currency: "CAD", status: "active", zakat_verified: true },
  { id: "gta-13", title: "Moving costs for a family escaping overcrowding", url: lg("gta-13"), city: "Ajax", postal_code: "L1S 1A1", lat: 43.8509, lng: -79.0204, goal: 1900, raised: 300, currency: "CAD", status: "closed", zakat_verified: true },
  { id: "gta-14", title: "Phone and internet so children can attend school online", url: lg("gta-14"), city: "Scarborough", postal_code: "M1P 1A1", lat: 43.7574, lng: -79.2780, goal: 900, raised: 120, currency: "CAD", status: "active", zakat_verified: false },

  // Dearborn, Michigan and surrounding area (USD), plus Windsor, Ontario (CAD)
  { id: "dbn-01", title: "Rent support for a single mother of two", url: lg("dbn-01"), city: "East Dearborn", postal_code: "48126", lat: 42.3290, lng: -83.1760, goal: 4200, raised: 2730, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-02", title: "Utility shut-off prevention for an elderly widow", url: lg("dbn-02"), city: "West Dearborn", postal_code: "48124", lat: 42.3060, lng: -83.2490, goal: 1600, raised: 1600, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-03", title: "Groceries for a family after a workplace injury", url: lg("dbn-03"), city: "Dearborn Heights", postal_code: "48127", lat: 42.3370, lng: -83.2730, goal: 1400, raised: 520, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-04", title: "Medical bills for a father awaiting surgery", url: lg("dbn-04"), city: "Hamtramck", postal_code: "48212", lat: 42.3928, lng: -83.0499, goal: 6000, raised: 4410, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-05", title: "Back rent for a refugee family of five", url: lg("dbn-05"), city: "Southwest Detroit", postal_code: "48209", lat: 42.3080, lng: -83.1180, goal: 5200, raised: 1890, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-06", title: "Winter clothing and boots for five children", url: lg("dbn-06"), city: "Dearborn", postal_code: "48120", lat: 42.3150, lng: -83.1690, goal: 1100, raised: 980, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-07", title: "Funeral costs for a family with no savings", url: lg("dbn-07"), city: "Inkster", postal_code: "48141", lat: 42.2942, lng: -83.3099, goal: 3500, raised: 3500, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-08", title: "Car payment relief for a nurse's aide", url: lg("dbn-08"), city: "Canton", postal_code: "48187", lat: 42.3087, lng: -83.4822, goal: 2400, raised: 760, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-09", title: "Debt relief for a household after a medical emergency", url: lg("dbn-09"), city: "Taylor", postal_code: "48180", lat: 42.2409, lng: -83.2697, goal: 4800, raised: 2050, currency: "USD", status: "active", zakat_verified: true },
  { id: "dbn-10", title: "Rent support for a newly arrived family", url: lg("dbn-10"), city: "Windsor, ON", postal_code: "N9A 1A1", lat: 42.3149, lng: -83.0364, goal: 3000, raised: 1740, currency: "CAD", status: "active", zakat_verified: true },
  { id: "dbn-11", title: "Heating repair for a home with young children", url: lg("dbn-11"), city: "Dearborn", postal_code: "48128", lat: 42.3170, lng: -83.2150, goal: 1300, raised: 200, currency: "USD", status: "draft", zakat_verified: false },
];
