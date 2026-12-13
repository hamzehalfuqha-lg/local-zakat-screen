/**
 * Turns an uploaded logo file into a small data URL for the screen header: at most 480 px on
 * the long side, WebP (keeps transparency), PNG where WebP isn't supported. SVGs are drawn too.
 *
 * Background check: if the logo has no transparency and its border is (almost) one flat colour,
 * that colour is cleared from the edges inwards, so the logo sits on the screen instead of in a box.
 * Photos and busy borders are left alone.
 */
export const LOGO_MAX_BYTES = 400_000;

export type PreparedLogo = {
  /** What to show (background removed when it was a flat box). */
  logo: string;
  /** The logo with its background kept, when we removed one; null when nothing was changed. */
  original: string | null;
};

export async function logoToDataUrl(file: File): Promise<string> {
  return (await prepareLogo(file)).logo;
}

export async function prepareLogo(file: File): Promise<PreparedLogo> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (PNG, JPG, SVG or WebP).");
  if (file.size > 10 * 1024 * 1024) throw new Error("That image is over 10 MB. Please choose a smaller one.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Couldn't read that image. Please try a PNG or JPG."));
      i.src = url;
    });
    const w0 = img.naturalWidth || 480;
    const h0 = img.naturalHeight || 480;
    const scale = Math.min(1, 480 / Math.max(w0, h0));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w0 * scale));
    canvas.height = Math.max(1, Math.round(h0 * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const original = encode(canvas);
    let cleaned: string | null = null;
    try {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      if (clearFlatBackground(data)) {
        ctx.putImageData(data, 0, 0);
        cleaned = encode(canvas, true);
      }
    } catch {
      // canvas unreadable: keep the logo as it is
    }
    if (cleaned && cleaned.length <= LOGO_MAX_BYTES) return { logo: cleaned, original };
    if (original.length > LOGO_MAX_BYTES) throw new Error("That logo is too detailed to store. Please try a simpler or smaller image.");
    return { logo: original, original: null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** WebP, else PNG; JPEG only as a last resort for big opaque logos (it drops transparency). */
function encode(canvas: HTMLCanvasElement, keepAlpha = false): string {
  let out = canvas.toDataURL("image/webp", 0.9);
  if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/png");
  if (!keepAlpha && out.length > LOGO_MAX_BYTES) out = canvas.toDataURL("image/jpeg", 0.85);
  return out;
}

/** Colour distance below this = background; up to SOFT = edge pixel, made partly see-through. */
const HARD = 38;
const SOFT = 80;

/**
 * Clears a flat background colour, flood-filling from the image edges so the same colour inside
 * the logo (e.g. white text on a blue box) is kept. Returns false (image untouched) when the logo
 * already has transparency, the border isn't one colour, or almost nothing / almost everything would go.
 */
function clearFlatBackground(img: ImageData): boolean {
  const { width: w, height: h, data: px } = img;
  if (w < 8 || h < 8) return false;
  const border: number[] = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) border.push(y * w, y * w + w - 1);

  // Already see-through at the edges: nothing to do.
  let clear = 0;
  for (const i of border) if (px[i * 4 + 3]! < 200) clear++;
  if (clear / border.length > 0.05) return false;

  // Most common border colour (coarse buckets), then its average.
  const buckets = new Map<number, number[]>();
  for (const i of border) {
    const k = ((px[i * 4]! >> 4) << 8) | ((px[i * 4 + 1]! >> 4) << 4) | (px[i * 4 + 2]! >> 4);
    const b = buckets.get(k);
    if (b) b.push(i); else buckets.set(k, [i]);
  }
  let top: number[] = [];
  for (const b of buckets.values()) if (b.length > top.length) top = b;
  const bg = [0, 0, 0];
  for (const i of top) for (let c = 0; c < 3; c++) bg[c]! += px[i * 4 + c]!;
  for (let c = 0; c < 3; c++) bg[c] = bg[c]! / top.length;
  const dist = (i: number) => Math.hypot(px[i * 4]! - bg[0]!, px[i * 4 + 1]! - bg[1]!, px[i * 4 + 2]! - bg[2]!);

  // The border must be (nearly) all that colour, or it's a photo / a logo touching the edge.
  let flat = 0;
  for (const i of border) if (dist(i) < HARD) flat++;
  if (flat / border.length < 0.85) return false;

  // Flood fill from the border through background-coloured pixels.
  const state = new Uint8Array(w * h); // 0 untouched, 1 background, 2 soft edge
  const queue: number[] = [];
  for (const i of border) if (dist(i) < HARD && !state[i]) { state[i] = 1; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    const x = i % w;
    const next = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
    for (const n of next) {
      if (n < 0 || n >= w * h || state[n]) continue;
      const d = dist(n);
      if (d < HARD) { state[n] = 1; queue.push(n); }
      else if (d < SOFT) state[n] = 2;
    }
  }
  const removed = queue.length / (w * h);
  if (removed < 0.04 || removed > 0.96) return false;

  // What's left must still show on the white screen: a white logo on a coloured box keeps its box.
  let kept = 0, light = 0;
  for (let i = 0; i < w * h; i++) {
    if (state[i] === 1 || px[i * 4 + 3]! < 128) continue;
    kept++;
    if (0.2126 * px[i * 4]! + 0.7152 * px[i * 4 + 1]! + 0.0722 * px[i * 4 + 2]! > 215) light++;
  }
  if (!kept || light / kept > 0.6) return false;

  for (let i = 0; i < w * h; i++) {
    if (state[i] === 1) px[i * 4 + 3] = 0;
    else if (state[i] === 2) {
      // Anti-aliased edge: partly see-through, with the background tint taken out of its colour.
      const a = Math.min(1, (dist(i) - HARD) / (SOFT - HARD));
      for (let c = 0; c < 3; c++) px[i * 4 + c] = Math.max(0, Math.min(255, (px[i * 4 + c]! - bg[c]! * (1 - a)) / Math.max(a, 0.05)));
      px[i * 4 + 3] = Math.round(px[i * 4 + 3]! * a);
    }
  }
  return true;
}
