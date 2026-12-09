import type { NeedCategory, RawCampaign, VerifiedType } from "./types";

/**
 * Sample campaigns for the demo, shaped exactly like the agreed data contract.
 * Generic descriptions only: no personal names, no photos.
 * A few rows are inactive or unverified so the filter is visibly doing work.
 * URLs point at LaunchGood's homepage (with a sample marker) until real
 * campaign URLs arrive from the API or CSV.
 */
const lg = (id: string) => `https://www.launchgood.com/?sample=${id}`;

type BaseCampaign = Omit<RawCampaign, "urgent" | "needed_by" | "donor_count" | "who" | "purpose" | "met_at" | "verified_by" | "verified_type" | "posted_at">;

const BASE: BaseCampaign[] = [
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
  // Active local needs that are not zakat-eligible (shown only when a v2 screen picks "All local needs").
  { id: "gta-15", title: "Winter boots for a newcomer family", url: lg("gta-15"), city: "Thorncliffe Park", postal_code: "M4H 1A1", lat: 43.7060, lng: -79.3480, goal: 700, raised: 260, currency: "CAD", status: "active", zakat_verified: false },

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

const DAY = 24 * 3600 * 1000;
/** Dates relative to now so the demo always has "this week" urgency. */
const isoDate = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);

/**
 * Human copy and screen-experience fields for the sample data.
 * who + purpose build the sentence "<who>, 8 km from this masjid, needs $1,650 <purpose>."
 * urgent/needed_by: due within days from now. metDaysAgo: when a 100% need was met.
 */
const EXTRA: Record<string, { who: string; purpose: string; donors: number; urgentInDays?: number; metDaysAgo?: number }> = {
  "gta-01": { who: "A single mother of three", purpose: "to keep her home", donors: 23 },
  "gta-02": { who: "An elderly couple", purpose: "to keep the heat on this winter", donors: 17 },
  "gta-03": { who: "A newly arrived refugee family", purpose: "for groceries", donors: 41, metDaysAgo: 5 },
  "gta-04": { who: "A father who recently lost his job", purpose: "to stop a utility shut-off", donors: 9, urgentInDays: 5 },
  "gta-05": { who: "A family with an eviction notice", purpose: "to stay in their home", donors: 38, urgentInDays: 3 },
  "gta-06": { who: "A mother of four", purpose: "for school supplies and winter coats", donors: 29, metDaysAgo: 12 },
  "gta-07": { who: "A widow", purpose: "to travel to her medical treatment", donors: 7 },
  "gta-08": { who: "A family leaving a shelter", purpose: "for first and last month's rent", donors: 44 },
  "gta-09": { who: "A family of six", purpose: "for groceries this month", donors: 11 },
  "gta-10": { who: "A father", purpose: "to repair the car he needs for work", donors: 26 },
  "gta-11": { who: "A student caring for a parent", purpose: "to catch up on rent", donors: 14 },
  "gta-12": { who: "A senior on a fixed income", purpose: "for dental treatment", donors: 22, metDaysAgo: 2 },
  "gta-13": { who: "A family in an overcrowded flat", purpose: "for moving costs", donors: 4 },
  "gta-14": { who: "A family with school-age children", purpose: "for phone and internet", donors: 2 },
  "gta-15": { who: "A newcomer family", purpose: "for winter boots", donors: 6 },
  "dbn-01": { who: "A single mother of two", purpose: "to keep her home", donors: 31 },
  "dbn-02": { who: "An elderly widow", purpose: "to keep her utilities on", donors: 27, metDaysAgo: 4 },
  "dbn-03": { who: "A family after a workplace injury", purpose: "for groceries", donors: 12 },
  "dbn-04": { who: "A father awaiting surgery", purpose: "for medical bills", donors: 36 },
  "dbn-05": { who: "A refugee family of five", purpose: "to catch up on rent before an eviction date", donors: 19, urgentInDays: 4 },
  "dbn-06": { who: "A family with five children", purpose: "for winter clothing and boots", donors: 33 },
  "dbn-07": { who: "A family with no savings", purpose: "for funeral costs", donors: 52, metDaysAgo: 9 },
  "dbn-08": { who: "A nurse's aide", purpose: "to keep up with car payments", donors: 10 },
  "dbn-09": { who: "A household after a medical emergency", purpose: "to clear urgent debts", donors: 21 },
  "dbn-10": { who: "A newly arrived family", purpose: "for rent", donors: 18 },
  "dbn-11": { who: "A home with young children", purpose: "for a heating repair", donors: 3 },
};

