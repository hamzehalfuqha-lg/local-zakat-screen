import { Router, type IRouter } from "express";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, boardsTable } from "@workspace/db";
import {
  CreateBoardBody,
  CreateBoardResponse,
  GetBoardParams,
  GetBoardResponse,
  GetBoardScreenParams,
  GetBoardScreenResponse,
} from "@workspace/api-zod";
import { geocodePostalCode, normalisePostalCode } from "../lib/geocode";
import { buildScreen, presentBoard } from "../lib/screen";

const router: IRouter = Router();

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
      error: `We couldn't find "${postalCode}". Enter a Canadian postal code (e.g. M5V 2T6) or a US ZIP code (e.g. 48126).`,
    });
    return;
  }

  const [board] = await db
    .insert(boardsTable)
    .values({
      id: newBoardId(),
      masjidName: input.masjidName.trim(),
      postalCode,
      radiusKm: input.radiusKm,
      layout: input.layout,
      lat: point.lat,
      lng: point.lng,
      placeName: point.placeName,
    })
    .returning();

  res.status(201).json(CreateBoardResponse.parse(presentBoard(board)));
});

router.get("/boards/:boardId", async (req, res) => {
  const { boardId } = GetBoardParams.parse(req.params);
  const [board] = await db.select().from(boardsTable).where(eq(boardsTable.id, boardId));
  if (!board) {
    res.status(404).json({ error: "Board not found" });
    return;
  }
  res.json(GetBoardResponse.parse(presentBoard(board)));
});

router.get("/boards/:boardId/screen", async (req, res) => {
  const { boardId } = GetBoardScreenParams.parse(req.params);
  const [board] = await db.select().from(boardsTable).where(eq(boardsTable.id, boardId));
  if (!board) {
    res.status(404).json({ error: "Board not found" });
    return;
  }
  res.json(GetBoardScreenResponse.parse(await buildScreen(board)));
});

export default router;
