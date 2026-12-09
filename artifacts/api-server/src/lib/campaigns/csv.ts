import { readFile } from "node:fs/promises";
import type { CampaignSource, RawCampaign, VerifiedType } from "./types";

const COLUMNS = [
  "id",
  "title",
  "url",
  "city",
  "postal_code",
  "lat",
  "lng",
  "goal",
  "raised",
  "currency",
  "status",
  "zakat_verified",
] as const;

/** Minimal RFC 4180 parser: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function num(v: string | undefined): number | null {
  if (v == null || v.trim() === "") return null;
  const n = Number(v.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function bool(v: string | undefined): boolean {
  return /^(true|yes|1|y)$/i.test((v ?? "").trim());
}

function verifiedType(v: string): VerifiedType {
  const t = v.toLowerCase();
  return t === "imam" || t === "ambassador" ? t : "charity";
}

/** Turns CSV text with the agreed 12 columns into campaigns. Throws on a missing column. */
export function campaignsFromCsv(text: string): RawCampaign[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) return [];
  const idx = new Map(header.map((h, i) => [h.trim().toLowerCase(), i]));
  const missing = COLUMNS.filter((c) => !idx.has(c));
  if (missing.length) throw new Error(`Campaign CSV is missing columns: ${missing.join(", ")}`);
  const get = (r: string[], c: (typeof COLUMNS)[number]) => (r[idx.get(c)!] ?? "").trim();
  // Optional columns: urgent, needed_by, donor_count, who, purpose, met_at, verified_by, verified_type, posted_at, category, src, account_id, account_name.
  const opt = (r: string[], c: string) => (idx.has(c) ? (r[idx.get(c)!] ?? "").trim() : "");

  return rows
    .map((r) => ({
      id: get(r, "id"),
      title: get(r, "title"),
      url: get(r, "url"),
      city: get(r, "city"),
      postal_code: get(r, "postal_code"),
      lat: num(get(r, "lat")),
      lng: num(get(r, "lng")),
      goal: num(get(r, "goal")) ?? 0,
      raised: num(get(r, "raised")) ?? 0,
      currency: get(r, "currency").toUpperCase() || "USD",
      status: get(r, "status").toLowerCase(),
      zakat_verified: bool(get(r, "zakat_verified")),
      urgent: bool(opt(r, "urgent")),
      needed_by: opt(r, "needed_by") || null,
      donor_count: num(opt(r, "donor_count")) ?? 0,
      who: opt(r, "who") || null,
      purpose: opt(r, "purpose") || null,
      met_at: opt(r, "met_at") || null,
      verified_by: opt(r, "verified_by") || null,
      verified_type: verifiedType(opt(r, "verified_type")),
      posted_at: opt(r, "posted_at") || null,
      category: (opt(r, "category") || null) as RawCampaign["category"],
      src: opt(r, "src") || null,
      account_id: opt(r, "account_id") || null,
      account_name: opt(r, "account_name") || null,
    }))
    .filter((c) => c.id && c.title && c.url);
}

export function csvSource(path: string): CampaignSource {
  return {
    name: `csv:${path}`,
    load: async () => campaignsFromCsv(await readFile(path, "utf8")),
  };
}
