import { and, eq, gte, inArray, count } from "drizzle-orm";
import { db, boardsTable, scansTable } from "@workspace/db";
import { AREAS, haversineKm } from "./areas";
import { buildScreen } from "./screen";
import { shortPlaceName } from "./geocode";

/**
 * Public community view: approved masjids in an area, with how they're doing
 * together. Only masjid locations are returned, never where people in need live.
 */
export async function buildCommunity(slug: string) {
  const area = AREAS[slug.toLowerCase()];
  if (!area) return undefined;

  const approved = await db.select().from(boardsTable).where(eq(boardsTable.approved, true));
  const boards = approved.filter((b) => haversineKm(area.lat, area.lng, b.lat, b.lng) <= area.radiusKm);

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const ids = boards.map((b) => b.id);
  const scanRows = ids.length
    ? await db
        .select({ boardId: scansTable.boardId, n: count() })
        .from(scansTable)
        .where(and(inArray(scansTable.boardId, ids), gte(scansTable.createdAt, monthStart)))
        .groupBy(scansTable.boardId)
    : [];
  const scans = new Map(scanRows.map((r) => [r.boardId, r.n]));

  const monthPrefix = new Date().toISOString().slice(0, 7);
  // Distinct needs across all participating screens, so overlapping areas aren't double counted.
  const shown = new Map<string, { raised: number; currency: string }>();
  const metIds = new Set<string>();
  const masjids = [];
  for (const b of boards) {
    const screen = await buildScreen(b);
    for (const n of [...screen.needs, ...screen.recentlyMet]) shown.set(n.id, { raised: n.raised, currency: n.currency });
    for (const n of screen.recentlyMet) if (n.metAt?.startsWith(monthPrefix)) metIds.add(n.id);
    masjids.push({
      id: b.id,
      masjidName: b.masjidName,
      placeName: shortPlaceName(b.placeName, b.postalCode),
      lat: b.lat,
      lng: b.lng,
      metThisMonth: screen.metThisMonth,
      scansThisMonth: scans.get(b.id) ?? 0,
      openNeeds: screen.needs.length,
    });
  }
  masjids.sort((a, b) => a.masjidName.localeCompare(b.masjidName, "en", { sensitivity: "base" }));

  // Majority currency only; no exchange rates.
  const byCurrency = new Map<string, number>();
  for (const n of shown.values()) byCurrency.set(n.currency, (byCurrency.get(n.currency) ?? 0) + 1);
  const currency = [...byCurrency.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "CAD";
  const amount = [...shown.values()].filter((n) => n.currency === currency).reduce((s, n) => s + n.raised, 0);

  let hasDemoData = boards.some((b) => b.isDemo);
  if (!hasDemoData && ids.length) {
    const [demo] = await db.select({ id: scansTable.id }).from(scansTable).where(and(inArray(scansTable.boardId, ids), eq(scansTable.isDemo, true))).limit(1);
    hasDemoData = !!demo;
  }

  return {
    slug: area.slug,
    name: area.name,
    center: { lat: area.lat, lng: area.lng, zoom: area.zoom },
    masjidCount: masjids.length,
    metThisMonth: metIds.size,
    raised: { currency, amount },
    hasDemoData,
    masjids,
  };
}
