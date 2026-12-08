import { Router, type IRouter } from "express";
import { count, desc, inArray, max } from "drizzle-orm";
import { db, boardsTable, scansTable } from "@workspace/db";
import { GetStatsResponse } from "@workspace/api-zod";
import { getEligibleCampaigns } from "../lib/campaigns";

const router: IRouter = Router();

router.get("/stats", async (_req, res) => {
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

export default router;
