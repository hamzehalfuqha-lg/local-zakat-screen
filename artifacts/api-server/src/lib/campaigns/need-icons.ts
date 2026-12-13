import { createHash } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import OpenAI from "openai";
import { db, needIconTable } from "@workspace/db";
import { logger } from "../logger";

/**
 * AI-drawn card illustrations for real campaigns. Uses OpenRouter (`OPENROUTER_API_KEY`, model
 * openai/gpt-image-2.6-sunburst: picked Dec 13 after comparing it with Nano Banana 3, FLUX 3, Seedream 5.5
 * and MAI-Image 2.7 on our style prompt) and falls back to the user's own OpenAI key (`OPENAI_API_KEY`,
 * gpt-image-1). `NEED_ICON_MODEL` overrides the model. Drawn once per campaign from the name-free screen copy (never the raw
 * title), stored in the `need_icon` table and served by `GET /api/need-icons/:id`.
 * Without the key nothing is drawn and cards keep their line icons.
 */

const viaOpenRouter = () => !!process.env.OPENROUTER_API_KEY;
const model = () => process.env.NEED_ICON_MODEL || (viaOpenRouter() ? "openai/gpt-image-2.6-sunburst" : "gpt-image-1");
const RETRY_FAILED_MS = 6 * 60 * 60 * 1000;
/** Safety cap on how many images one load may ask for. */
const MAX_PER_RUN = 150;

export const STYLE = `Warm contemporary Islamic editorial illustration. Textured digital gouache and soft watercolor washes, matte painterly surfaces, subtle paper grain, organic edges. Muted, earthy, natural colors on a warm ivory background, soft golden ambient lighting, gentle tonal shading, minimal outlines, softly simplified background. Dignified, compassionate, timeless and quietly hopeful.
Any people are faceless (smooth face, no eyes, nose or mouth), semi-realistic with natural proportions, modestly dressed (women in hijab). Prefer showing objects and settings over people when the need allows it (a home, a heater, groceries, medicine, a car, books, a suitcase).
No text, letters, numbers, logos, signs or watermarks. No photorealism, no glossy 3D, no exaggerated cartoon features. Single centered scene that reads clearly when shown small, square composition, ivory background.`;

/**
 * Bumped when the look changes (prompt below): stored pictures from an older look keep showing
 * until their redraw lands. v2 (Dec 13, user): more diverse people, not always green hijabs.
 */
const STYLE_VERSION = "v2";

/**
 * Muslim communities are diverse: each campaign gets its own skin tones and clothing colours,
 * picked from its id so a redraw keeps the same people.
 */
const SKIN = [
  "deep dark brown skin", "dark brown skin", "warm medium brown skin", "light brown skin",
  "olive skin", "golden tan skin", "fair skin", "rich brown skin",
];
const COLOURS = [
  "dusty rose and cream", "navy and sand", "mustard and charcoal", "plum and soft grey",
  "terracotta and ivory", "sky blue and white", "burgundy and beige", "black and warm grey",
  "teal and oatmeal", "lavender and stone", "rust and cream", "olive and tan",
];
const DRESS = [
  "a patterned headscarf", "a plain hijab", "a loosely wrapped shawl-style hijab", "a turban-style head wrap",
];
function pick<T>(list: T[], seed: number, salt: number): T {
  return list[(seed * 31 + salt * 17) % list.length]!;
}
function cast(id: string): string {
  const seed = parseInt(createHash("sha256").update(id).digest("hex").slice(0, 8), 16);
  const skin2 = pick(SKIN, seed, 3);
  return `If people appear: ${pick(SKIN, seed, 1)}${skin2 !== pick(SKIN, seed, 1) ? ` (family members may vary, e.g. ${skin2})` : ""}; clothing in ${pick(COLOURS, seed, 2)} tones; any woman wears ${pick(DRESS, seed, 4)} in ${pick(COLOURS, seed, 5)} tones (not green). Avoid dressing everyone in green.`;
}

export interface IconInput {
  id: string;
  who: string | null;
  purpose: string | null;
  category: string | null;
}

/** Hash of what a picture shows; `legacy` = before STYLE_VERSION existed (v1 look). */
export const iconHash = (c: IconInput, legacy = false) =>
  createHash("sha256").update(`${c.who}|${c.purpose}|${c.category}${legacy ? "" : `|${STYLE_VERSION}`}`).digest("hex").slice(0, 16);

export const iconsEnabled = () => viaOpenRouter() || !!process.env.OPENAI_API_KEY;

function prompt(c: IconInput): string {
  return `${STYLE}\n\nScene: ${c.who} who needs help ${c.purpose}. Kind of need: ${c.category ?? "general"}.\n${cast(c.id)}`;
}

let client: OpenAI | null = null;
const openai = () => (client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY }));

