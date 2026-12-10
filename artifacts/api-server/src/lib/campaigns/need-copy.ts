import { createHash } from "node:crypto";
import { inArray } from "drizzle-orm";
import { db, needCopyTable } from "@workspace/db";
import { logger } from "../logger";
import type { NeedCategory } from "./types";

/**
 * Plain, name-free screen copy for real campaigns ("A widow with four children" +
 * "to cover rent and bills"). Written once per campaign by AI and cached in the
 * database; rewritten only when the title changes.
 */

const MODEL = "gpt-6.1-sol";
const CATEGORIES: NeedCategory[] = ["rent", "utilities", "food", "medical", "transport", "school", "newcomers"];

export interface NeedCopy {
  ok: boolean;
  who: string | null;
  purpose: string | null;
  category: NeedCategory | null;
}

export interface CopyInput {
  id: string;
  title: string;
  tagline: string | null;
  location: string;
  categories: string[];
}

/** Copy is keyed on the campaign title: a renamed campaign gets new copy. */
export const copyHash = (c: { title: string }) => createHash("sha256").update(c.title).digest("hex").slice(0, 16);

const SYSTEM = `You write one short line for a TV screen in a masjid that shows local people who need zakat.
The screen sentence is built as: "<who> needs help <purpose>." Example: "A widow with four children needs help to cover rent and bills."

Rules:
- "who": a short plain description of the person or household, starting with "A" or "An". 2 to 8 words. Examples: "A single mother of three", "An elderly couple", "A family who lost their home in a fire", "A student".
- "purpose": starts with "to", "with" or "for". 3 to 10 words. Examples: "to keep her home", "with funeral costs", "for medical treatment".
- NEVER include names of people, nicknames, initials, ages of named people, places, cities, countries, organisations, or emojis.
- Plain, calm, respectful English. No metaphors, no guilt, no exclamation marks, no "gift". Do not invent facts that are not in the title or tagline.
- "category": the closest of: rent (housing, eviction, shelter, debt), utilities (bills, heating), food, medical (health, treatment, funeral), transport (car, travel), school (education, tuition, books), newcomers (refugees, new arrivals).
- "ok": false when the campaign is NOT about a specific local person, family or household in need. For example: building or repairing a masjid or school, general charity programmes, overseas relief, qurbani, sponsoring an institution, a business, or when the title is too unclear to describe honestly. Otherwise true.

Reply with JSON only: {"ok": boolean, "who": string|null, "purpose": string|null, "category": string|null}`;

function clean(s: unknown, max: number): string | null {
  if (typeof s !== "string") return null;
  const t = s.replace(/\s+/g, " ").replace(/[.!]+$/, "").trim();
  return t && t.length <= max ? t : null;
}

async function writeOne(c: CopyInput): Promise<NeedCopy> {
  const { openai } = await import("@workspace/integrations-openai-ai-server");
  const res = await openai.chat.completions.create({
    model: MODEL,
    max_completion_tokens: 8192,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: JSON.stringify({ title: c.title, tagline: c.tagline, launchgoodCategories: c.categories }) },
    ],
  });
  const raw = JSON.parse(res.choices[0]?.message?.content ?? "{}") as Record<string, unknown>;
  const who = clean(raw.who, 70);
  const purpose = clean(raw.purpose, 90);
  const category = CATEGORIES.includes(raw.category as NeedCategory) ? (raw.category as NeedCategory) : null;
  const ok = raw.ok === true && !!who && !!purpose && /^(to|with|for)\b/i.test(purpose) && /^an?\b/i.test(who);
  return { ok, who: ok ? who : null, purpose: ok ? purpose : null, category };
}

/** Cached copy for these campaigns (only rows whose source text has not changed). */
export async function readCopies(inputs: { id: string; title: string }[]): Promise<Map<string, NeedCopy>> {
  if (!inputs.length) return new Map();
  const rows = await db.select().from(needCopyTable).where(inArray(needCopyTable.campaignId, inputs.map((c) => c.id)));
  const hashes = new Map(inputs.map((c) => [c.id, copyHash(c)]));
  const out = new Map<string, NeedCopy>();
  for (const r of rows) {
    if (hashes.get(r.campaignId) !== r.sourceHash) continue;
    out.set(r.campaignId, { ok: r.ok, who: r.who, purpose: r.purpose, category: (r.category as NeedCategory | null) ?? null });
  }
  return out;
}

let running: Promise<number> | null = null;

/**
 * Writes copy for campaigns that have none yet, a few at a time. Runs in the background;
 * resolves with how many were written. Only one run at a time.
 */
export function writeMissingCopies(inputs: CopyInput[]): Promise<number> {
  if (running) return running;
  running = (async () => {
    const { batchProcess, isRateLimitError } = await import("@workspace/integrations-openai-ai-server/batch");
    let written = 0;
    await batchProcess(
      inputs,
      async (c) => {
        try {
          const copy = await writeOne(c);
          const row = { campaignId: c.id, sourceHash: copyHash(c), who: copy.who, purpose: copy.purpose, category: copy.category, ok: copy.ok };
          await db.insert(needCopyTable).values(row).onConflictDoUpdate({ target: needCopyTable.campaignId, set: { ...row, createdAt: new Date() } });
          written++;
        } catch (err) {
          if (isRateLimitError(err)) throw err; // let batchProcess back off and retry
          logger.warn({ err, campaignId: c.id }, "Could not write screen copy for campaign");
        }
      },
      { concurrency: 6, retries: 3 },
    );
    logger.info({ written, asked: inputs.length }, "Wrote screen copy for campaigns");
    return written;
  })().finally(() => {
    running = null;
  });
  return running;
}
