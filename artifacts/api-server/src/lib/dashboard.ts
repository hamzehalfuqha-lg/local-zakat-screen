import { sql } from "drizzle-orm";
import { db, type Board } from "@workspace/db";
import { buildScreen, presentBoard } from "./screen";
import { guessTimezone } from "./timezone";

/** The TV pings every 5 minutes; allow two missed pings before calling it offline. */
const ONLINE_WINDOW_MS = 12 * 60 * 1000;
const DAYS = 28;

type Row = Record<string, unknown>;
const rows = async (q: ReturnType<typeof sql>) => (await db.execute(q)).rows as Row[];

/** Everything the private masjid dashboard shows, for one board only. */
export async function buildDashboard(board: Board) {
  const tz = guessTimezone(board.lat, board.lng, board.postalCode);
  const screen = await buildScreen(board);

  const [daily, busiest, month, perNeed, demo, followers] = await Promise.all([
    rows(sql`
      SELECT to_char(created_at AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS d, count(*)::int AS n
      FROM scans WHERE board_id = ${board.id} AND created_at >= now() - interval '28 days'
      GROUP BY 1`),
    rows(sql`
      SELECT extract(dow FROM created_at AT TIME ZONE ${tz})::int AS wd,
             extract(hour FROM created_at AT TIME ZONE ${tz})::int AS h, count(*)::int AS n
      FROM scans WHERE board_id = ${board.id} AND created_at >= now() - interval '28 days'
      GROUP BY 1, 2`),
    rows(sql`
      SELECT count(*)::int AS scans,
             count(DISTINCT coalesce(visitor_id, id::text))::int AS people
      FROM scans
      WHERE board_id = ${board.id}
        AND created_at >= (date_trunc('month', now() AT TIME ZONE ${tz}) AT TIME ZONE ${tz})`),
    rows(sql`SELECT campaign_id AS c, count(*)::int AS n FROM scans WHERE board_id = ${board.id} GROUP BY 1`),
    rows(sql`SELECT exists(SELECT 1 FROM scans WHERE board_id = ${board.id} AND is_demo) AS demo`),
    // Count only; numbers never leave the server.
    rows(sql`SELECT count(DISTINCT phone)::int AS n FROM follows WHERE board_id = ${board.id}`),
  ]);

  // Last 28 local days, oldest first, zero-filled.
  const byDay = new Map(daily.map((r) => [String(r.d), Number(r.n)]));
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = fmt.format(new Date(Date.now() - (DAYS - 1 - i) * 86_400_000));
    return { date, scans: byDay.get(date) ?? 0 };
  });

  const scansByNeed = new Map(perNeed.map((r) => [String(r.c), Number(r.n)]));
  const shown = [
    ...screen.needs.map((n) => ({ n, status: "open" as const })),
    ...screen.recentlyMet.map((n) => ({ n, status: "met" as const })),
  ];
  const needs = shown.map(({ n, status }) => ({
    id: n.id,
    sentence: n.sentence,
    neighbourhood: n.neighbourhood,
    status,
    scans: scansByNeed.get(n.id) ?? 0,
    percentFunded: n.percentFunded,
    raised: n.raised,
    goal: n.goal,
    currency: n.currency,
    metAt: n.metAt,
  }));

  // "Raised for needs shown on your screen": total raised for those needs, in the majority currency.
  const currency = screen.totals.currency;
  const inCurrency = needs.filter((n) => n.currency === currency);

  const lastSeenAt = board.lastSeenAt;
  return {
    board: presentBoard(board),
    timezone: tz,
    hasDemoData: Boolean(demo[0]?.demo),
    lastSeenAt,
    online: !!lastSeenAt && Date.now() - lastSeenAt.getTime() < ONLINE_WINDOW_MS,
    stats: {
      metOnScreen: needs.filter((n) => n.status === "met" && n.scans > 0).length,
      metThisMonth: screen.metThisMonth,
      scansThisMonth: Number(month[0]?.scans ?? 0),
      uniquePeopleThisMonth: Number(month[0]?.people ?? 0),
      openNeeds: screen.needs.length,
    },
    daily: days,
    busiest: busiest.map((r) => ({ weekday: Number(r.wd), hour: Number(r.h), scans: Number(r.n) })),
    needs,
    raised: {
      currency,
      amount: inCurrency.reduce((s, n) => s + n.raised, 0),
      needCount: inCurrency.length,
    },
    followers: Number(followers[0]?.n ?? 0),
    generatedAt: new Date(),
  };
}
