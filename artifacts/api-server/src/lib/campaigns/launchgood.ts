import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logger } from "../logger";
import { readCopies, writeMissingCopies, type CopyInput } from "./need-copy";
import { drawMissingIcons, iconsEnabled, readIcons } from "./need-icons";
import type { CampaignSource, RawCampaign } from "./types";

/**
 * Real campaigns from the LaunchGood API (api2.launchgood.com, OAuth client credentials).
 *
 * - Loads every active campaign (about 6,500, 100 per page; ~30% zakat-verified). Non-zakat ones
 *   only show on screens set to "All local needs".
 * - Keeps only local ones: a city-level location with coordinates. Overseas appeals
 *   have no coordinates and never appear on a "near here" screen.
 * - Screen sentences come from AI-written, name-free copy (see need-copy.ts). A campaign
 *   is shown only once its copy exists and was judged suitable. Missing copy is written
 *   in the background; `version()` changes when it lands so the cache reloads.
 */

const BASE = process.env.LAUNCHGOOD_API_BASE || "https://api2.launchgood.com";
const PAGE = 100;
const MAX_PAGES = 120;
const HEADERS = { Accept: "application/json", "User-Agent": "LocalZakatScreen/1.0" };

interface LgMoney { amountMinor: number; currency: string }
export interface LgCampaign {
  id: string;
  slug?: string;
  url: string;
  name: string;
  fundedPercentage?: number;
  status: string;
  categories: string[];
  goal: LgMoney;
  raised: LgMoney;
  donationCount: number;
  daysLeft: number | null;
  zakatVerified: boolean;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  creatorName: string | null;
  organization: { id: string; name: string } | null;
  endDate: string | null;
  createdAt: string;
  tagline?: string | null;
}

let token: { value: string; until: number } | null = null;

