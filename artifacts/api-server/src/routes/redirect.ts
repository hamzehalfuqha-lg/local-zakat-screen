import { Router, type IRouter } from "express";
import { createHash, randomBytes } from "node:crypto";
import { db, scansTable } from "@workspace/db";
import { findCampaign } from "../lib/campaigns";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const REPEAT_WINDOW_MS = 10_000;
const FALLBACK_URL = "https://www.launchgood.com/";
const lastHit = new Map<string, number>();
const COOKIE = "zs_sid";
const COOKIE_RE = /^[a-f0-9]{32}$/;

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return undefined;
}

/** True if this device already hit this board+campaign in the last 10 seconds. */
function isRepeat(key: string, now: number): boolean {
  const prev = lastHit.get(key);
  lastHit.set(key, now);
  if (lastHit.size > 5000) {
    for (const [k, t] of lastHit) if (now - t > REPEAT_WINDOW_MS) lastHit.delete(k);
  }
  return prev != null && now - prev < REPEAT_WINDOW_MS;
}

function withUtm(url: string, boardId: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "masjid_screen");
    u.searchParams.set("utm_medium", "qr");
    u.searchParams.set("utm_campaign", boardId);
    return u.toString();
  } catch {
    return url;
  }
}

/** Fire-and-forget: never awaited, never throws into the request. */
function logScan(boardId: string, campaignId: string, devices: string[]) {
  try {
    const now = Date.now();
    // Record every key (no short-circuit), then skip if any was seen in the window.
    const repeats = devices.map((d) => isRepeat(`${d}|${boardId}|${campaignId}`, now));
    if (repeats.some(Boolean)) return;
    db.insert(scansTable)
      .values({ boardId: boardId.slice(0, 32), campaignId: campaignId.slice(0, 64) })
      .catch((err) => logger.error({ err }, "Failed to log scan"));
  } catch (err) {
    logger.error({ err }, "Failed to log scan");
  }
}

/**
 * QR target: /s/:boardId/:campaignId. Logs the scan and immediately
 * redirects to the campaign on LaunchGood with UTM tags. If logging fails,
 * the redirect still happens.
 */
router.get("/s/:boardId/:campaignId", async (req, res) => {
  const boardId = String(req.params.boardId);
  const campaignId = String(req.params.campaignId);

  let target = FALLBACK_URL;
  try {
    // Any campaign still in the data (even if just funded) goes to its own page.
    const campaign = await findCampaign(campaignId);
    if (campaign) target = campaign.url;
  } catch (err) {
    logger.error({ err }, "Campaign lookup failed during redirect");
  }

  // Anonymous random ID per phone, used only to collapse repeat hits within 10 s.
  // Falls back to IP + browser only when the phone sent no cookie.
  const existing = readCookie(req.headers.cookie, COOKIE);
  const hasCookie = !!existing && COOKIE_RE.test(existing);
  const sid = hasCookie ? existing! : randomBytes(16).toString("hex");
  // With a cookie: de-duplicate by cookie only. Without one: by IP + browser, and
  // also remember the new cookie so the phone's next hit (with cookie) matches.
  const devices = hasCookie
    ? [`c:${sid}`]
    : [`ip:${createHash("sha256").update(`${req.ip}|${req.get("user-agent") ?? ""}`).digest("hex").slice(0, 16)}`, `c:${sid}`];

  res.set("Cache-Control", "no-store");
  if (!hasCookie) {
    res.cookie(COOKIE, sid, { maxAge: 365 * 24 * 3600 * 1000, httpOnly: true, sameSite: "lax", secure: req.secure, path: "/s" });
  }
  res.redirect(302, withUtm(target, boardId));

  logScan(boardId, campaignId, devices);
});

export default router;