/** OpenRouter's image endpoint (OpenAI-style body and `data[0].b64_json` reply). */
async function drawOpenRouter(c: IconInput): Promise<string> {
  const res = await fetch("https://openrouter.ai/api/v1/images", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: model(), prompt: prompt(c), size: "1024x1024", quality: "medium", output_format: "jpeg", output_compression: 70, n: 1 }),
    signal: AbortSignal.timeout(120_000),
  });
  const body = (await res.json().catch(() => ({}))) as { data?: { b64_json?: string }[]; error?: { message?: string } };
  if (!res.ok) throw Object.assign(new Error(body.error?.message || `OpenRouter ${res.status}`), { status: res.status === 402 ? 429 : res.status });
  const b64 = body.data?.[0]?.b64_json;
  if (!b64) throw new Error("No image returned");
  return b64;
}

async function drawOne(c: IconInput): Promise<string> {
  if (viaOpenRouter()) return drawOpenRouter(c);
  const res = await openai().images.generate({
    model: model(),
    prompt: prompt(c),
    size: "1024x1024",
    quality: "medium",
    output_format: "jpeg",
    output_compression: 70,
    n: 1,
  });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new Error("No image returned");
  return b64;
}

/**
 * Campaign id → hash of icons that are stored and still match the copy (`ready`, shown on screens).
 * `current` = drawn in the current look; ready but not current ones are redrawn, and keep showing until then.
 */
export async function readIcons(inputs: IconInput[]): Promise<{ ready: Map<string, string>; current: Set<string>; failedRecently: Set<string> }> {
  const ready = new Map<string, string>();
  const current = new Set<string>();
  const failedRecently = new Set<string>();
  if (!inputs.length) return { ready, current, failedRecently };
  const rows = await db
    .select({ campaignId: needIconTable.campaignId, sourceHash: needIconTable.sourceHash, status: needIconTable.status, createdAt: needIconTable.createdAt })
    .from(needIconTable)
    .where(inArray(needIconTable.campaignId, inputs.map((c) => c.id)));
  const hashes = new Map(inputs.map((c) => [c.id, iconHash(c)]));
  const legacy = new Map(inputs.map((c) => [c.id, iconHash(c, true)]));
  for (const r of rows) {
    const isCurrent = hashes.get(r.campaignId) === r.sourceHash;
    if (!isCurrent && legacy.get(r.campaignId) !== r.sourceHash) continue;
    if (r.status === "ok") {
      ready.set(r.campaignId, r.sourceHash);
      shown.set(r.campaignId, r.sourceHash);
      if (isCurrent) current.add(r.campaignId);
    }
    else if (Date.now() - r.createdAt.getTime() < RETRY_FAILED_MS) failedRecently.add(r.campaignId);
  }
  return { ready, current, failedRecently };
}

export async function readIconImage(campaignId: string): Promise<Buffer | null> {
  const [row] = await db.select({ image: needIconTable.image, status: needIconTable.status }).from(needIconTable).where(eq(needIconTable.campaignId, campaignId));
  if (!row || row.status !== "ok" || !row.image) return null;
  return Buffer.from(row.image, "base64");
}

/** Icons ready to show (campaign id → hash), kept in memory so new icons show without reloading campaigns. */
const shown = new Map<string, string>();

/** Image URL for a campaign's card illustration, or null while it has none. */
export function iconUrlFor(campaignId: string): string | null {
  const h = shown.get(campaignId);
  return h ? `/api/need-icons/${encodeURIComponent(campaignId)}?v=${h}` : null;
}

let running: Promise<number> | null = null;

/** Draws icons for campaigns that have none yet, 4 at a time (2 on OpenAI), in the background. Resolves with how many were drawn. */
export function drawMissingIcons(inputs: IconInput[]): Promise<number> {
  if (running) return running;
  const todo = inputs.slice(0, MAX_PER_RUN);
  running = (async () => {
    let drawn = 0;
    let stop = false;
    const queue = [...todo];
    const worker = async () => {
      while (!stop && queue.length) {
        const c = queue.shift()!;
        const sourceHash = iconHash(c);
        try {
          const image = await drawOne(c);
          const row = { campaignId: c.id, sourceHash, status: "ok" as const, image, error: null };
          await db.insert(needIconTable).values(row).onConflictDoUpdate({ target: needIconTable.campaignId, set: { ...row, createdAt: new Date() } });
          shown.set(c.id, sourceHash);
          drawn++;
        } catch (err) {
          const status = (err as { status?: number }).status;
          const message = err instanceof Error ? err.message : String(err);
          logger.warn({ campaignId: c.id, status, error: message.slice(0, 300) }, "Could not draw card illustration");
          // Bad key, no access to the model or no credit: stop instead of failing every campaign.
          if (status === 401 || status === 403 || status === 429 || /billing|quota|verified/i.test(message)) {
            stop = true;
            break;
          }
          // A failed redraw keeps the older picture on screen (tried again on a later load).
          if (shown.has(c.id)) continue;
          const row = { campaignId: c.id, sourceHash, status: "failed" as const, image: null, error: message.slice(0, 500) };
          await db.insert(needIconTable).values(row).onConflictDoUpdate({ target: needIconTable.campaignId, set: { ...row, createdAt: new Date() } });
        }
      }
    };
    await Promise.all(Array.from({ length: viaOpenRouter() ? 4 : 2 }, worker));
    logger.info({ drawn, asked: todo.length, stopped: stop }, "Drew card illustrations");
    return drawn;
  })().finally(() => {
    running = null;
  });
  return running;
}
