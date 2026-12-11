import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Reads a masjid's website and picks its brand colours and logo, so the screen can echo them.
 *
 * - Colours come from the home page and its first few stylesheets: `theme-color`, CSS custom
 *   properties with brand-like names (primary, brand, accent, teal, gold…), and how often each
 *   colour is used. Greys, near-white and near-black are ignored.
 * - `primary` is the strongest brand colour, darkened if needed so white text on it stays readable
 *   (contrast >= 4.5). `accent` is the next colour with a clearly different hue. `soft` is a very
 *   light tint for panel backgrounds.
 * - Logo: an <img> whose alt/class/src says "logo", else apple-touch-icon / icon. Returned as a
 *   data URL so the browser can resize it without cross-origin limits.
 * - Only public http(s) hosts are fetched (no localhost / private IPs); pages are size-capped.
 */

export interface SiteBrand {
  site: string;
  name: string | null;
  primary: string | null;
  accent: string | null;
  soft: string | null;
  palette: string[];
  logo: string | null;
}

const UA = "Mozilla/5.0 (compatible; LocalZakatScreen/1.0; +brand-colours)";
const PAGE_MAX = 2_000_000;
const CSS_MAX = 1_500_000;
const LOGO_MAX = 1_500_000;
const cache = new Map<string, { at: number; brand: SiteBrand }>();
const CACHE_MS = 6 * 60 * 60 * 1000;

export class BrandError extends Error {}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v.startsWith("::ffff:10.") || v.startsWith("::ffff:192.168.");
  }
  const [a, b] = ip.split(".").map(Number) as [number, number];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

async function assertPublic(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new BrandError("Use a web address starting with http or https.");
  const host = url.hostname;
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new BrandError("That address isn't a public website.");
  const ips = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => {
    throw new BrandError("We couldn't find that website. Please check the address.");
  });
  if (ips.some((i) => privateIp(i.address))) throw new BrandError("That address isn't a public website.");
}

async function fetchCapped(url: URL, max: number, accept: string): Promise<{ body: Buffer; type: string; finalUrl: URL }> {
  await assertPublic(url);
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: accept }, redirect: "follow", signal: AbortSignal.timeout(10_000) });
  if (!res.ok || !res.body) throw new BrandError(`The website answered with an error (${res.status}).`);
  const finalUrl = new URL(res.url || url.toString());
  await assertPublic(finalUrl);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) break;
    chunks.push(Buffer.from(chunk));
  }
  return { body: Buffer.concat(chunks), type: res.headers.get("content-type") ?? "", finalUrl };
}

// ---------- colour maths ----------

type RGB = [number, number, number];
const hex = (c: RGB) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
function parseHex(h: string): RGB | null {
  let s = h.replace("#", "").toLowerCase();
  if (s.length === 3 || s.length === 4) s = s.slice(0, 3).split("").map((x) => x + x).join("");
  else if (s.length === 8) s = s.slice(0, 6);
  if (!/^[0-9a-f]{6}$/.test(s)) return null;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
function parseRgb(m: string): RGB | null {
  const n = m.match(/[\d.]+/g)?.map(Number);
  if (!n || n.length < 3) return null;
  if (n.length >= 4 && n[3]! < 0.6) return null; // faint overlays aren't brand colours
  return [n[0]!, n[1]!, n[2]!];
}
function hsl([r, g, b]: RGB): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s, l];
}
function luminance([r, g, b]: RGB) {
  const f = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const contrastWithWhite = (c: RGB) => 1.05 / (luminance(c) + 0.05);
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

const BRAND_NAME = /primary|brand|accent|secondary|main|theme|teal|green|gold|blue|navy|maroon|emerald/i;
const SKIP_NAME = /^--(tw-|color-(red|gray|grey|slate|zinc|neutral|stone)|shadow|ring)/i;

function scoreColours(texts: string[], themeColor: string | null) {
  const score = new Map<string, number>();
  const add = (c: RGB | null, w: number) => {
    if (!c) return;
    const [, s, l] = hsl(c);
    if (s < 0.25 || l > 0.9 || l < 0.1) return; // greys, near-white, near-black
    const k = hex(c);
    score.set(k, (score.get(k) ?? 0) + w);
  };
  if (themeColor) add(parseHex(themeColor) ?? parseRgb(themeColor), 30);
  for (const t of texts) {
    for (const m of t.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\))/g)) {
      if (SKIP_NAME.test(m[1]!)) continue;
      add(m[2]!.startsWith("#") ? parseHex(m[2]!) : parseRgb(m[2]!), BRAND_NAME.test(m[1]!) ? 12 : 3);
    }
    for (const m of t.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^)]*\)/g)) add(m[0].startsWith("#") ? parseHex(m[0]) : parseRgb(m[0]), 1);
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

