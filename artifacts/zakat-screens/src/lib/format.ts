const SYMBOLS: Record<string, string> = { USD: "$", CAD: "$", AUD: "$", NZD: "$", GBP: "£", EUR: "€" };

export function money(amount: number, currency: string): string {
  const sym = SYMBOLS[currency?.toUpperCase()] ?? "";
  const n = Math.round(amount).toLocaleString("en-US");
  return sym ? `${sym}${n}` : `${n}`;
}

export function moneyWithCode(amount: number, currency: string): string {
  return `${money(amount, currency)} ${currency.toUpperCase()}`;
}

export function km(d: number): string {
  return `${d < 10 ? d.toFixed(1) : Math.round(d)} km`;
}

export function screenUrl(id: string): string {
  return window.location.origin + import.meta.env.BASE_URL + "b/" + id;
}

/** QR target: logs the scan and redirects to the campaign. Uses whatever domain the screen is served from. */
export function scanUrl(boardId: string, campaignId: string): string {
  return window.location.origin + import.meta.env.BASE_URL + "s/" + encodeURIComponent(boardId) + "/" + encodeURIComponent(campaignId);
}

export function remaining(goal: number, raised: number): number {
  return Math.max(0, goal - raised);
}
