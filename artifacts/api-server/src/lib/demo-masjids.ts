import { inArray } from "drizzle-orm";
import { db, boardsTable } from "@workspace/db";
import { usingSampleData } from "./campaigns";
import { newShortCode } from "./shortcode";
import { logger } from "./logger";

/**
 * Sample approved GTA masjids for the community page demo. Names are made up.
 * Seeded only while sample campaign data is in use, flagged is_demo (shown as
 * "Demo data"), with no admin link. Locations are postal-area centres.
 */
const DEMO_MASJIDS = [
  { id: "demo-gta-1", masjidName: "Brampton Community Masjid", postalCode: "L6T 1A1", placeName: "Brampton, ON L6T", lat: 43.7315, lng: -79.7624 },
  { id: "demo-gta-2", masjidName: "Masjid An-Nur Markham", postalCode: "L3R 1A1", placeName: "Markham, ON L3R", lat: 43.8561, lng: -79.337 },
  { id: "demo-gta-3", masjidName: "Masjid Al-Hikmah", postalCode: "M9V 1A1", placeName: "Rexdale, ON M9V", lat: 43.744, lng: -79.586 },
  { id: "demo-gta-4", masjidName: "Masjid Ar-Rahman Mississauga", postalCode: "L5B 1A1", placeName: "Mississauga, ON L5B", lat: 43.589, lng: -79.6441 },
  { id: "demo-gta-5", masjidName: "North York Masjid Al-Iman", postalCode: "M2N 1A1", placeName: "North York, ON M2N", lat: 43.7615, lng: -79.4111 },
  { id: "demo-gta-6", masjidName: "Scarborough Masjid As-Salam", postalCode: "M1K 1A1", placeName: "Scarborough, ON M1K", lat: 43.7287, lng: -79.2645 },
];

export async function seedDemoMasjids(): Promise<void> {
  if (!usingSampleData()) return;
  const existing = await db.select({ id: boardsTable.id }).from(boardsTable).where(inArray(boardsTable.id, DEMO_MASJIDS.map((m) => m.id)));
  const have = new Set(existing.map((e) => e.id));
  for (const m of DEMO_MASJIDS) {
    if (have.has(m.id)) continue;
    await db
      .insert(boardsTable)
      .values({ ...m, radiusKm: 25, layout: "board", approved: true, isDemo: true, shortCode: await newShortCode(m.masjidName) })
      .onConflictDoNothing();
    logger.info({ boardId: m.id }, "Seeded demo masjid");
  }
}
