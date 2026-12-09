import { HandHeart } from "lucide-react";
import type { Need } from "@workspace/api-client-react";
import { TV } from "@workspace/content";

/** Logos for charities we have artwork for (files in public/logos). Others get an initials square. */
const LOGOS: Record<string, string> = {
  "NZF Canada": "nzf.png",
  "National Zakat Foundation": "nzf.png",
  "Canada Zakat": "canada-zakat.png",
  "Muslims for Humanity": "muslims-for-humanity.png",
  "Muslim Food Bank": "muslim-food-bank.png",
  "Islamic Relief Canada": "islamic-relief-canada.png",
};

const INITIAL_COLORS = ["#d9534f", "#2f7d8c", "#7a5ea8", "#c27c2c", "#3f8a5a", "#4a6fa5"];

function initials(name: string): string {
  const words = name.split(/\s+/);
  // Acronym names (NZF, ICNA) use their first letter; others use two initials (Zakat Foundation → ZF).
  if (/^[A-Z]{2,5}$/.test(words[0]!)) return words[0]![0]!;
  return words.filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("") || name[0]!.toUpperCase();
}

/** Small dome-and-minaret mark for imam-verified needs. */
function MasjidMark({ size }: { size: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
      <path d="M12 3.2c.3 1.6 3.9 2.9 4.9 6.3H7.1c1-3.4 4.6-4.7 4.9-6.3Z" />
      <rect x="6.5" y="10.5" width="11" height="9.5" rx="0.6" />
      <rect x="2.6" y="7" width="2" height="13" rx="0.5" />
      <rect x="19.4" y="7" width="2" height="13" rx="0.5" />
      <path d="M3.6 4.2 4.6 6.4H2.6Z M20.4 4.2 21.4 6.4H19.4Z" />
      <path d="M10.4 20v-4a1.6 1.6 0 0 1 3.2 0v4Z" fill="#fff" />
    </svg>
  );
}

/** The square badge only. `size` is a CSS length (e.g. "3vh" on TV, "20px" on phones). */
export function VerifierMark({ need, size }: { need: Need; size: string }) {
  const box = { width: size, height: size, borderRadius: "22%" } as const;
  if (need.verifiedType === "imam") {
    return <span className="inline-flex items-center justify-center shrink-0 text-white" style={{ ...box, background: "#1f5f6b" }} title="Imam"><MasjidMark size="72%" /></span>;
  }
  if (need.verifiedType === "ambassador") {
    return <span className="inline-flex items-center justify-center shrink-0 text-white" style={{ ...box, background: "#c08a2e" }} title="Community ambassador"><HandHeart style={{ width: "68%", height: "68%" }} strokeWidth={2.2} /></span>;
  }
  const name = need.verifiedBy!;
  const logo = LOGOS[name];
  if (logo) {
    return <img src={`${import.meta.env.BASE_URL}logos/${logo}`} alt={name} className="shrink-0 bg-white object-contain border border-card-border" style={box} />;
  }
  const color = INITIAL_COLORS[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % INITIAL_COLORS.length]!;
  return (
    <span className="inline-flex items-center justify-center shrink-0 text-white font-bold font-sans" style={{ ...box, background: color, fontSize: `calc(${size} * 0.44)` }}>{initials(name)}</span>
  );
}

/** Badge + "Verified by …" line. Returns nothing when the need has no verifier. */
export function VerifiedBadge({ need, size, className = "", testId }: { need: Need; size: string; className?: string; testId?: string }) {
  const line = TV.verifiedLine(need.verifiedType, need.verifiedBy);
  if (!line) return null;
  return (
    <span data-testid={testId ?? `text-verified-${need.id}`} className={`inline-flex items-center min-w-0 ${className}`} style={{ gap: `calc(${size} * 0.4)` }}>
      <VerifierMark need={need} size={size} />
      <span className="truncate">{line}</span>
    </span>
  );
}
