import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, boardsTable } from "@workspace/db";
import {
  GetAdminDashboardParams,
  GetAdminDashboardResponse,
  UpdateBoardSettingsBody,
  UpdateBoardSettingsParams,
  UpdateBoardSettingsResponse,
} from "@workspace/api-zod";
import { ADMIN_TOKEN_RE, checkMasjidName, clientIp, createLimiter, hashToken } from "../lib/security";
import { buildDashboard } from "../lib/dashboard";
import { geocodePostalCode, normalisePostalCode } from "../lib/geocode";
import { invalidateBoardScreen, presentBoard } from "../lib/screen";
import { ensureShortCode } from "../lib/shortcode";
import { DEMO_TOUR } from "@workspace/content";

const router: IRouter = Router();

// Slow down anyone guessing admin links (they're 256-bit, but still).
const badTokenLimit = createLimiter(30, 15 * 60 * 1000);

async function boardForToken(token: string) {
  if (!ADMIN_TOKEN_RE.test(token)) return undefined;
  const [board] = await db.select().from(boardsTable).where(eq(boardsTable.adminTokenHash, hashToken(token)));
  return board;
}

/**
 * Public demo tour: the demo masjid's dashboard, read-only. Only boards flagged
 * is_demo are reachable here, so no real masjid's numbers are ever exposed.
 */
router.get("/demo/dashboard", async (_req, res) => {
  const [board] = await db.select().from(boardsTable).where(eq(boardsTable.id, DEMO_TOUR.boardId));
  if (!board || !board.isDemo) {
    res.status(404).json({ error: "The demo masjid isn't available right now." });
    return;
  }
  res.set("Cache-Control", "no-store");
  res.json(GetAdminDashboardResponse.parse(await buildDashboard(await ensureShortCode(board))));
});

router.get("/admin/:token", async (req, res) => {
  const { token } = GetAdminDashboardParams.parse(req.params);
  const board = await boardForToken(token);
  if (!board) {
    if (!badTokenLimit.take(clientIp(req))) {
      res.status(429).json({ error: "Too many attempts. Please wait 15 minutes." });
      return;
    }
    res.status(404).json({ error: "This admin link isn't valid. It may have been replaced." });
    return;
  }
  res.set("Cache-Control", "no-store");
  res.json(GetAdminDashboardResponse.parse(await buildDashboard(await ensureShortCode(board))));
});

router.patch("/admin/:token", async (req, res) => {
  const { token } = UpdateBoardSettingsParams.parse(req.params);
  const board = await boardForToken(token);
  if (!board) {
    res.status(404).json({ error: "This admin link isn't valid. It may have been replaced." });
    return;
  }
  const parsed = UpdateBoardSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Please check the settings." });
    return;
  }
  const input = parsed.data;
  const update: Partial<typeof boardsTable.$inferInsert> = {};

  if (input.masjidName !== undefined) {
    const err = checkMasjidName(input.masjidName);
    if (err) {
      res.status(422).json({ error: err });
      return;
    }
    update.masjidName = input.masjidName.trim();
  }
  if (input.postalCode !== undefined) {
    const postalCode = normalisePostalCode(input.postalCode);
    if (postalCode !== board.postalCode) {
      let point;
      try {
        point = await geocodePostalCode(postalCode);
      } catch (err) {
        req.log.error({ err }, "Geocoding service error");
        res.status(502).json({ error: "The location service is busy. Please try again in a moment." });
        return;
      }
      if (!point) {
        res.status(422).json({ error: `We couldn't find "${postalCode}". Enter a Canadian postal code or a US ZIP code.` });
        return;
      }
      Object.assign(update, { postalCode, lat: point.lat, lng: point.lng, placeName: point.placeName });
    }
  }
  if (input.radiusKm !== undefined) update.radiusKm = input.radiusKm;
  if (input.layout !== undefined) update.layout = input.layout;
  if (input.paused !== undefined) update.paused = input.paused;

  const [updated] = Object.keys(update).length
    ? await db.update(boardsTable).set(update).where(eq(boardsTable.id, board.id)).returning()
    : [board];
  invalidateBoardScreen(board.id);
  res.json(UpdateBoardSettingsResponse.parse(presentBoard(updated!)));
});

export default router;
