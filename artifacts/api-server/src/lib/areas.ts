/**
 * Community areas for /community/:area. A masjid belongs to an area when its
 * location is within radiusKm of the centre.
 */
export interface Area {
  slug: string;
  /** Short name used in sentences: "Together, 6 GTA masjids…" */
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  zoom: number;
}

export const AREAS: Record<string, Area> = {
  gta: { slug: "gta", name: "GTA", lat: 43.72, lng: -79.42, radiusKm: 70, zoom: 10 },
  detroit: { slug: "detroit", name: "Metro Detroit", lat: 42.33, lng: -83.2, radiusKm: 50, zoom: 10 },
};

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(toRad(bLat - aLat) / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(toRad(bLng - aLng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
