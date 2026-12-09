import { logger } from "./logger";
import type { NamedPoint } from "./geocode";

/**
 * Rough visitor location from their IP address (v2 screen, when the link has
 * no ?near=). Uses the free ipwho.is lookup. Results (including misses) are
 * cached in memory for 24 hours per IP, so each network is looked up once a day.
 */
const TTL_MS = 24 * 3600 * 1000;
const MAX_ENTRIES = 5000;
const cache = new Map<string, { at: number; point: NamedPoint | null }>();

function isPrivate(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/, "");
  return (
    ip === "unknown" || ip === "::1" || v4.startsWith("127.") || v4.startsWith("10.") || v4.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(v4) || v4.startsWith("169.254.") || /^f[cd]/i.test(ip) || /^fe80/i.test(ip)
  );
}

export async function locateIp(ip: string): Promise<NamedPoint | null> {
  if (isPrivate(ip)) return null;
  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.point;
  let point: NamedPoint | null = null;
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,latitude,longitude`, {
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const b = (await res.json()) as { success?: boolean; city?: string; latitude?: number; longitude?: number };
      if (b.success && typeof b.latitude === "number" && typeof b.longitude === "number") {
        point = { lat: b.latitude, lng: b.longitude, label: b.city || "your area" };
      }
    }
  } catch (err) {
    logger.warn({ err }, "IP location lookup failed");
  }
  if (cache.size >= MAX_ENTRIES) cache.clear();
  cache.set(ip, { at: Date.now(), point });
  return point;
}
