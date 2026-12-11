/**
 * Screen QR destinations. Sets query parameters on a LaunchGood campaign URL as plain text, so every
 * other parameter (and its original encoding) and any #fragment stay exactly as they were.
 * An existing parameter with the same name is replaced in place (duplicates removed), never added twice.
 */
export function setQueryParams(url: string, params: Record<string, string>): string {
  const hashAt = url.indexOf("#");
  const hash = hashAt >= 0 ? url.slice(hashAt) : "";
  const beforeHash = hashAt >= 0 ? url.slice(0, hashAt) : url;
  const qAt = beforeHash.indexOf("?");
  const base = qAt >= 0 ? beforeHash.slice(0, qAt) : beforeHash;
  const parts = qAt >= 0 ? beforeHash.slice(qAt + 1).split("&").filter((p) => p !== "") : [];
  const keyOf = (p: string) => {
    const k = p.split("=")[0] ?? "";
    try { return decodeURIComponent(k.replace(/\+/g, " ")); } catch { return k; }
  };
  const done = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const k = keyOf(p);
    if (!(k in params)) { out.push(p); continue; }
    if (done.has(k)) continue; // drop duplicates of a key we set
    out.push(`${encodeURIComponent(k)}=${encodeURIComponent(params[k]!)}`);
    done.add(k);
  }
  for (const [k, v] of Object.entries(params)) if (!done.has(k)) out.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return `${base}${out.length ? `?${out.join("&")}` : ""}${hash}`;
}

/** Marks donations that came from a masjid screen QR code. */
export const QR_SRC = "local_mosque_network";

/** QR destination for a rotating campaign or the venue's featured campaign: src + UTM tags for the screen. */
export function campaignQrUrl(campaignUrl: string, boardId: string): string {
  return setQueryParams(campaignUrl, {
    src: QR_SRC,
    utm_source: "masjid_screen",
    utm_medium: "qr",
    utm_campaign: boardId,
  });
}
