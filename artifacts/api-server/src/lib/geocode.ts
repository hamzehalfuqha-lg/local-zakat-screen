import { db, geocodeCacheTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

export interface GeoPoint {
  lat: number;
  lng: number;
  placeName: string;
}

const USER_AGENT = "MasjidZakatScreens/0.1 (hackathon demo; contact via app)";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";

const CA_FULL = /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/;
const CA_FSA = /^[A-Z]\d[A-Z]$/;
const US_ZIP = /^\d{5}(-\d{4})?$/;

/** Normalise user input: uppercase, collapse spaces, format Canadian codes as "A1A 1A1". */
export function normalisePostalCode(input: string): string {
  const s = input.trim().toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(s)) return `${s.slice(0, 3)} ${s.slice(3)}`;
  return s;
}

// Nominatim policy: max 1 request per second. Serialise all calls.
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => undefined);
  return run;
}

type Mode = "postalcode" | "fsa-fallback";

/**
 * Fallback for Canadian codes: OpenStreetMap has poor Canadian postal coverage,
 * so resolve the FSA (first 3 characters) to its centroid via Zippopotam.us.
 */
async function fsaCentroid(fsa: string): Promise<GeoPoint | null> {
  const res = await fetch(`https://api.zippopotam.us/CA/${encodeURIComponent(fsa)}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Zippopotam responded ${res.status}`);
  const body = (await res.json()) as {
    places?: Array<{ "place name": string; latitude: string; longitude: string; "state abbreviation": string }>;
  };
  const p = body.places?.[0];
  if (!p) return null;
  return {
    lat: Number(p.latitude),
    lng: Number(p.longitude),
    placeName: `${p["place name"]}, ${p["state abbreviation"]} ${fsa}, Canada`,
  };
}

async function nominatimSearch(postalcode: string, country: "ca" | "us"): Promise<GeoPoint | null> {
  const url = `${NOMINATIM}?${new URLSearchParams({
    postalcode,
    countrycodes: country,
    format: "json",
    limit: "1",
  })}`;
  const res = await throttled(() =>
    fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } }),
  );
  if (!res.ok) throw new Error(`Nominatim responded ${res.status}`);
  const rows = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  const first = rows[0];
  if (!first) return null;
  return { lat: Number(first.lat), lng: Number(first.lon), placeName: first.display_name };
}

async function cachedLookup(
  postalcode: string,
  country: "ca" | "us",
  mode: Mode = "postalcode",
): Promise<GeoPoint | null> {
  const key = `${country}:${mode}:${postalcode}`;
  const [hit] = await db.select().from(geocodeCacheTable).where(eq(geocodeCacheTable.query, key));
  if (hit) return { lat: hit.lat, lng: hit.lng, placeName: hit.placeName };

  const found =
    mode === "fsa-fallback" ? await fsaCentroid(postalcode) : await nominatimSearch(postalcode, country);
  if (found) {
    await db
      .insert(geocodeCacheTable)
      .values({ query: key, ...found })
      .onConflictDoNothing();
  }
  return found;
}

/**
 * Geocode a Canadian postal code or US ZIP. Canadian full codes often miss in
 * OpenStreetMap, so we fall back to the first three characters (FSA),
 * first in Nominatim and then via an FSA centroid lookup.
 * Returns null when the code cannot be located.
 */
export async function geocodePostalCode(input: string): Promise<GeoPoint | null> {
  const code = normalisePostalCode(input);
  try {
    if (CA_FULL.test(code)) {
      const fsa = code.slice(0, 3);
      return (
        (await cachedLookup(code, "ca")) ??
        (await cachedLookup(fsa, "ca")) ??
        (await cachedLookup(fsa, "ca", "fsa-fallback"))
      );
    }
    if (CA_FSA.test(code)) {
      return (await cachedLookup(code, "ca")) ?? (await cachedLookup(code, "ca", "fsa-fallback"));
    }
    if (US_ZIP.test(code)) return await cachedLookup(code.slice(0, 5), "us");
    return null;
  } catch (err) {
    logger.error({ err }, "Geocoding failed");
    throw err;
  }
}

/**
 * Locates a campaign that has no lat/lng from its city + postal_code.
 * Tries the postal code first, then the city name (Nominatim free text,
 * limited to the country implied by the postal code). Cached per combination.
 */