/**
 * Which charity checked each sample need, and how many days ago it was posted.
 * Sample attributions for the demo only; real data carries its own verifier.
 */
/** Sample attributions only (demo): [verifier, kind, days since posted]. Imam = their masjid; ambassador = their area. */
const VERIFIED: Record<string, [string | null, VerifiedType, number]> = {
  "gta-01": ["Muslims for Humanity", "charity", 34],
  "gta-02": ["Canada Zakat", "charity", 61],
  "gta-03": ["Masjid Al-Iman", "imam", 40],
  "gta-04": ["Muslim Food Bank", "charity", 9],
  "gta-05": ["Islamic Relief Canada", "charity", 18],
  "gta-06": ["Muslims for Humanity", "charity", 50],
  "gta-07": ["Canada Zakat", "charity", 95],
  "gta-08": ["NZF Canada", "charity", 27],
  "gta-09": [null, "ambassador", 130],
  "gta-10": ["Jami Mosque", "imam", 44],
  "gta-11": ["Muslim Food Bank", "charity", 72],
  "gta-12": [null, "ambassador", 30],
  "gta-13": ["Islamic Relief Canada", "charity", 20],
  "gta-14": ["Muslims for Humanity", "charity", 5],
  "gta-15": [null, "ambassador", 8],
  "dbn-01": ["Zakat Foundation of America", "charity", 38],
  "dbn-02": ["ICNA Relief USA", "charity", 45],
  "dbn-03": ["Islamic Center of America", "imam", 15],
  "dbn-04": ["Zakat Foundation of America", "charity", 66],
  "dbn-05": [null, "ambassador", 11],
  "dbn-06": ["Life for Relief and Development", "charity", 80],
  "dbn-07": ["Zakat Foundation of America", "charity", 25],
  "dbn-08": ["ICNA Relief USA", "charity", 120],
  "dbn-09": ["American Muslim Society", "imam", 52],
  "dbn-10": [null, "ambassador", 33],
  "dbn-11": ["ICNA Relief USA", "charity", 4],
};

/** Kind of need, for the v2 illustrations. */
const CATEGORY: Record<string, NeedCategory> = {
  "gta-01": "rent", "gta-02": "utilities", "gta-03": "newcomers", "gta-04": "utilities", "gta-05": "rent",
  "gta-06": "school", "gta-07": "medical", "gta-08": "rent", "gta-09": "food", "gta-10": "transport",
  "gta-11": "rent", "gta-12": "medical", "gta-13": "rent", "gta-14": "school", "gta-15": "newcomers",
  "dbn-01": "rent", "dbn-02": "utilities", "dbn-03": "food", "dbn-04": "medical", "dbn-05": "newcomers",
  "dbn-06": "school", "dbn-07": "food", "dbn-08": "transport", "dbn-09": "medical", "dbn-10": "newcomers",
  "dbn-11": "utilities",
};

/**
 * Pooled campaigns: these needs share one campaign page and are told apart by
 * a tracking code (?src=). All other needs have their own campaign page.
 */
const POOLED: Record<string, [string, string]> = {
  "gta-01": [lg("pooled-gta-rent"), "gta-rent-01"],
  "gta-08": [lg("pooled-gta-rent"), "gta-rent-08"],
  "gta-11": [lg("pooled-gta-rent"), "gta-rent-11"],
  "dbn-03": [lg("pooled-dbn-food"), "dbn-food-03"],
  "dbn-07": [lg("pooled-dbn-food"), "dbn-food-07"],
};

/** Built on each load so urgent dates stay within the coming week. */
export function sampleCampaigns(): RawCampaign[] {
  return BASE.map((c) => {
  const x = EXTRA[c.id];
  return {
    ...c,
    url: POOLED[c.id]?.[0] ?? c.url,
    src: POOLED[c.id]?.[1] ?? null,
    category: CATEGORY[c.id] ?? null,
    who: x?.who ?? null,
    purpose: x?.purpose ?? null,
    donor_count: x?.donors ?? 0,
    urgent: x?.urgentInDays != null,
    needed_by: x?.urgentInDays != null ? isoDate(x.urgentInDays) : null,
    met_at: x?.metDaysAgo != null ? new Date(Date.now() - x.metDaysAgo * DAY).toISOString() : null,
    verified_by: VERIFIED[c.id]?.[0] ?? null,
    verified_type: VERIFIED[c.id]?.[1] ?? "charity",
    posted_at: VERIFIED[c.id] ? new Date(Date.now() - VERIFIED[c.id]![2] * DAY).toISOString() : null,
  };
  });
}
