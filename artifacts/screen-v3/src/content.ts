/** v2 screen wording. Plain and short: readable from across a room in 3 seconds. */
export const V2 = {
  header: (place: string | null) => `People near ${place || "here"} need help`,
  sub: (place: string | null) => place ?? "",
  showingNear: (label: string) => `Showing needs near ${label}`,
  showingAll: "Showing all verified needs, soonest needed first",
  notFound: (q: string) => `We couldn't find “${q}”. Showing all verified needs.`,
  change: "Change",
  nearPlaceholder: "Postcode or suburb",
  /** Header count: "3 live campaigns near Hamtramck". Only what this screen shows (never campaigns it leaves out). */
  liveCount: (_total: number | null, onScreen: number, area: string | null) => {
    const where = area ? `near ${area}` : "right now";
    return `${onScreen.toLocaleString("en-US")} live ${onScreen === 1 ? "campaign" : "campaigns"} ${where}`;
  },
  promptTitle: "Where is this screen?",
  masjidAsk: "Is this screen at…",
  masjidLooking: "Looking for masjids near this postcode…",
  masjidOther: "Another name",
  masjidTypePlaceholder: "Masjid or centre name",
  masjidUse: "Use this name",
  masjidSkip: "Skip",
  promptText: "Type a postcode or suburb to show needs close by.",
  show: "Show needs",
  qrLabel: "Scan to give",
  toGo: "to go",
  of: (goal: string) => `of ${goal}`,
  almostThere: "Almost there",
  urgentToday: "Urgent · needed today",
  urgent: (when: string | null) => (when ? `Urgent · needed by ${when}` : "Urgent"),
  confirmedOrg: (name: string) => `Verified by ${name}`,
  /** Card line for a zakat-verified campaign checked by LaunchGood. */
  zakatVerifiedBy: (name: string) => `Zakat-verified by ${name}`,
  confirmedImam: (name: string) => `Verified by the imam of ${name}`,
  confirmedVolunteer: "Verified by a local volunteer",
  zakatVerified: "Verified by LaunchGood and local partners.",
  /** Header line around the LaunchGood wordmark image (reads as zakatVerified). */
  verifiedBy: "Verified by",
  andLocalPartners: "and local partners.",
  zakatShort: "Zakat-verified",
  givenOn: "Secure donations on",
  metEyebrow: "Alhamdulillah",
  metThisMonth: (n: number, place: string | null) =>
    `${n === 1 ? "need" : "needs"} met this month by ${place ? `${place} community` : "this community"}`,
  withGivers: (n: number) => [", with ", n.toLocaleString("en-US"), ` ${n === 1 ? "person" : "people"} giving.`] as const,
  peopleGave: (n: number) => `${n === 1 ? "person has" : "people have"} given to local needs`,
  /** Side panel when no need was met this month: a short authentic hadith, rotating, in English only. */
  sayingEyebrow: "From the Sunnah",
  /** The venue's own LaunchGood campaign, in its own side-panel box. */
  hostEyebrow: (place: string | null) => (place ? `Support ${place}` : "Support this masjid"),
  hostRaised: "raised",
  hostDonors: (n: number) => `${n.toLocaleString("en-US")} donors`,
  hostZakat: "Zakat-verified by LaunchGood",
  hostNotZakat: "General donation · not zakat",
  sayings: [
    { text: "Charity does not decrease wealth.", source: "Sahih Muslim" },
    { text: "Allah helps His servant as long as he helps his brother.", source: "Sahih Muslim" },
    { text: "Protect yourselves from the Fire, even with half a date.", source: "Sahih al-Bukhari" },
    { text: "Zakat is taken from their rich and given to their poor.", source: "Sahih al-Bukhari" },
  ],
  /** "1,352 people have helped neighbours in West Philadelphia." Falls back to "near here". */
  giversLine: (n: number, place: string | null) =>
    [n.toLocaleString("en-US"), ` ${n === 1 ? "person has" : "people have"} helped neighbours ${place ? `in ${place}` : "near here"}.`] as const,
  askHeading: "Need zakat?",
  /** Non-breaking spaces keep "someone you know." together, so the line breaks after "or". */
  askText: "For you or someone\u00a0you\u00a0know.",
  askQrLabel: "Scan to ask",
  startHeading: "Start a local fundraiser",
  startText: "Set it up in a short conversation with Aya on LaunchGood.",
  startQrLabel: "Scan to start",
  emptyLarge: "No needs near here right now.",
  emptySmall: "New needs appear here as soon as they are verified. Know someone who needs help? Start a local zakat fundraiser for them.",
  celebrateLarge: "Alhamdulillah! Need met.",
  celebrateUnder: "Thank you to everyone who gave.",
  celebrateTotals: (amt: string, n: number) => `${amt} raised from ${n} ${n === 1 ? "donation" : "donations"}`,
  loading: "Finding needs near here…",
  offline: "Can't reach the needs list right now.",
  retry: "Try again",
  screenMode: "Screen mode",
  exitScreenMode: "Exit screen mode",
  settings: "Settings",
  pageOf: (a: number, b: number) => `${a} of ${b}`,
  /** Under the cards, so a viewer knows when a need they missed will be back. */
  comesBack: (every: string) => `Each need shows again every ${every}`,
  backIn: (when: string) => `Each page shows again every ${when}`,
};

