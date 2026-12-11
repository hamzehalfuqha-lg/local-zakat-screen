import { Router, type IRouter, type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, boardsTable, scansTable } from "@workspace/db";
import { clientIp, createLimiter } from "../lib/security";
import { findCampaign } from "../lib/campaigns";
import { launchGoodActiveCampaigns } from "../lib/campaigns/launchgood";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const REPEAT_WINDOW_MS = 10_000;
const FALLBACK_URL = "https://www.launchgood.com/";
const lastHit = new Map<string, number>();
const COOKIE = "zs_sid";
const COOKIE_RE = /^[a-f0-9]{32}$/;
// Per-IP cap on logged scans. The redirect itself is never blocked.
const scanLogLimit = createLimiter(60, 10 * 60 * 1000);

// Known board IDs, so made-up links don't fill the scans table.
const knownBoards = new Map<string, number>();
async function boardExists(boardId: string): Promise<boolean> {
  const at = knownBoards.get(boardId);
  if (at && Date.now() - at < 10 * 60 * 1000) return true;
  const [b] = await db.select({ id: boardsTable.id }).from(boardsTable).where(eq(boardsTable.id, boardId));
  if (b) knownBoards.set(boardId, Date.now());
  return !!b;
}

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return undefined;
}

/** True if this phone (cookie ID) already hit this board+campaign in the last 10 seconds. */
function isRepeat(key: string, now: number): boolean {
  const prev = lastHit.get(key);
  lastHit.set(key, now);
  if (lastHit.size > 5000) {
    for (const [k, t] of lastHit) if (now - t > REPEAT_WINDOW_MS) lastHit.delete(k);
  }
  return prev != null && now - prev < REPEAT_WINDOW_MS;
}

function withUtm(url: string, boardId: string, src?: string | null): string {
  try {
    const u = new URL(url);
    // Pooled campaigns: the tracking code tells LaunchGood which need the donation is for.
    if (src) u.searchParams.set("src", src);
    u.searchParams.set("utm_source", "masjid_screen");
    u.searchParams.set("utm_medium", "qr");
    u.searchParams.set("utm_campaign", boardId);
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * Anonymous random ID per phone, used to collapse repeat hits within 10 s and
 * to count unique people. Sets the cookie if the phone doesn't have one yet.
 */
export function visitorId(req: Request, res: Response): string {
  const existing = readCookie(req.headers.cookie, COOKIE);
  if (existing && COOKIE_RE.test(existing)) return existing;
  const sid = randomBytes(16).toString("hex");
  res.cookie(COOKIE, sid, { maxAge: 365 * 24 * 3600 * 1000, httpOnly: true, sameSite: "lax", secure: req.secure, path: "/" });
  return sid;
}

/** Fire-and-forget: never awaited, never throws into the request. */
export function logScan(boardId: string, campaignId: string, sid: string, ip: string, campaignKnown: boolean) {
  try {
    if (!campaignKnown) return;
    if (isRepeat(`${sid}|${boardId}|${campaignId}`, Date.now())) return;
    if (!scanLogLimit.take(ip)) return;
    boardExists(boardId)
      .then((ok) => (ok ? db.insert(scansTable).values({ boardId, campaignId, visitorId: sid }) : undefined))
      .catch((err) => logger.error({ err }, "Failed to log scan"));
  } catch (err) {
    logger.error({ err }, "Failed to log scan");
  }
}

/**
 * Tracked campaign link: /s/:boardId/:campaignId redirects to the campaign on
 * LaunchGood with UTM tags. QR codes on screens printed before M5 point here
 * directly and are logged as scans. The "Give on LaunchGood" button on the
 * phone page adds ?from=page: that scan was already logged when the page
 * opened, so it isn't counted twice. If logging fails, the redirect still happens.
 */
router.get("/s/:boardId/:campaignId", async (req, res) => {
  const boardId = String(req.params.boardId);
  const campaignId = String(req.params.campaignId);

  // The target is always a URL from our campaign data, never anything taken from the link.
  let target = FALLBACK_URL;
  let campaignKnown = false;
  let src: string | null = null;
  try {
    // Any campaign still in the data (even if just funded) goes to its own page.
    const campaign = await findCampaign(campaignId);
    if (campaign) {
      target = campaign.url;
      src = campaign.src ?? null;
      campaignKnown = true;
    } else {
      // A venue's own campaign (shown in its own box, not one of the screen's needs).
      const own = launchGoodActiveCampaigns().find((c) => c.id === campaignId);
      if (own) {
        target = own.url;
        campaignKnown = true;
      }
    }
  } catch (err) {
    logger.error({ err }, "Campaign lookup failed during redirect");
  }

  // A scan without the cookie is always counted; it gets a new cookie so the
  // phone's repeat scans match it.
  const sid = visitorId(req, res);
  res.set("Cache-Control", "no-store");
  res.redirect(302, withUtm(target, boardId, src));

  if (req.query.from !== "page") logScan(boardId, campaignId, sid, clientIp(req), campaignKnown);
});

export default router;
