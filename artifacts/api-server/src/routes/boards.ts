import { Router, type IRouter } from "express";
import { SETUP } from "@workspace/content";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, boardsTable } from "@workspace/db";
import {
  CreateBoardBody,
  CreateBoardResponse,
  SendHeartbeatParams,
  SendHeartbeatResponse,
  GetBoardParams,
  GetBoardResponse,
  GetBoardScreenParams,
  GetBoardByCodeParams,
  GetBoardByCodeResponse,
  GetBoardScreenResponse,
  GetScreenPreviewQueryParams,
  GetScreenPreviewResponse,
} from "@workspace/api-zod";
import { geocodePostalCode, normalisePostalCode } from "../lib/geocode";
import { buildPreview, buildScreen, presentBoard } from "../lib/screen";
import { ensureShortCode, newShortCode } from "../lib/shortcode";
import { checkMasjidName, clientIp, createLimiter, hashToken, newAdminToken } from "../lib/security";
import { seedDemoScans } from "../lib/demo-scans";
import { logger } from "../lib/logger";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

// At most 10 new boards per hour from one IP address.
const createLimit = createLimiter(10, 60 * 60 * 1000);
// Heartbeats: one TV sends 1 per 5 minutes; allow plenty of headroom for several TVs on one network.
const heartbeatLimit = createLimiter(120, 60 * 60 * 1000);

// URL-safe, unambiguous board IDs (no 0/O/1/l).
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
function newBoardId(): string {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

router.post("/boards", async (req, res) => {
  const parsed = CreateBoardBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please check the form fields." });
    return;
  }
  const input = parsed.data;
  const nameError = checkMasjidName(input.masjidName);
  if (nameError) {
    res.status(422).json({ error: nameError });
    return;
  }
  if (!createLimit.take(clientIp(req))) {
    res.status(429).json({ error: "Too many screens created from this network. Please try again in an hour." });
    return;
  }
  const postalCode = normalisePostalCode(input.postalCode);

  let point;
  try {
    point = await geocodePostalCode(postalCode);
  } catch (err) {
    req.log.error({ err }, "Geocoding service error");
    res.status(502).json({ error: "The location service is busy. Please try again in a moment." });
    return;
  }
  if (!point) {
    res.status(422).json({
      error: SETUP.postcodeError,
    });
    return;
  }

  const adminToken = newAdminToken();
  const [board] = await db
    .insert(boardsTable)
    .values({
      id: newBoardId(),
      adminTokenHash: hashToken(adminToken),
      masjidName: input.masjidName.trim(),
      postalCode,
      radiusKm: input.radiusKm,
      layout: input.layout,
      lat: point.lat,
      lng: point.lng,
      placeName: point.placeName,
      shortCode: await newShortCode(input.masjidName.trim()),
    })
    .returning();

  // The admin token is returned exactly once; only its hash is stored.
  res.status(201).json(CreateBoardResponse.parse({ board: presentBoard(board!), adminToken }));
  seedDemoScans(board!).catch((err) => logger.error({ err }, "Demo scan seeding failed"));
});

router.get("/boards/by-code/:code", async (req, res) => {
  const { code } = GetBoardByCodeParams.parse(req.params);
  const [board] = await db
    .select()
    .from(boardsTable)
    .where(sql`upper(${boardsTable.shortCode}) = ${code.trim().toUpperCase()}`);
  if (!board) {
    res.status(404).json({ error: "No screen with that code" });
    return;
  }
  res.json(GetBoardByCodeResponse.parse(presentBoard(board)));
});

router.get("/boards/:boardId", async (req, res) => {
  const { boardId } = GetBoardParams.parse(req.params);
  const [board] = await db.select().from(boardsTable).where(eq(boardsTable.id, boardId));
  if (!board) {
    res.status(404).json({ error: "Board not found" });
    return;
  }
  res.json(GetBoardResponse.parse(presentBoard(await ensureShortCode(board))));
});

router.get("/boards/:boardId/screen", async (req, res) => {
  const { boardId } = GetBoardScreenParams.parse(req.params);
  const [board] = await db.select().from(boardsTable).where(eq(boardsTable.id, boardId));
  if (!board) {
    res.status(404).json({ error: "Board not found" });
    return;
  }
  res.json(GetBoardScreenResponse.parse(await buildScreen(await ensureShortCode(board))));
});

// Setup step 2: show the needs near a postcode before anything is saved.
const previewLimit = createLimiter(60, 10 * 60 * 1000);
router.get("/preview", async (req, res) => {
  const parsed = GetScreenPreviewQueryParams.safeParse(req.query);
  if (!parsed.success || parsed.data.postalCode.trim().length < 3) {
    res.status(422).json({ error: SETUP.postcodeError });
    return;
  }
  if (!previewLimit.take(clientIp(req))) {
    res.status(429).json({ error: "Too many requests. Please try again in a few minutes." });
    return;
  }
  const postalCode = normalisePostalCode(parsed.data.postalCode);
  let point;
  try {
    point = await geocodePostalCode(postalCode);
  } catch (err) {
    req.log.error({ err }, "Geocoding service error");
    res.status(502).json({ error: "The location service is busy. Please try again in a moment." });
    return;
  }
  if (!point) {
    res.status(422).json({ error: SETUP.postcodeError });
    return;
  }
  res.json(GetScreenPreviewResponse.parse(await buildPreview(postalCode, point, SETUP.defaultRadiusKm)));
});

router.post("/boards/:boardId/heartbeat", async (req, res) => {
  const { boardId } = SendHeartbeatParams.parse(req.params);
  if (!heartbeatLimit.take(clientIp(req))) {
    res.status(429).json({ error: "Too many requests" });
    return;
  }
  await db.update(boardsTable).set({ lastSeenAt: new Date() }).where(eq(boardsTable.id, boardId));
  res.json(SendHeartbeatResponse.parse({ ok: true }));
});

export default router;
