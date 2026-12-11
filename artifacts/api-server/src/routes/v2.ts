import { Router, type IRouter, type Request } from "express";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, boardsTable, type Board } from "@workspace/db";
import {
  GetLocalScreenQueryParams,
  GetLocalScreenResponse,
  SaveScreenBody,
  SaveScreenResponse,
  GetSavedScreenParams,
  GetSavedScreenResponse,
  UpdateScreenFiltersBody,
  UpdateScreenFiltersParams,
  UpdateScreenFiltersResponse,
  CheckHostCampaignQueryParams,
  CheckHostCampaignResponse,
} from "@workspace/api-zod";
import { applyScreenFilters, BROAD_FILTERS } from "@workspace/content";
import { geocodeNear } from "../lib/geocode";
import { locateIp } from "../lib/ip-location";
import { findMasjids } from "../lib/masjids";
import { BrandError, readSiteBrand } from "../lib/brand";
import { getEligibleCampaigns } from "../lib/campaigns";
import { launchGoodStats } from "../lib/campaigns/launchgood";
import { checkHostLink, findHostCampaign } from "../lib/host-campaign";
import { buildLocalScreen, type ScreenLocation } from "../lib/screen-v2";
import { newShortCode } from "../lib/shortcode";
import { checkMasjidName, clientIp, createLimiter, hashToken, newAdminToken } from "../lib/security";

/**
 * v2 preview of the zero-setup screen (web app at /v2). Additive only: the
 * current app's routes are untouched. Saved v2 screens are rows in the same
 * boards table, so the QR redirect, scan logging and admin dashboard work as before.
 */
const router: IRouter = Router();

const saveLimit = createLimiter(10, 60 * 60 * 1000);
const DEFAULT_RADIUS_KM = 25;

const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
function newBoardId(): string {
  return Array.from(randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** coerce.boolean() treats "false" as true, so read the flag by hand. Default: zakat needs only. */
function zakatOnlyFrom(req: Request): boolean {
  const v = String(req.query.zakatOnly ?? "").toLowerCase();
  return !(v === "false" || v === "0" || v === "no");
}

router.get("/v2/screen", async (req, res) => {
  const parsed = GetLocalScreenQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid screen settings" });
    return;
  }
  const near = parsed.data.near?.trim() || null;
  const radiusKm = parsed.data.radiusKm ?? DEFAULT_RADIUS_KM;

  let point: { lat: number; lng: number } | null = null;
  let location: ScreenLocation = { source: "none", label: null, query: near };
  let notFound = false;
  if (near) {
    try {
      const found = await geocodeNear(near);
      if (found) {
        point = found;
        location = { source: "near", label: found.label, query: near };
      } else notFound = true;
    } catch (err) {
      req.log.warn({ err }, "Area lookup failed");
      notFound = true;
    }
  } else {
    const found = await locateIp(clientIp(req));
    if (found) {
      point = found;
      location = { source: "ip", label: found.label, query: null };
    }
  }

  const payload = await buildLocalScreen({
    point, location, notFound, radiusKm, zakatOnly: zakatOnlyFrom(req),
    place: parsed.data.place?.trim() || null,
    site: parsed.data.site?.trim() || null,
    hostChoice: parsed.data.hostCampaign?.trim() || null,
  });
  res.set("Cache-Control", "no-store");
  res.json(GetLocalScreenResponse.parse(payload));
});

router.get("/v2/campaign-stats", async (_req, res) => {
  const eligible = await getEligibleCampaigns();
  const lg = launchGoodStats();
  res.set("Cache-Control", "no-store");
  res.json(lg ? { source: "launchgood", ...lg } : { source: "other", pulled: eligible.length, active: eligible.length, zakat: eligible.length, local: eligible.length, shown: eligible.length, shownZakat: eligible.length, updatedAt: null });
});

const masjidLimit = createLimiter(60, 10 * 60 * 1000);
const brandLimit = createLimiter(30, 10 * 60 * 1000);

/** Checks a pasted LaunchGood link before the venue saves it as its own campaign. */
router.get("/v2/host-campaign/check", async (req, res) => {
  const parsed = CheckHostCampaignQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Paste a LaunchGood campaign link" });
    return;
  }
  const { link, place, near, site } = parsed.data;
  let point: { lat: number; lng: number } | null = null;
  let areaLabel: string | null = null;
  if (near?.trim()) {
    const found = await geocodeNear(near.trim()).catch(() => null);
    if (found) { point = found; areaLabel = found.label.split(",")[0] ?? found.label; }
  }
  const r = checkHostLink(link, { point, place: place?.trim() || null, site: site?.trim() || null, areaLabel });
  res.set("Cache-Control", "no-store");
  if (!r) {
    res.json(CheckHostCampaignResponse.parse({ ok: false, reason: "not_loaded", message: "LaunchGood campaigns are still loading. Please try again in a minute." }));
    return;
  }
  const { host } = r.ok ? findHostCampaign({ point, place: place ?? null, site: site ?? null, areaLabel, choice: link }) : { host: null };
  res.json(CheckHostCampaignResponse.parse(r.ok ? { ok: true, campaign: host } : { ok: false, reason: r.reason, message: r.message }));
});

router.get("/v2/brand", async (req, res) => {
  const url = String(req.query.url ?? "").trim().slice(0, 300);
  if (url.length < 4) {
    res.status(400).json({ error: "Enter a website address" });
    return;
  }
  if (!brandLimit.take(clientIp(req))) {
    res.status(429).json({ error: "Too many lookups. Please try again shortly." });
    return;
  }
  try {
    res.json(await readSiteBrand(url));
  } catch (err) {
    if (!(err instanceof BrandError)) req.log.warn({ err }, "Brand lookup failed");
    res.status(422).json({ error: err instanceof BrandError ? err.message : "We couldn't read that website." });
  }
});