/** "45 seconds", "1 minute", "3 minutes" (rounded). */
export function duration(sec: number): string {
  if (sec < 60) return `${Math.round(sec / 5) * 5 || 5} seconds`;
  const min = Math.round(sec / 60);
  return min === 1 ? "1 minute" : `${min} minutes`;
}

/** Screen settings → campaigns (pilot). Venue-facing, never shown on the public screen. */
export const CAMPAIGNS = {
  drawerLabel: "Campaigns on this screen",
  broadShort: "All local",
  curatedShort: "Your selection",
  drawerSummary: (found: number, picked: number, mode: "broad" | "curated") =>
    mode === "broad"
      ? `Showing all ${found} local campaigns.`
      : `Showing ${picked} of ${found} local campaigns.`,
  review: "Review campaigns",
  back: "Back to screen",
  title: "Screen settings",
  intro: "Choose which local campaigns your screen shows. The screen keeps working while you decide.",
  foundNear: (n: number, place: string | null, km: number) =>
    place ? `${n} campaigns found within ${km} km of ${place}` : `${n} campaigns found (no area set yet)`,
  showsTitle: "What the screen shows",
  broadTitle: "All local campaigns",
  broadText: "Every verified campaign near you. Nothing to manage.",
  curatedTitle: "Your selection",
  curatedText: "Hide campaigns, and try the pilot filters below.",
  live: "On screen now",
  useThis: "Show this",
  count: (n: number) => `${n} ${n === 1 ? "campaign" : "campaigns"}`,
  pilotTag: "Pilot · not final",
  pilotTitle: "Pilot filters",
  pilotText: "We are testing these with a few venues. They only change “Your selection”. Turn one on to see the effect.",
  checkedTitle: "Only campaigns our team has checked",
  checkedText: (n: number) => `Tick “Checked by us” on a campaign below. ${n} ticked so far.`,
  accountsTitle: "Only campaigns from these LaunchGood accounts",
  accountsText: "Add account IDs, for example a charity or masjid you work with.",
  accountsPlaceholder: "LG-20417",
  add: "Add",
  suggested: "Accounts in your area:",
  listTitle: "Campaigns near you",
  broadNote: "You're showing all local campaigns, so these choices aren't in use yet.",
  useSelection: "Show my selection",
  shown: "Shown",
  hiddenLbl: "Hidden",
  checkedByUs: "Checked by us",
  reason: { hidden: "Hidden by you", "not-checked": "Not checked by your team", account: "Account not in your list" } as const,
  account: (id: string, name: string) => `${name} · ${id}`,
  showAll: "Show all",
  syncDevice: "Saved on this device. Save the screen from the gear menu to use these choices on another TV.",
  syncSaved: (code: string) => `Changes also go to your saved screen ${code}. The TV picks them up on its next refresh.`,
  syncing: "Saving…",
  synced: "Saved",
  syncFailed: "Couldn't save to your screen. Try again.",
  emptySelection: "Your selection has no campaigns. The screen would show “No needs near here right now.”",
};
