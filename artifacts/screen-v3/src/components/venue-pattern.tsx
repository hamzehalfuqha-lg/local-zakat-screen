import { useMemo } from "react";
import type { VenueTheme } from "@/lib/fmt";

/**
 * Faint Islamic geometric pattern (8-point khatam stars on a lattice) in the venue's colours,
 * shown only inside a soft wavy ribbon that drifts slowly across the screen. It sits behind the
 * cards (they are opaque white), so it only shows in the gaps, the header and under the cards.
 * Motion is a single transform animation; it stops for people who prefer reduced motion.
 */

const TILE = 96;

function star(cx: number, cy: number, R: number) {
  const r = R * 0.765; // two overlapping squares
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const d = i % 2 === 0 ? R : r;
    pts.push(`${(cx + d * Math.cos(a)).toFixed(2)},${(cy + d * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

function tileSvg(primary: string, accent: string) {
  const h = TILE / 2;
  const big = TILE * 0.3;
  const stars = [[h, h], [0, 0], [TILE, 0], [0, TILE], [TILE, TILE]]
    .map(([x, y]) => `<polygon points="${star(x!, y!, big)}"/>`).join("");
  // Lines joining the star points to the neighbouring stars make the interlaced lattice.
  const links = [[h, h - big, h, 0], [h, h + big, h, TILE], [h - big, h, 0, h], [h + big, h, TILE, h]]
    .map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join("");
  const dots = [[h, 0], [h, TILE], [0, h], [TILE, h]]
    .map(([x, y]) => `<polygon points="${star(x!, y!, TILE * 0.08)}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">`
    + `<g fill="none" stroke="${primary}" stroke-width="1.6" stroke-linejoin="round">${stars}${links}</g>`
    + `<polygon points="${star(h, h, big * 0.42)}" fill="none" stroke="${accent}" stroke-width="1.6"/>`
    + `<g fill="${accent}">${dots}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** One wavelength of a soft ribbon; repeated sideways so the drift loops seamlessly. */
function ribbonMask(base: number, amp: number, W: number, phase: number) {
  const top = (x: number) => base + amp * Math.sin((x / 100) * Math.PI * 2 + phase); // ribbon thickness (% of height)
  let d = "M0," + top(0).toFixed(2);
  for (let x = 2; x <= 100; x += 2) d += ` L${x},${top(x).toFixed(2)}`;
  for (let x = 100; x >= 0; x -= 2) d += ` L${x},${(top(x) + W + 6 * Math.cos((x / 100) * Math.PI * 2 + phase)).toFixed(2)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">`
    + `<defs><filter id="b" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="3.5"/></filter></defs>`
    + `<path d="${d} Z" fill="#000" filter="url(#b)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// A broad ribbon through the lower half and a thinner one weaving under the header.
const MASKS = [ribbonMask(58, 16, 26, 0), ribbonMask(2, 7, 13, 2.2)];

export function VenuePattern({ theme }: { theme: VenueTheme }) {
  const bg = useMemo(() => tileSvg(theme.primary, theme.accent ?? theme.primary), [theme.primary, theme.accent]);
  return (
    <div aria-hidden data-testid="venue-pattern" className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: -1 }}>
      {MASKS.map((mask, i) => (
        <div
          key={i}
          className="venue-wave absolute top-0 left-0 h-full"
          style={{
            width: "200%",
            opacity: i === 0 ? 0.26 : 0.2,
            animationDuration: i === 0 ? "180s" : "240s",
            animationDirection: i === 0 ? "normal" : "reverse",
            backgroundImage: bg,
            backgroundSize: `${TILE}px ${TILE}px`,
            WebkitMaskImage: mask, maskImage: mask,
            WebkitMaskSize: "50% 100%", maskSize: "50% 100%",
            WebkitMaskRepeat: "repeat-x", maskRepeat: "repeat-x",
          }}
        />
      ))}
    </div>
  );
}
