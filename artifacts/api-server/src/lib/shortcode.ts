import { randomInt } from "node:crypto";
import { eq, isNull } from "drizzle-orm";
import { db, boardsTable, type Board } from "@workspace/db";

// Words that don't help tell masjids apart.
const STOP = new Set(["MASJID", "MASJED", "MOSQUE", "THE", "OF", "AND", "ISLAMIC", "CENTER", "CENTRE", "SOCIETY", "ASSOCIATION", "COMMUNITY", "AL"]);
// No 0/O/1/I/L so codes are easy to read off a screen and type on a remote.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** "Masjid Al-Noor" -> "ALNOOR", "Dearborn Islamic Center" -> "DEARBORN". */
function baseFromName(name: string): string {
  const words = name.toUpperCase().replace(/[^A-Z\s-]/g, " ").split(/[\s]+/).filter(Boolean);
  // Keep "AL-" joined to the next word (Al-Noor -> ALNOOR).
  const joined = words.map((w) => w.replace(/-/g, "")).filter((w) => !STOP.has(w));
  const core = joined.join("").slice(0, 8);
  return core.length >= 3 ? core : "";
}

function randomCode(): string {
  return Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

async function isFree(code: string): Promise<boolean> {
  const [hit] = await db.select({ id: boardsTable.id }).from(boardsTable).where(eq(boardsTable.shortCode, code));
  return !hit;
}

/** Picks an unused short code: name-based (ALNOOR, ALNOOR2, ...) or 6 random characters. */
export async function newShortCode(masjidName: string): Promise<string> {
  const base = baseFromName(masjidName);
  if (base) {
    if (await isFree(base)) return base;
    for (let n = 2; n < 100; n++) {
      const c = `${base}${n}`;
      if (await isFree(c)) return c;
    }
  }
  for (;;) {
    const c = randomCode();
    if (await isFree(c)) return c;
  }
}

/** Boards created before short codes existed get one on first use. */
export async function ensureShortCode(board: Board): Promise<Board> {
  if (board.shortCode) return board;
  const code = await newShortCode(board.masjidName);
  const [updated] = await db
    .update(boardsTable)
    .set({ shortCode: code })
    .where(eq(boardsTable.id, board.id))
    .returning();
  return updated ?? { ...board, shortCode: code };
}

/** Gives every board without a code one, so /m/:code works for older boards too. Run at startup. */
export async function backfillShortCodes(): Promise<void> {
  const missing = await db.select().from(boardsTable).where(isNull(boardsTable.shortCode));
  for (const b of missing) await ensureShortCode(b);
}
