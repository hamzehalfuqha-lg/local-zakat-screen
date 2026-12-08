/**
 * Draws a clean square "impact" image (1080×1080 PNG) for WhatsApp or social media.
 * Canvas only, no external services.
 */
import { SHARE_CARD, BRAND } from "@workspace/content";

export function impactHeadline(masjidName: string, met: number): string {
  return SHARE_CARD.line(masjidName, met);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export async function drawImpactCard(opts: { masjidName: string; met: number; people: number; place: string }): Promise<Blob> {
  await document.fonts?.ready;
  const S = 1080;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d")!;

  // Warm paper background with a soft glow.
  ctx.fillStyle = "#f6f1e7";
  ctx.fillRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S / 2, S * 0.48, 40, S / 2, S * 0.48, S * 0.62);
  g.addColorStop(0, "rgba(232, 190, 110, 0.32)");
  g.addColorStop(1, "rgba(232, 190, 110, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Arch outline.
  ctx.strokeStyle = "rgba(184, 128, 48, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(140, S - 120);
  ctx.lineTo(140, 400);
  ctx.arc(S / 2, 400, S / 2 - 140, Math.PI, 0);
  ctx.lineTo(S - 140, S - 120);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#b8802f";
  ctx.font = "400 52px Amiri, 'Noto Naskh Arabic', serif";
  ctx.direction = "rtl";
  ctx.fillText(SHARE_CARD.arabic, S / 2, 260);
  ctx.direction = "ltr";

  ctx.fillStyle = "#17302f";
  ctx.font = "600 78px 'Cormorant Garamond', Georgia, serif";
  const lines = wrap(ctx, impactHeadline(opts.masjidName, opts.met), 700);
  const lh = 86;
  let y = 560 - ((lines.length - 1) * lh) / 2;
  for (const l of lines) {
    ctx.fillText(l, S / 2, y);
    y += lh;
  }


  ctx.fillStyle = "#1f4e4f";
  ctx.font = "600 28px Figtree, sans-serif";
  ctx.fillText(opts.place, S / 2, S - 190);
  ctx.fillStyle = "#7a8682";
  ctx.font = "400 24px Figtree, sans-serif";
  ctx.fillText(`${SHARE_CARD.brand} · ${BRAND.verifiedFooter}`, S / 2, S - 150);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create image"))), "image/png"));
}
