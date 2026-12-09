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

/** QR target: the short phone page for one need (logs the scan when it opens). */
export function scanUrl(boardId: string, campaignId: string): string {
  return window.location.origin + import.meta.env.BASE_URL + "n/" + encodeURIComponent(boardId) + "/" + encodeURIComponent(campaignId);
}

/** The small "Need zakat?" QR on the TV: opens the ask page for this board. */
export function askUrl(boardId: string): string {
  return window.location.origin + import.meta.env.BASE_URL + "ask/" + encodeURIComponent(boardId);
}

/** "Give on LaunchGood": the tracked campaign link. from=page because the scan was already logged. */
export function giveUrl(boardId: string, campaignId: string): string {
  return import.meta.env.BASE_URL + "s/" + encodeURIComponent(boardId) + "/" + encodeURIComponent(campaignId) + "?from=page";
}

export function remaining(goal: number, raised: number): number {
  return Math.max(0, goal - raised);
}

/** Short TV link without the scheme, e.g. "zakat-screens.replit.app/m/ALNOOR". */
export function shortTvLink(code: string): string {
  return window.location.host + import.meta.env.BASE_URL + "m/" + code;
}

/** Private admin link (shown once after setup). */
export function adminUrl(token: string): string {
  return window.location.origin + import.meta.env.BASE_URL + "admin/" + token;
}

/** Phone-friendly list of needs (poster QR target). */
export function needsListUrl(code: string): string {
  return window.location.origin + import.meta.env.BASE_URL + "n/" + code;
}