async function getToken(): Promise<string> {
  if (token && Date.now() < token.until) return token.value;
  const id = process.env.LAUNCHGOOD_CLIENT_ID;
  const secret = process.env.LAUNCHGOOD_CLIENT_SECRET;
  if (!id || !secret) throw new Error("LAUNCHGOOD_CLIENT_ID and LAUNCHGOOD_CLIENT_SECRET must be set in Secrets");
  const res = await fetch(`${BASE}/oauth/token`, {
    method: "POST",
    headers: { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`LaunchGood token request failed: ${res.status}`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, until: Date.now() + Math.max(60, body.expires_in - 60) * 1000 };
  return token.value;
}

async function get<T>(path: string): Promise<T> {
  const call = async () => fetch(`${BASE}${path}`, { headers: { ...HEADERS, Authorization: `Bearer ${await getToken()}` } });
  if (Date.now() < blockedUntil) throw new Error(`LaunchGood rate limit: waiting until ${new Date(blockedUntil).toISOString()}`);
  sent.push(Date.now());
  let res = await call();
  const left = Number(res.headers.get("ratelimit-remaining"));
  if (Number.isFinite(left) && res.headers.has("ratelimit-remaining")) remaining = left;
  if (res.status === 401) {
    token = null; // revoked or rotated: get a fresh one once
    res = await call();
  }
  // Rate limited (1,000 requests/hour): short waits are retried; long ones stop all calls until the reset.
  for (let i = 0; res.status === 429 && i < 3; i++) {
    const after = Number(res.headers.get("retry-after")) || 5 * 2 ** i;
    if (after > 30) {
      blockedUntil = Date.now() + after * 1000;
      logger.warn({ retryAfterSec: after }, "LaunchGood rate limit reached; pausing calls");
      break;
    }
    await sleep(after * 1000);
    res = await call();
  }
  if (!res.ok) throw new Error(`LaunchGood ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * LaunchGood allows 1,000 requests an hour. A full pull is ~70 requests; the rest of the budget
 * goes to taglines for new campaigns, which stop (copy is then written from the title alone)
 * once LaunchGood reports fewer than 300 left or we sent 500 in the last hour.
 */
let blockedUntil = 0;
let remaining = Infinity;
const sent: number[] = [];
function taglineBudgetLeft(): boolean {
  const hourAgo = Date.now() - 60 * 60 * 1000;
  while (sent.length && sent[0]! < hourAgo) sent.shift();
  return remaining >= 300 && sent.length < 500 && Date.now() >= blockedUntil;
}

/** The last full pull, kept on disk so a server restart doesn't pull all ~70 pages again (LaunchGood rate-limits). */
const PULL_FILE = join(tmpdir(), "launchgood-pull.json");
const PULL_MAX_AGE_MS = 15 * 60 * 1000; // ~280 requests/hour for pulls
async function readPullFile(): Promise<{ at: number; list: LgCampaign[] } | null> {
  try {
    const saved = JSON.parse(await readFile(PULL_FILE, "utf8")) as { at: number; list: LgCampaign[] };
    return Date.now() - saved.at < PULL_MAX_AGE_MS ? saved : null;
  } catch {
    return null;
  }
}

async function fetchAll(): Promise<LgCampaign[]> {
  const out: LgCampaign[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const body = await get<{ data: LgCampaign[]; meta: { hasMore: boolean } }>(`/campaigns?limit=${PAGE}&offset=${page * PAGE}`);
    out.push(...body.data);
    if (!body.meta.hasMore) break;
  }
  return out;
}

/** City-level and on the map: "Toronto, ON, Canada" with coordinates. */
const isLocal = (c: LgCampaign) => c.latitude != null && c.longitude != null && !!c.location && c.location.includes(",");

/** Taglines only come from the single-campaign endpoint; fetched once per campaign that needs copy. */
async function withTaglines(cs: LgCampaign[]): Promise<CopyInput[]> {
  const out: CopyInput[] = [];
  for (const c of cs) {
    let tagline: string | null = null;
    if (!taglineBudgetLeft()) {
      out.push({ id: c.id, title: c.name, tagline: null, location: c.location ?? "", categories: c.categories });
      continue;
    }
    await sleep(300); // one request at a time, spaced out
    try {
      tagline = (await get<{ tagline: string | null }>(`/campaigns/${encodeURIComponent(c.id)}`)).tagline ?? null;
    } catch (err) {
      logger.warn({ err, id: c.id }, "Could not load campaign tagline");
    }
    out.push({ id: c.id, title: c.name, tagline, location: c.location ?? "", categories: c.categories });
  }
  return out;
}

let copyVersion = 0;
let pulled: { at: number; list: LgCampaign[] } | null = null;

/** Counts from the last LaunchGood load, for the settings drawer ("how many live campaigns did we pull"). */
export interface LaunchGoodStats { pulled: number; active: number; zakat: number; local: number; shown: number; shownZakat: number; updatedAt: string }
let lastStats: LaunchGoodStats | null = null;
export const launchGoodStats = () => lastStats;
/** Every live local campaign from the last pull (before the AI "personal need" check), for area counts. */
export interface LivePoint { lat: number; lng: number; zakat: boolean }
let livePoints: LivePoint[] = [];
export const launchGoodLivePoints = () => livePoints;
/** Every active campaign from the last pull (any kind, any place): for finding a venue's own campaign. */
let activeList: LgCampaign[] = [];
export const launchGoodActiveCampaigns = () => activeList;
let copyJob: Promise<void> | null = null;

function toRaw(c: LgCampaign, copy: { who: string | null; purpose: string | null; category: RawCampaign["category"] }): RawCampaign {
  const goal = c.goal.amountMinor / 100;
  const urgent = c.daysLeft != null && c.daysLeft >= 1 && c.daysLeft <= 7;
  return {
    id: c.id,
    title: c.name,
    url: c.url,
    city: (c.location ?? "").split(",")[0]!.trim(),
    postal_code: "",
    lat: c.latitude,
    lng: c.longitude,
    goal,
    raised: c.raised.amountMinor / 100,
    currency: c.goal.currency,
    status: c.status,
    zakat_verified: c.zakatVerified === true,
    urgent,
    needed_by: urgent && c.endDate ? c.endDate.slice(0, 10) : null,
    donor_count: c.donationCount,
    who: copy.who,
    purpose: copy.purpose,
    met_at: null,
    verified_by: "LaunchGood",
    verified_type: "charity",
    posted_at: c.createdAt,
    category: copy.category,
    account_id: c.organization?.id ?? null,
    account_name: c.organization?.name ?? c.creatorName ?? null,
  };
}

export const launchGoodSource: CampaignSource = {
  name: "launchgood",
  version: () => copyVersion,
  load: async (): Promise<RawCampaign[]> => {
    // A copy-version bump reloads the screen data; reuse the pull if it is recent (a full pull is ~70 requests).
    if (!pulled || Date.now() - pulled.at > PULL_MAX_AGE_MS) {
      pulled = (await readPullFile()) ?? { at: Date.now(), list: await fetchAll() };
      const toSave = pulled;
      mkdir(tmpdir(), { recursive: true })
        .then(() => writeFile(PULL_FILE, JSON.stringify(toSave)))
        .catch((err) => logger.warn({ err }, "Could not save LaunchGood pull"));
    }
    const fetched = pulled.list;
    const all = fetched.filter((c) => c.status === "active" && isLocal(c));
    activeList = fetched.filter((c) => c.status === "active");
    livePoints = all.map((c) => ({ lat: c.latitude!, lng: c.longitude!, zakat: c.zakatVerified === true }));
    const copies = await readCopies(all.map((c) => ({ id: c.id, title: c.name })));
    // Zakat-verified first: they are what most screens show.
    const missing = all.filter((c) => !copies.has(c.id)).sort((a, b) => Number(b.zakatVerified) - Number(a.zakatVerified));
    if (missing.length && !copyJob) {
      logger.info({ missing: missing.length }, "Writing screen copy for new LaunchGood campaigns in the background");
      // In chunks so new needs appear on screens as each chunk lands, not after the whole backlog.
      copyJob = (async () => {
        for (let i = 0; i < missing.length; i += 60) {
          const n = await writeMissingCopies(await withTaglines(missing.slice(i, i + 60)));
          if (n > 0) copyVersion++;
        }
      })()
        .catch((err) => logger.error({ err }, "Writing screen copy failed"))
        .finally(() => {
          copyJob = null;
        });
    }

    const shown = all.filter((c) => copies.get(c.id)?.ok);
    if (iconsEnabled()) {
      // Card illustrations for the campaigns that can be shown; drawn in the background, shown as they land.
      const inputs = shown.map((c) => ({ id: c.id, ...copies.get(c.id)! }));
      const { ready, current, failedRecently } = await readIcons(inputs);
      // Campaigns with no picture first, then redraws of pictures in an older look.
      const todo = [
        ...inputs.filter((c) => !ready.has(c.id) && !failedRecently.has(c.id)),
        ...inputs.filter((c) => ready.has(c.id) && !current.has(c.id)),
      ];
      if (todo.length) {
        logger.info({ todo: todo.length, ready: ready.size, current: current.size }, "Drawing card illustrations in the background");
        drawMissingIcons(todo).catch((err) => logger.error({ err }, "Drawing card illustrations failed"));
      }
    }
    logger.info({ local: all.length, withCopy: copies.size, shown: shown.length }, "LaunchGood campaigns loaded");
    lastStats = {
      pulled: fetched.length,
      active: fetched.filter((c) => c.status === "active").length,
      zakat: fetched.filter((c) => c.status === "active" && c.zakatVerified).length,
      local: all.length,
      shown: shown.length,
      shownZakat: shown.filter((c) => c.zakatVerified).length,
      updatedAt: new Date().toISOString(),
    };
    return shown.map((c) => toRaw(c, copies.get(c.id)!));
  },
};