export async function geocodeCampaignPlace(city: string, postalCode: string): Promise<GeoPoint | null> {
  const code = normalisePostalCode(postalCode);
  const key = `campaign:${code}|${city.trim().toLowerCase()}`;
  const [hit] = await db.select().from(geocodeCacheTable).where(eq(geocodeCacheTable.query, key));
  if (hit) return { lat: hit.lat, lng: hit.lng, placeName: hit.placeName };

  let found = code ? await geocodePostalCode(code) : null;
  if (!found && city.trim()) {
    const country = US_ZIP.test(code) ? "us" : CA_FULL.test(code) || CA_FSA.test(code) ? "ca" : "ca,us";
    const url = `${NOMINATIM}?${new URLSearchParams({ q: city.trim(), countrycodes: country, format: "json", limit: "1" })}`;
    const res = await throttled(() =>
      fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } }),
    );
    if (!res.ok) throw new Error(`Nominatim responded ${res.status}`);
    const rows = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
    if (rows[0]) found = { lat: Number(rows[0].lat), lng: Number(rows[0].lon), placeName: rows[0].display_name };
  }
  if (found) {
    await db.insert(geocodeCacheTable).values({ query: key, ...found }).onConflictDoNothing();
  }
  return found;
}

const REGIONS: Record<string, string> = {
  // Canada
  alberta: "AB", "british columbia": "BC", manitoba: "MB", "new brunswick": "NB",
  "newfoundland and labrador": "NL", "nova scotia": "NS", ontario: "ON",
  "prince edward island": "PE", quebec: "QC", "québec": "QC", saskatchewan: "SK",
  "northwest territories": "NT", nunavut: "NU", yukon: "YT",
  // United States
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", "district of columbia": "DC",
  florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID", illinois: "IL",
  indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA",
  maine: "ME", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN",
  mississippi: "MS", missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK",
  oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
};

/**
 * Shortens a geocoder place name to "First part, PR CODE",
 * e.g. "Downtown Toronto, ON M5V" or "Dearborn, MI 48126".
 * Canadian codes show the first three characters (the area the lookup resolved to).
 */
export function shortPlaceName(placeName: string, postalCode: string): string {
  const code = normalisePostalCode(postalCode);
  const shortCode = CA_FULL.test(code) || CA_FSA.test(code) ? code.slice(0, 3) : code.slice(0, 5);
  const parts = placeName.split(",").map((p) => p.trim()).filter(Boolean);
  const isCode = (p: string) => normalisePostalCode(p) === code || p.toUpperCase() === shortCode;

  let region = "";
  for (const p of parts) {
    const abbr = REGIONS[p.toLowerCase()];
    if (abbr) { region = abbr; break; }
    const m = /^([A-Z]{2})\s+\S+$/.exec(p); // Zippopotam style "ON M5V"
    if (m && Object.values(REGIONS).includes(m[1]!)) { region = m[1]!; break; }
  }
  const first = parts.find((p) => !isCode(p) && !/^[A-Z]{2}\s+\S+$/.test(p) && !REGIONS[p.toLowerCase()]) ?? "";
  const name = first.replace(/\s*\(.*\)\s*$/, "").trim();
  const tail = [region, shortCode].filter(Boolean).join(" ");
  return [name, tail].filter(Boolean).join(", ") || placeName;
}

/** A located area for the v2 screen, with a short label for "Showing needs near X". */
export interface NamedPoint {
  lat: number;
  lng: number;
  label: string;
}

const looksLikePostcode = (s: string) => {
  const c = normalisePostalCode(s);
  return CA_FULL.test(c) || CA_FSA.test(c) || US_ZIP.test(c);
};

/** "M1K 1A1" -> "Scarborough, ON M1K"; "scarborough" -> "Scarborough". */
function titleCase(s: string): string {
  return s.trim().replace(/\s+/g, " ").replace(/\b\p{L}/gu, (m) => m.toUpperCase());
}

/**
 * v2: locate a postcode or a suburb/town name. Postcodes use the normal
 * postcode lookup. Names are searched in Nominatim (Canada and US only), cached.
 * Returns null when nothing is found.
 */
export async function geocodeNear(input: string): Promise<NamedPoint | null> {
  const text = input.trim().replace(/\s+/g, " ").slice(0, 60);
  if (text.length < 2) return null;
  if (looksLikePostcode(text)) {
    const p = await geocodePostalCode(text);
    if (!p) return null;
    const label = shortPlaceName(p.placeName, text).split(",")[0] || normalisePostalCode(text);
    return { lat: p.lat, lng: p.lng, label };
  }
  const key = `place:${text.toLowerCase()}`;
  const [hit] = await db.select().from(geocodeCacheTable).where(eq(geocodeCacheTable.query, key));
  if (hit) return { lat: hit.lat, lng: hit.lng, label: hit.placeName };
  const url = `${NOMINATIM}?${new URLSearchParams({ q: text, countrycodes: "ca,us", format: "json", limit: "1" })}`;
  const res = await throttled(() => fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } }));
  if (!res.ok) throw new Error(`Nominatim responded ${res.status}`);
  const rows = (await res.json()) as Array<{ lat: string; lon: string }>;
  const first = rows[0];
  if (!first) return null;
  const found = { lat: Number(first.lat), lng: Number(first.lon), label: titleCase(text) };
  await db.insert(geocodeCacheTable).values({ query: key, lat: found.lat, lng: found.lng, placeName: found.label }).onConflictDoNothing();
  return found;
}
