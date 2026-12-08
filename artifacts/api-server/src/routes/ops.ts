import { Router, type IRouter } from "express";
import { count, desc, eq, inArray, max } from "drizzle-orm";
import { db, boardsTable, scansTable, followsTable, outboxTable } from "@workspace/db";
import {
  GetStatsResponse,
  GetOutboxResponse,
  SimulateNeedMetBody,
  SimulateNeedMetResponse,
  ListOpsBoardsResponse,
  ResetAdminLinkParams,
  ResetAdminLinkResponse,
  SetBoardApprovalBody,
  SetBoardApprovalParams,
  SetBoardApprovalResponse,
} from "@workspace/api-zod";
import { findCampaign, getEligibleCampaigns } from "../lib/campaigns";
import { createMetMessages } from "../lib/follows";
import { hashToken, newAdminToken, requireOps } from "../lib/security";
import { shortPlaceName } from "../lib/geocode";

/** Operator-only routes. Every request needs the OPS_PASSWORD secret in x-ops-password. */
const router: IRouter = Router();
router.use("/ops", requireOps);

type BoardRow = typeof boardsTable.$inferSelect;
function opsBoard(b: BoardRow, scans: number) {
  return {
    id: b.id,
    masjidName: b.masjidName,
    placeName: shortPlaceName(b.placeName, b.postalCode),
    shortCode: b.shortCode ?? "",
    layout: b.layout,
    approved: b.approved,
    paused: b.paused,
    lastSeenAt: b.lastSeenAt,
    createdAt: b.createdAt,
    scans,
  };
}

async function scanCounts(): Promise<Map<string, number>> {
  const rows = await db.select({ boardId: scansTable.boardId, n: count() }).from(scansTable).groupBy(scansTable.boardId);
  return new Map(rows.map((r) => [r.boardId, r.n]));
}

router.get("/ops/boards", async (_req, res) => {
  const [boards, counts] = await Promise.all([
    db.select().from(boardsTable).orderBy(desc(boardsTable.createdAt)),
    scanCounts(),
  ]);
  res.json(ListOpsBoardsResponse.parse(boards.map((b) => opsBoard(b, counts.get(b.id) ?? 0))));
});

router.patch("/ops/boards/:boardId", async (req, res) => {
  const { boardId } = SetBoardApprovalParams.parse(req.params);
  const parsed = SetBoardApprovalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "approved must be true or false" });
    return;
  }
  const [b] = await db.update(boardsTable).set({ approved: parsed.data.approved }).where(eq(boardsTable.id, boardId)).returning();
  if (!b) {
    res.status(404).json({ error: "Board not found" });
    return;
  }
  res.json(SetBoardApprovalResponse.parse(opsBoard(b, (await scanCounts()).get(b.id) ?? 0)));
});

router.post("/ops/boards/:boardId/admin-link", async (req, res) => {
  const { boardId } = ResetAdminLinkParams.parse(req.params);
  const adminToken = newAdminToken();
  const [b] = await db.update(boardsTable).set({ adminTokenHash: hashToken(adminToken) }).where(eq(boardsTable.id, boardId)).returning();
  if (!b) {
    res.status(404).json({ error: "Board not found" });
    return;
  }
  res.set("Cache-Control", "no-store");
  res.json(ResetAdminLinkResponse.parse({ adminToken }));
});

router.get("/ops/stats", async (_req, res) => {
  const [perBoard, perNeed, campaigns] = await Promise.all([
    db
      .select({ boardId: scansTable.boardId, scans: count(), lastScanAt: max(scansTable.createdAt) })
      .from(scansTable)
      .groupBy(scansTable.boardId)
      .orderBy(desc(count())),
    db
      .select({ boardId: scansTable.boardId, campaignId: scansTable.campaignId, scans: count() })
      .from(scansTable)
      .groupBy(scansTable.boardId, scansTable.campaignId)
      .orderBy(desc(count())),
    getEligibleCampaigns(),
  ]);

  const ids = perBoard.map((b) => b.boardId);
  const boards = ids.length
    ? await db.select({ id: boardsTable.id, masjidName: boardsTable.masjidName }).from(boardsTable).where(inArray(boardsTable.id, ids))
    : [];
  const names = new Map(boards.map((b) => [b.id, b.masjidName]));
  const titles = new Map(campaigns.map((c) => [c.id, c.title]));

  res.json(
    GetStatsResponse.parse({
      totalScans: perBoard.reduce((s, b) => s + b.scans, 0),
      boards: perBoard.map((b) => ({ ...b, masjidName: names.get(b.boardId) ?? "Unknown board" })),
      needs: perNeed.map((n) => ({
        ...n,
        masjidName: names.get(n.boardId) ?? "Unknown board",
        title: titles.get(n.campaignId) ?? n.campaignId,
      })),
    }),
  );
});

// Numbers are never returned: only message text, status and counts.
router.get("/ops/outbox", async (_req, res) => {
  const [messages, follows, campaigns] = await Promise.all([
    db
      .select({
        id: outboxTable.id,
        masjidName: boardsTable.masjidName,
        campaignId: outboxTable.campaignId,
        body: outboxTable.body,
        status: outboxTable.status,
        statusDetail: outboxTable.statusDetail,
        simulated: outboxTable.simulated,
        createdAt: outboxTable.createdAt,
      })
      .from(outboxTable)
      .innerJoin(boardsTable, eq(boardsTable.id, outboxTable.boardId))
      .orderBy(desc(outboxTable.createdAt))
      .limit(100),
    db
      .select({ campaignId: followsTable.campaignId, followers: count(followsTable.id), messaged: count(outboxTable.id) })
      .from(followsTable)
      .leftJoin(outboxTable, eq(outboxTable.followId, followsTable.id))
      .groupBy(followsTable.campaignId),
    getEligibleCampaigns(),
  ]);
  const byId = new Map(campaigns.map((c) => [c.id, c]));
  res.json(
    GetOutboxResponse.parse({
      messages,
      followedNeeds: follows.map((f) => {
        const c = byId.get(f.campaignId);
        return {
          campaignId: f.campaignId,
          title: c?.title ?? f.campaignId,
          percentFunded: c && c.goal > 0 ? Math.round((c.raised / c.goal) * 1000) / 10 : 0,
          followers: f.followers,
          pending: f.followers - f.messaged,
        };
      }),
    }),
  );
});

router.post("/ops/follows/simulate-met", async (req, res) => {
  const parsed = SimulateNeedMetBody.safeParse(req.body);
  const campaign = parsed.success ? await findCampaign(parsed.data.campaignId) : undefined;
  if (!campaign) {
    res.status(404).json({ error: "Need not found" });
    return;
  }
  res.json(SimulateNeedMetResponse.parse({ created: await createMetMessages(campaign, true) }));
});

export default router;
