import { and, eq } from "drizzle-orm";
import { db, boardsTable, scansTable, type Board } from "@workspace/db";
import { usingSampleData } from "./campaigns";
import { buildScreen } from "./screen";
import { guessTimezone } from "./timezone";
import { logger } from "./logger";

/**
 * Seeds 4 weeks of realistic-looking demo scans for a board so the masjid
 * dashboard isn't empty during the demo. Only while sample data is in use,
 * only once per board, and every row is flagged is_demo (shown as "Demo data").
 */

const DAYS = 28;

/** Small deterministic PRNG so a board's demo data is stable across restarts. */
function rng(seedText: string) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 1_000_000) / 1_000_000;
  };
}

/** Offset (ms) of a timezone from UTC at a given instant. */
function tzOffsetMs(at: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(at));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - at;
}

/** Local wall-clock time in `tz` → UTC Date. */
function zoned(y: number, m: number, d: number, hour: number, minute: number, tz: string): Date {
  const guess = Date.UTC(y, m, d, hour, minute);
  return new Date(guess - tzOffsetMs(guess, tz));
}

/** [hour window start, end, how many scans] slots per weekday (0 = Sunday), local time. */
function slotsFor(weekday: number, r: () => number): Array<[number, number, number]> {
  const n = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  if (weekday === 5) return [[13, 14.5, n(14, 24)], [18, 21, n(2, 5)]]; // Jumu'ah spike
  if (weekday === 0 || weekday === 6) return [[12, 14, n(2, 5)], [15, 17, n(1, 3)], [18, 21, n(2, 4)]];
  return [[17, 19, n(0, 2)], [19, 21, n(1, 3)]];
}

export async function seedDemoScans(board: Board): Promise<number> {
  if (!usingSampleData()) return 0;
  const [existing] = await db.select({ id: scansTable.id }).from(scansTable)
    .where(and(eq(scansTable.boardId, board.id), eq(scansTable.isDemo, true))).limit(1);
  if (existing) return 0;

  const screen = await buildScreen(board);
  const shown = [...screen.needs, ...screen.recentlyMet];
  if (!shown.length) return 0;

  const tz = guessTimezone(board.lat, board.lng, board.postalCode);
  const r = rng(board.id);
  const visitors = Array.from({ length: 80 }, (_, i) => `demo${board.id}${i.toString(16).padStart(4, "0")}`.slice(0, 32));
  // Earlier needs in the rotation (urgent, nearly funded) get more scans.
  const weights = shown.map((_, i) => 1 / (1 + i * 0.35));
  const total = weights.reduce((a, b) => a + b, 0);
  const pickNeed = () => {
    let x = r() * total;
    for (let i = 0; i < shown.length; i++) { x -= weights[i]!; if (x <= 0) return shown[i]!; }
    return shown[0]!;
  };

  const now = Date.now();
  const rows: Array<typeof scansTable.$inferInsert> = [];
  for (let back = DAYS - 1; back >= 0; back--) {
    const day = new Date(now - back * 86_400_000 + tzOffsetMs(now, tz));
    const [y, m, d, wd] = [day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), day.getUTCDay()];
    for (const [from, to, count] of slotsFor(wd, r)) {
      for (let k = 0; k < count; k++) {
        const t = from + r() * (to - from);
        const at = zoned(y, m, d, Math.floor(t), Math.floor((t % 1) * 60), tz);
        if (at.getTime() > now) continue;
        const need = pickNeed();
        if (need.metAt && at.getTime() > new Date(need.metAt).getTime()) continue;
        // About a third of scans come from people who have scanned before.
        const visitor = visitors[Math.floor(r() < 0.35 ? r() * 20 : r() * visitors.length)]!;
        rows.push({ boardId: board.id, campaignId: need.id, visitorId: visitor, isDemo: true, createdAt: at });
      }
    }
  }
  if (rows.length) await db.insert(scansTable).values(rows);
  return rows.length;
}

/** Startup: seed every board that has no demo scans yet. */
export async function seedAllDemoScans(): Promise<void> {
  if (!usingSampleData()) return;
  const boards = await db.select().from(boardsTable);
  for (const b of boards) {
    try {
      const n = await seedDemoScans(b);
      if (n) logger.info({ boardId: b.id, scans: n }, "Seeded demo scans");
    } catch (err) {
      logger.error({ err, boardId: b.id }, "Demo scan seeding failed");
    }
  }
}
