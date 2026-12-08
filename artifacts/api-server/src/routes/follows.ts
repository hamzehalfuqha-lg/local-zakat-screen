import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, boardsTable, followsTable } from "@workspace/db";
import {
  FollowNeedBody,
  FollowNeedResponse,
  GetNeedPageParams,
  GetNeedPageResponse,
  LogScanBody,
  LogScanResponse,
  RemoveFollowBody,
  RemoveFollowResponse,
} from "@workspace/api-zod";
import { buildScreen } from "../lib/screen";
import { findCampaign } from "../lib/campaigns";
import { clientIp, createLimiter } from "../lib/security";
import { CONSENT_TEXT, normalisePhone, removeToken, verifyRemoveToken } from "../lib/follows";
import { logScan, visitorId } from "./redirect";

const router: IRouter = Router();

const followLimit = createLimiter(10, 60 * 60 * 1000);
const removeLimit = createLimiter(30, 15 * 60 * 1000);

/** The need as shown from this board (open or recently met), or undefined. */
async function needOnBoard(boardId: string, campaignId: string) {
  const [board] = await db.select().from(boardsTable).where(eq(boardsTable.id, boardId));
  if (!board) return undefined;
  const screen = await buildScreen(board);
  const open = screen.needs.find((n) => n.id === campaignId);
  if (open) return { screen, need: open, status: "open" as const };
  const met = screen.recentlyMet.find((n) => n.id === campaignId);
  if (met) return { screen, need: met, status: "met" as const };
  return undefined;
}

router.get("/boards/:boardId/needs/:campaignId", async (req, res) => {
  const { boardId, campaignId } = GetNeedPageParams.parse(req.params);
  const found = await needOnBoard(boardId, campaignId);
  if (!found) {
    res.status(404).json({ error: "This need is no longer listed near this masjid." });
    return;
  }
  res.json(GetNeedPageResponse.parse({ board: found.screen.board, need: found.need, status: found.status, consentText: CONSENT_TEXT }));
});

router.post("/scans", async (req, res) => {
  const parsed = LogScanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid scan" });
    return;
  }
  const { boardId, campaignId } = parsed.data;
  const sid = visitorId(req, res);
  const known = !!(await findCampaign(campaignId).catch(() => undefined));
  logScan(boardId, campaignId, sid, clientIp(req), known);
  res.json(LogScanResponse.parse({ ok: true }));
});

router.post("/follows", async (req, res) => {
  const parsed = FollowNeedBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Please check the form." });
    return;
  }
  const { boardId, campaignId, phone: rawPhone, consent } = parsed.data;
  if (!consent) {
    res.status(422).json({ error: "Please tick the box to agree to one message." });
    return;
  }
  const phone = normalisePhone(rawPhone);
  if (!phone) {
    res.status(422).json({ error: "Please enter a mobile number, e.g. 416 555 0123, or +44 7700 900123 outside North America." });
    return;
  }
  if (!followLimit.take(clientIp(req))) {
    res.status(429).json({ error: "Too many requests. Please try again later." });
    return;
  }
  const found = await needOnBoard(boardId, campaignId);
  if (!found) {
    res.status(404).json({ error: "This need is no longer listed near this masjid." });
    return;
  }
  if (found.status === "met") {
    res.status(422).json({ error: "Alhamdulillah, this need has already been met." });
    return;
  }
  // Following the same need twice from the same number keeps one record.
  const [row] = await db
    .insert(followsTable)
    .values({ phone, boardId, campaignId, consentText: CONSENT_TEXT })
    .onConflictDoUpdate({
      target: [followsTable.phone, followsTable.boardId, followsTable.campaignId],
      set: { consentText: CONSENT_TEXT, createdAt: new Date() },
    })
    .returning({ id: followsTable.id });
  res.set("Cache-Control", "no-store");
  res.status(201).json(FollowNeedResponse.parse({ removeToken: removeToken(row!.id) }));
});

router.post("/follows/remove", async (req, res) => {
  const parsed = RemoveFollowBody.safeParse(req.body);
  const id = parsed.success ? verifyRemoveToken(parsed.data.token) : null;
  if (id == null) {
    if (!removeLimit.take(clientIp(req))) {
      res.status(429).json({ error: "Too many attempts. Please wait 15 minutes." });
      return;
    }
    res.status(400).json({ error: "This link isn't valid. Please use the link from your message." });
    return;
  }
  // Deletes the number; any message for it is deleted with it.
  await db.delete(followsTable).where(eq(followsTable.id, id));
  res.json(RemoveFollowResponse.parse({ ok: true }));
});

export default router;