router.get("/v2/masjids", async (req, res) => {
  const near = String(req.query.near ?? "").trim().slice(0, 60);
  if (near.length < 2) {
    res.status(400).json({ error: "Enter a postcode" });
    return;
  }
  if (!masjidLimit.take(clientIp(req))) {
    res.status(429).json({ error: "Too many lookups. Please try again shortly." });
    return;
  }
  try {
    res.json(await findMasjids(near));
  } catch (err) {
    req.log.warn({ err }, "Masjid lookup failed");
    res.json({ label: null, masjids: [] });
  }
});

function presentSaved(b: Board) {
  return {
    id: b.id,
    shortCode: b.shortCode ?? "",
    placeName: b.masjidName,
    near: b.nearQuery ?? b.postalCode,
    radiusKm: b.radiusKm,
    layout: b.layout,
    brandColor: b.brandColor,
    logo: b.logo ?? null,
    hostCampaign: b.hostCampaign ?? null,
    zakatOnly: b.zakatOnly,
    filters: b.screenFilters ?? BROAD_FILTERS,
  };
}

const byCode = (code: string) => sql`upper(${boardsTable.shortCode}) = ${code.trim().toUpperCase()}`;

router.post("/v2/screens", async (req, res) => {
  const parsed = SaveScreenBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please check the settings." });
    return;
  }
  const input = parsed.data;
  const nameError = checkMasjidName(input.placeName);
  if (nameError) {
    res.status(422).json({ error: nameError.replace(/masjid/gi, "place") });
    return;
  }
  if (!saveLimit.take(clientIp(req))) {
    res.status(429).json({ error: "Too many screens saved from this network. Please try again in an hour." });
    return;
  }
  let found;
  try {
    found = await geocodeNear(input.near);
  } catch (err) {
    req.log.error({ err }, "Area lookup failed");
    res.status(502).json({ error: "The location service is busy. Please try again in a moment." });
    return;
  }
  if (!found) {
    res.status(422).json({ error: "We couldn't find that postcode or suburb. Please check it and try again." });
    return;
  }

  const placeName = input.placeName.trim();
  // A pasted campaign link must be this venue's own live campaign ("none" = hide; null = automatic).
  if (input.hostCampaign && input.hostCampaign !== "none") {
    const r = checkHostLink(input.hostCampaign, { point: found, place: placeName, areaLabel: found.label.split(",")[0] ?? null });
    if (r && !r.ok) {
      res.status(422).json({ error: r.message });
      return;
    }
  }
  const adminToken = newAdminToken();
  const [board] = await db
    .insert(boardsTable)
    .values({
      id: newBoardId(),
      adminTokenHash: hashToken(adminToken),
      masjidName: placeName,
      postalCode: input.near.trim().toUpperCase().slice(0, 12),
      radiusKm: input.radiusKm,
      layout: input.layout,
      lat: found.lat,
      lng: found.lng,
      placeName: found.label,
      shortCode: await newShortCode(placeName),
      nearQuery: input.near.trim(),
      brandColor: input.brandColor ?? null,
      logo: input.logo ?? null,
      hostCampaign: input.hostCampaign ?? null,
      zakatOnly: input.zakatOnly,
      screenFilters: input.filters ?? null,
    })
    .returning();

  // The admin token is returned exactly once; only its hash is stored.
  res.status(201).json(SaveScreenResponse.parse({ screen: presentSaved(board!), adminToken }));
});

router.get("/v2/screens/:code", async (req, res) => {
  const { code } = GetSavedScreenParams.parse(req.params);
  const [board] = await db
    .select()
    .from(boardsTable)
    .where(byCode(code));
  if (!board) {
    res.status(404).json({ error: "No screen with that link" });
    return;
  }
  const data = await buildLocalScreen({
    point: { lat: board.lat, lng: board.lng },
    location: { source: "saved", label: board.placeName.split(",")[0] ?? board.placeName, query: board.nearQuery },
    notFound: false,
    radiusKm: board.radiusKm,
    zakatOnly: board.zakatOnly,
    place: board.masjidName,
    hostChoice: board.hostCampaign ?? null,
  });
  data.needs = applyScreenFilters(data.needs, board.screenFilters);
  res.set("Cache-Control", "no-store");
  res.json(GetSavedScreenResponse.parse({ screen: presentSaved(board), data }));
});

/** Pilot: the venue changes which campaigns its saved screen shows. The TV picks it up on its next refresh. */
router.put("/v2/screens/:code/filters", async (req, res) => {
  const { code } = UpdateScreenFiltersParams.parse(req.params);
  const parsed = UpdateScreenFiltersBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid filters" });
    return;
  }
  const [board] = await db.select().from(boardsTable).where(byCode(code));
  if (!board) {
    res.status(404).json({ error: "No screen with that link" });
    return;
  }
  if (board.adminTokenHash !== hashToken(parsed.data.adminToken)) {
    res.status(403).json({ error: "That admin link doesn't match this screen." });
    return;
  }
  const [updated] = await db
    .update(boardsTable)
    .set({ screenFilters: parsed.data.filters })
    .where(sql`${boardsTable.id} = ${board.id}`)
    .returning();
  res.json(UpdateScreenFiltersResponse.parse(presentSaved(updated!)));
});

export default router;
