/**
 * Turns an uploaded logo file into a small data URL for the screen header: at most 480 px on
 * the long side, WebP (keeps transparency), PNG where WebP isn't supported. SVGs are drawn too.
 */
export const LOGO_MAX_BYTES = 400_000;

export async function logoToDataUrl(file: File): Promise<string> {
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
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    let out = canvas.toDataURL("image/webp", 0.9);
    if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/png");
    if (out.length > LOGO_MAX_BYTES) out = canvas.toDataURL("image/jpeg", 0.85);
    if (out.length > LOGO_MAX_BYTES) throw new Error("That logo is too detailed to store. Please try a simpler or smaller image.");
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
