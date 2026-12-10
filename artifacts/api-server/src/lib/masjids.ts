import { geocodeNear } from "./geocode";
import { logger } from "./logger";

/**
 * Masjids near a postcode, offered as one-tap names for the screen title
 * ("People near <masjid> need help"). Google Places when `GOOGLE_MAPS_API_KEY`
 * is set (finds almost every masjid), OpenStreetMap otherwise or when Google
 * fails or finds nothing. Results are cached in memory for a day.
 */

export interface NearbyMasjid {
  name: string;
  address: string | null;
  distanceKm: number;
  source: "google" | "osm";
}

const RADIUS_M = 5000;
const MAX = 8;
const CACHE_MS = 24 * 60 * 60 * 1000;
const USER_AGENT = "LocalZakatScreen/1.0 (masjid screen hackathon)";
const OVERPASS = ["https://maps.mail.ru/osm/tools/overpass/api/interpreter"];

const cache = new Map<string, { at: number; value: { label: string | null; masjids: NearbyMasjid[] } }>();

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)) * 10) / 10;
}

async function fromGoogle(p: { lat: number; lng: number }): Promise<NearbyMasjid[]> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return [];
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.displayName,places.shortFormattedAddress,places.location",
    },
    body: JSON.stringify({
      textQuery: "masjid mosque islamic center",
      locationBias: { circle: { center: { latitude: p.lat, longitude: p.lng }, radius: RADIUS_M } },
      maxResultCount: 15,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Google Places responded ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { places?: Array<{ displayName?: { text?: string }; shortFormattedAddress?: string; location?: { latitude: number; longitude: number } }> };
  return (body.places ?? [])
    .filter((x) => x.displayName?.text && x.location)
    .map((x) => ({
      name: x.displayName!.text!,
      address: x.shortFormattedAddress ?? null,
      distanceKm: km(p, { lat: x.location!.latitude, lng: x.location!.longitude }),
      source: "google" as const,
    }))
    .filter((m) => m.distanceKm <= RADIUS_M / 1000 * 2);
}

async function fromOsm(p: { lat: number; lng: number }): Promise<NearbyMasjid[]> {
  const q = `[out:json][timeout:20];nwr["amenity"="place_of_worship"]["religion"="muslim"]["name"](around:${RADIUS_M},${p.lat},${p.lng});out center tags;`;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: q }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error(`Overpass responded ${res.status}`);
      const body = (await res.json()) as { elements: Array<{ lat?: number; lon?: number; center?: { lat: number; lon: number }; tags: Record<string, string> }> };
      return body.elements.flatMap((e) => {
        const lat = e.lat ?? e.center?.lat;
        const lng = e.lon ?? e.center?.lon;
        if (lat == null || lng == null) return [];
        const street = [e.tags["addr:housenumber"], e.tags["addr:street"]].filter(Boolean).join(" ");
        return [{ name: e.tags.name, address: street || null, distanceKm: km(p, { lat, lng }), source: "osm" as const }];
      });
    } catch (err) {
      logger.warn({ url, err: err instanceof Error ? err.message : String(err) }, "Masjid lookup (OpenStreetMap) failed");
    }
  }
  return [];
}

/** Backup when Overpass is busy: Nominatim name search inside a box around the point (fewer hits). */
async function fromNominatim(p: { lat: number; lng: number }): Promise<NearbyMasjid[]> {
  const d = RADIUS_M / 111000;
  const box = [p.lng - d * 1.4, p.lat + d, p.lng + d * 1.4, p.lat - d].join(",");
  const out: NearbyMasjid[] = [];
  for (const q of ["mosque", "masjid", "islamic"]) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", viewbox: box, bounded: "1", limit: "15" })}`;
      const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`Nominatim responded ${res.status}`);
      const rows = (await res.json()) as Array<{ name: string; lat: string; lon: string; category: string; type: string }>;
      for (const r of rows) {
        if (!r.name || !(r.category === "amenity" && r.type === "place_of_worship")) continue;
        out.push({ name: r.name, address: null, distanceKm: km(p, { lat: Number(r.lat), lng: Number(r.lon) }), source: "osm" });
      }
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err) }, "Masjid lookup (Nominatim) failed");
    }
    await new Promise((r) => setTimeout(r, 1100)); // Nominatim allows 1 request per second
  }
  return out;
}

/** Nearest first, duplicate names removed. `label` is the area name, null when the postcode is unknown. */
export async function findMasjids(near: string): Promise<{ label: string | null; masjids: NearbyMasjid[] }> {
  const k = near.trim().toUpperCase().replace(/\s+/g, " ");
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const point = await geocodeNear(near);
  if (!point) return { label: null, masjids: [] };
  let list: NearbyMasjid[] = [];
  try {
    list = await fromGoogle(point);
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "Masjid lookup (Google) failed; using OpenStreetMap");
  }
  if (!list.length) list = await fromOsm(point);
  if (!list.length) list = await fromNominatim(point);

  const seen = new Set<string>();
  const masjids = list
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .filter((m) => {
      const n = m.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (seen.has(n)) return false;
      seen.add(n);
      return true;
    })
    .slice(0, MAX);
  const value = { label: point.label, masjids };
  // Don't cache an empty answer for long: the map services are sometimes busy.
  cache.set(k, { at: masjids.length ? Date.now() : Date.now() - CACHE_MS + 10 * 60 * 1000, value });
  return value;
}
