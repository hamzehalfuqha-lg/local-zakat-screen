import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

// ---------- private admin links ----------

/** 32 random bytes, URL-safe (43 characters). Only its hash is stored. */
export function newAdminToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const ADMIN_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

// ---------- rate limits (in memory, per server instance) ----------

/**
 * Fixed-window counter per key. Good enough for a single small server; it
 * resets on restart, which only ever makes limits more lenient.
 */
export function createLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { start: number; count: number }>();
  return {
    /** Returns true if this hit is allowed. */
    take(key: string): boolean {
      const now = Date.now();
      const h = hits.get(key);
      if (!h || now - h.start >= windowMs) {
        hits.set(key, { start: now, count: 1 });
        if (hits.size > 10_000) {
          for (const [k, v] of hits) if (now - v.start >= windowMs) hits.delete(k);
        }
        return true;
      }
      h.count++;
      return h.count <= limit;
    },
  };
}

export function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

// ---------- masjid name filter ----------

// Basic list of slurs and profanity. Matched as whole words after light
// normalisation (case, common digit/symbol substitutions, repeated letters).
const BLOCKED = [
  "fuck", "fucking", "fucker", "shit", "bitch", "bastard", "cunt", "dick", "cock", "pussy", "whore", "slut",
  "asshole", "arsehole", "wanker", "twat", "prick", "motherfucker", "bollocks", "porn", "sex", "xxx",
  "nigger", "nigga", "faggot", "fag", "retard", "kike", "spic", "chink", "paki", "raghead", "towelhead",
  "terrorist", "isis", "jihadi", "nazi", "hitler", "kafir", "kuffar",
];
const SUBS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

function normaliseForFilter(s: string): string {
  return s
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => SUBS[c] ?? c)
    .replace(/(.)\1{2,}/g, "$1$1");
}

const devowel = (w: string) => w.replace(/[aeiou]/g, "");
const BLOCKED_DEVOWELLED = new Set(BLOCKED.filter((b) => b.length >= 4).map(devowel));

export function containsBlockedWord(name: string): boolean {
  // Masked spellings like "f*ck" or "sh#t": compare without vowels.
  const masked = name.toLowerCase().match(/[a-z]*[*#%][a-z*#%]*/g) ?? [];
  if (masked.some((w) => BLOCKED_DEVOWELLED.has(devowel(w.replace(/[^a-z]/g, ""))))) return true;
  const norm = normaliseForFilter(name);
  const words = norm.split(/[^a-z]+/).filter(Boolean);
  const squashed = norm.replace(/[^a-z]/g, "");
  return words.some((w) => BLOCKED.includes(w) || BLOCKED.includes(w.replace(/(.)\1+/g, "$1")))
    // Catch spaced-out spellings like "f u c k" (only for longer words to avoid false positives).
    || BLOCKED.some((b) => b.length >= 5 && squashed.includes(b));
}

export const MASJID_NAME_MAX = 60;

/** Returns an error message, or null if the name is fine. */
export function checkMasjidName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Please enter the masjid name.";
  if (name.length > MASJID_NAME_MAX) return `Masjid name must be ${MASJID_NAME_MAX} characters or fewer.`;
  if (/https?:|www\.|\.(com|net|org|io|app)\b/i.test(name)) return "Please enter just the masjid name, without links.";
  if (containsBlockedWord(name)) return "Please enter the masjid's real name.";
  return null;
}

// ---------- ops password ----------

const opsFailures = createLimiter(10, 15 * 60 * 1000);

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Express middleware: requires the x-ops-password header to match the OPS_PASSWORD secret. */
export function requireOps(req: Request, res: Response, next: NextFunction) {
  const expected = process.env.OPS_PASSWORD;
  if (!expected) {
    res.status(503).json({ error: "The ops password has not been set up yet." });
    return;
  }
  const given = String(req.headers["x-ops-password"] ?? "");
  if (given && safeEqual(given, expected)) {
    next();
    return;
  }
  if (!opsFailures.take(clientIp(req))) {
    res.status(429).json({ error: "Too many attempts. Please wait 15 minutes." });
    return;
  }
  res.status(401).json({ error: "Wrong password." });
}