function pick(ranked: string[]) {
  const rgb = ranked.map((h) => parseHex(h)!);
  // Primary: highest-ranked colour that is dark enough to carry white text (or can be darkened a little).
  // Prefer a top colour that already works as-is; only darken one when none does.
  let primary: RGB | null = rgb.slice(0, 6).find((c) => contrastWithWhite(c) >= 4.5) ?? null;
  for (const c of primary ? [] : rgb.slice(0, 8)) {
    let p = c;
    for (let i = 0; i < 6 && contrastWithWhite(p) < 4.5; i++) p = mix(p, [0, 0, 0], 0.15);
    if (contrastWithWhite(p) >= 4.5) { primary = p; break; }
  }
  if (!primary) return { primary: null, accent: null, soft: null };
  const ph = hsl(primary)[0];
  const accent = rgb.find((c) => hueGap(hsl(c)[0], ph) >= 35 && hsl(c)[1] >= 0.35) ?? null;
  const soft = mix(accent ?? primary, [255, 255, 255], 0.9);
  return { primary: hex(primary), accent: accent ? hex(accent) : null, soft: hex(soft) };
}

// ---------- page parsing ----------

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1] ?? null;
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

function logoCandidates(html: string, base: URL): URL[] {
  const out: URL[] = [];
  const push = (src: string | null) => {
    if (!src) return;
    let s = decode(src);
    // Next.js / image CDN wrappers: use the original file.
    const inner = s.match(/[?&]url=([^&]+)/);
    if (inner && /_next\/image|\/image\?/.test(s)) s = decodeURIComponent(inner[1]!);
    try { out.push(new URL(s, base)); } catch { /* ignore bad URLs */ }
  };
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const hay = `${attr(tag, "alt") ?? ""} ${attr(tag, "class") ?? ""} ${attr(tag, "src") ?? ""} ${attr(tag, "id") ?? ""}`;
    if (/logo/i.test(hay)) push(attr(tag, "src"));
  }
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = attr(m[0], "rel") ?? "";
    if (/apple-touch-icon/i.test(rel)) push(attr(m[0], "href"));
  }
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = attr(m[0], "rel") ?? "";
    if (/(^|\s)icon(\s|$)/i.test(rel)) push(attr(m[0], "href"));
  }
  return out.slice(0, 4);
}

async function loadLogo(urls: URL[]): Promise<string | null> {
  for (const u of urls) {
    try {
      const { body, type } = await fetchCapped(u, LOGO_MAX, "image/*");
      const t = type.split(";")[0]!.trim().toLowerCase();
      const isSvg = t === "image/svg+xml" || (u.pathname.endsWith(".svg") && body.subarray(0, 200).toString().includes("<svg"));
      if (!isSvg && !/^image\/(png|jpeg|webp|gif)$/.test(t)) continue;
      if (body.length < 100 || body.length >= LOGO_MAX) continue;
      return `data:${isSvg ? "image/svg+xml" : t};base64,${body.toString("base64")}`;
    } catch {
      /* try the next one */
    }
  }
  return null;
}

export async function readSiteBrand(input: string): Promise<SiteBrand> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    throw new BrandError("Please enter a website address, e.g. mcws.org.");
  }
  const key = url.origin + url.pathname;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.brand;

  const page = await fetchCapped(url, PAGE_MAX, "text/html");
  const html = page.body.toString("utf8");
  const base = page.finalUrl;

  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const meta = (n: string) => { const t = metas.find((x) => (attr(x, "name") ?? attr(x, "property"))?.toLowerCase() === n); return t ? attr(t, "content") : null; };
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
  const name = decode(meta("og:site_name") ?? (title ? title.split(/\s[|\-–—]\s/)[0]! : "")) || null;

  const sheets: string[] = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (/stylesheet/i.test(attr(m[0], "rel") ?? "") && attr(m[0], "href")) sheets.push(decode(attr(m[0], "href")!));
  }
  const css = await Promise.all(
    sheets.slice(0, 4).map(async (h) => {
      try { return (await fetchCapped(new URL(h, base), CSS_MAX, "text/css")).body.toString("utf8"); } catch { return ""; }
    }),
  );

  const ranked = scoreColours([html, ...css], meta("theme-color"));
  const colours = pick(ranked);
  const logo = await loadLogo(logoCandidates(html, base));

  const brand: SiteBrand = { site: base.origin, name, ...colours, palette: ranked.slice(0, 6), logo };
  cache.set(key, { at: Date.now(), brand });
  return brand;
}
