import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, boardsTable, followsTable, outboxTable } from "@workspace/db";
import { getEligibleCampaigns, type RawCampaign } from "./campaigns";
import { formatMoney, metSentence } from "./screen";
import { sendMessage } from "./notify/send";
import { logger } from "./logger";
import { metMessage, NEED_PAGE } from "@workspace/content";

export const CONSENT_TEXT = NEED_PAGE.consent;

/**
 * Normalises a mobile number to +<digits>. 10-digit numbers (or 11 starting
 * with 1) are treated as US/Canada. Returns null if it doesn't look like a number.
 */
export function normalisePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^[+\d(][\d\s().-]*$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10 && /^[2-9]/.test(digits)) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

// ---------- "Remove my number" links ----------
// The token is <followId>-<signature>, so nothing extra is stored.

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is required to sign remove-my-number links");
  return s;
}

function sign(id: number): string {
  return createHmac("sha256", secret()).update(`follow:${id}`).digest("base64url").slice(0, 16);
}

export function removeToken(followId: number): string {
  return `${followId}-${sign(followId)}`;
}

/** Returns the follow ID if the token is genuine, otherwise null. */
export function verifyRemoveToken(token: string): number | null {
  const m = /^(\d{1,10})-([A-Za-z0-9_-]{16})$/.exec(token);
  if (!m) return null;
  const id = Number(m[1]);
  const a = Buffer.from(sign(id));
  const b = Buffer.from(m[2]!);
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

/**
 * Public address of the app for links inside messages. Set PUBLIC_APP_URL in
 * production; in development the Replit dev domain is used.
 */
export function publicBaseUrl(): string {
  const configured = process.env.PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  if (process.env.REPLIT_DEV_DOMAIN) return `https://${process.env.REPLIT_DEV_DOMAIN}`;
  throw new Error("PUBLIC_APP_URL is not set, so message links can't be built");
}

export function removeUrl(followId: number): string {
  return `${publicBaseUrl()}/remove/${removeToken(followId)}`;
}

// ---------- need-met messages ----------

export function buildMetMessage(masjidName: string, sentence: string, c: Pick<RawCampaign, "raised" | "currency" | "donor_count">, followId: number): string {
  return metMessage({ masjidName, sentence, people: c.donor_count, raised: formatMoney(c.raised, c.currency), removeUrl: removeUrl(followId) });
}

/**
 * Creates (and tries to send) one message per follower of a need that has
 * reached 100%. Followers who already have a message are skipped, so this is
 * safe to run repeatedly. `simulate` treats the need as fully funded (demo).
 */
export async function createMetMessages(campaign: RawCampaign, simulate = false): Promise<number> {
  const c = simulate ? { ...campaign, raised: Math.max(campaign.raised, campaign.goal) } : campaign;
  const pending = await db
    .select({ follow: followsTable, board: boardsTable })
    .from(followsTable)
    .innerJoin(boardsTable, eq(boardsTable.id, followsTable.boardId))
    .leftJoin(outboxTable, eq(outboxTable.followId, followsTable.id))
    .where(and(eq(followsTable.campaignId, c.id), isNull(outboxTable.id)));

  let created = 0;
  for (const { follow, board } of pending) {
    const body = buildMetMessage(board.masjidName, metSentence(board, c), c, follow.id);
    const [row] = await db
      .insert(outboxTable)
      .values({ followId: follow.id, boardId: board.id, campaignId: c.id, body, status: "not_sent", simulated: simulate })
      .onConflictDoNothing()
      .returning();
    if (!row) continue;
    created++;
    try {
      const result = await sendMessage({ to: follow.phone, body });
      await db
        .update(outboxTable)
        .set({
          status: result.status,
          statusDetail: result.status === "sent" ? result.providerId : result.detail,
          sentAt: result.status === "sent" ? new Date() : null,
        })
        .where(eq(outboxTable.id, row.id));
    } catch (err) {
      logger.error({ err, outboxId: row.id }, "Sending need-met message failed");
      await db.update(outboxTable).set({ status: "failed", statusDetail: "Send error" }).where(eq(outboxTable.id, row.id));
    }
  }
  return created;
}

/** Looks for followed needs that have reached 100% and creates their messages. */
export async function checkFollowedNeeds(): Promise<void> {
  const followed = await db.selectDistinct({ campaignId: followsTable.campaignId }).from(followsTable);
  if (!followed.length) return;
  const ids = new Set(followed.map((f) => f.campaignId));
  const campaigns = await getEligibleCampaigns();
  for (const c of campaigns) {
    if (!ids.has(c.id) || c.goal <= 0 || c.raised < c.goal) continue;
    const n = await createMetMessages(c);
    if (n) logger.info({ campaignId: c.id, messages: n }, "Need met: messages created");
  }
}

export function startFollowChecker(): void {
  const run = () => checkFollowedNeeds().catch((err) => logger.error({ err }, "Followed-need check failed"));
  run();
  setInterval(run, 60_000);
}


