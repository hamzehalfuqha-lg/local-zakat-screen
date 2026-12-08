import { Router, type IRouter } from "express";
import { createHash } from "node:crypto";
import { db, scansTable } from "@workspace/db";
import { getEligibleCampaigns } from "../lib/campaigns";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const REPEAT_WINDOW_MS = 10_000;
const FALLBACK_URL = "https://www.launchgood.com/";
const lastHit = new Map<string, number>();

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
function logScan(boardId: string, campaignId: string, device: string) {
  try {
    if (isRepeat(`${device}|${boardId}|${campaignId}`, Date.now())) return;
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
    const campaign = (await getEligibleCampaigns()).find((c) => c.id === campaignId);
    if (campaign) target = campaign.url;
  } catch (err) {
    logger.error({ err }, "Campaign lookup failed during redirect");
  }

  res.set("Cache-Control", "no-store");
  res.redirect(302, withUtm(target, boardId));

  const device = createHash("sha256")
    .update(`${req.ip}|${req.get("user-agent") ?? ""}`)
    .digest("hex")
    .slice(0, 16);
  logScan(boardId, campaignId, device);
});

export default router;
