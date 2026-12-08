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
