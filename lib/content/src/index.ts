/**
 * Every user-facing line of Local Zakat Screen, in one place.
 * Edit wording here; the web app and the API server both read this file.
 *
 * Style (CEO direction): super obvious, plain words, no metaphors.
 * Rules: always "donation", never "gift". No names or photos of people in need.
 * No guilt-based wording.
 */

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const BRAND = {
  name: "Local Zakat Screen",
  tagline: "Show local zakat needs on your masjid's screen. Free.",
  tabTitle: "Local Zakat Screen · Free for masjids",
  verifiedFooter: "Verified zakat needs on LaunchGood",
};

// ---------- Setup flow (masjid admins) ----------

export const SETUP = {
  // Step 1: landing
  headline: "Show local zakat needs on your masjid's screen.",
  sub: "Free. Verified by LaunchGood. Ready in 2 minutes.",
  postcodeLabel: "Your masjid's postcode or ZIP",
  postcodePlaceholder: "M5V 2T6",
  postcodeButton: "See needs near you",
  postcodeBusy: "Looking…",
  exampleLabel: "What your screen will look like",
  exampleAlt: "Example of the screen: three zakat needs near a masjid, each with a QR code",
  demoLink: "Try an example (Toronto)",
  tourLink: "Take the demo tour",
  /** Board opened by the example link (a sample North York masjid). */
  demoBoardId: "demo-gta-5",
  /** Search radius used for the preview and for new screens. */
  defaultRadiusKm: 25,

  // Step 2: preview
  found: (n: number) => `${n} ${plural(n, "person", "people")} near you ${plural(n, "needs", "need")} zakat right now.`,
  foundNone: "No zakat needs near you right now. Your screen will show new needs as they are added.",
  previewNote: (place: string) => `Live preview for ${place}`,
  changePostcode: "Change postcode",
  continueButton: "Put this on our masjid's screen",

  // Step 3: short form
  formHeading: "Almost done",
  labels: {
    masjidName: "Masjid name",
    postalCode: "Postcode or ZIP code",
    radius: "How far to look (km)",
    layout: "Screen style",
  },
  namePlaceholder: "Masjid Al-Noor",
  layouts: {
    board: { name: "Several needs at once", description: "All nearby needs scroll slowly, with this month's impact" },
    single: { name: "One need at a time", description: "One large need, easy to scan from far away" },
    vertical: { name: "Scroll up", description: "Needs move slowly upwards in one long list" },
    horizontal: { name: "Scroll sideways", description: "Needs move slowly from right to left" },
  },
  button: "Get my screen link",
  buttonBusy: "Making your screen…",
  underButton: "Free · No account needed",

  postcodeError: "We couldn't find that postcode. Try the first part, like M5V or 48126.",
  errors: {
    name: "Please enter the masjid name.",
    nameTooLong: "Masjid name must be 60 characters or fewer.",
    postcode: "Please enter a postcode or ZIP code.",
    radius: "How far to look must be between 1 and 100 km.",
    generic: "Something went wrong. Please try again.",
  },
};

// ---------- Setup step 4: result ----------

export const SETUP_RESULT = {
  headline: "Done. Your screen is ready.",
  shortLinkHeading: "Open this link on your masjid's TV:",
  openHere: "Open it now",
  copyLink: "Copy",
  copied: "Copied",
  printPoster: "Print a poster",
  installLink: "How to put it on our TV",
  privateHeading: "Save this private link",
  privateText: "Use it to change settings and see your impact.",
  copyPrivate: "Copy private link",
};

// ---------- TV screen ----------

export const TV = {
  header: "People near this masjid need your zakat",
  subHeader: "Verified by LaunchGood",
  toGo: "to go",
  of: (goal: string) => `of ${goal}`,
  people: (n: number) => `${n} ${plural(n, "person from this community has", "people from this community have")} given`,
  qrLabel: "Scan to give zakat",
  urgent: (when: string | null) => (when ? `Urgent · needed by ${when}` : "Urgent"),
  urgentToday: "Urgent · needed today",
  /** Shown at 80% funded or more. */
  almostThere: "Almost there",
  almostThereAt: 80,
  sideHeading: "This month",
  sideStats: (met: number, gave: number, waiting: number) => [
    `${met} ${plural(met, "need", "needs")} met`,
    `${gave} ${plural(gave, "person", "people")} gave`,
    `${waiting} still waiting`,
  ],
  recentlyMetHeading: "Recently met",
  metOn: (date: string) => `Met ${date}`,
  metTotals: (raised: string, people: number) => (people > 0 ? `${raised} from ${people} ${plural(people, "person", "people")}` : raised),
  footerRight: BRAND.verifiedFooter,
  paused: "This screen is paused.",
  offline: "Reconnecting…",
  loading: "Loading…",
  notFound: "This screen could not be found",
  notFoundSub: "Open the home page to make a new screen link.",
  noCode: (code: string) => `No screen with the code ${code}`,
  noCodeSub: "Check the code, or open the home page to make a new one.",
  pageOf: (n: number, total: number) => `${n} of ${total}`,

  // Scrolling list (the "Several needs at once" style)
  openCount: (n: number) => `${n} open ${plural(n, "need", "needs")} near this masjid`,
  // Small "ask for help" QR on the TV (opens the ask page on a phone)
  askHeading: "Need zakat?",
  askText: "Ask for help for yourself or someone you know.",
  askQrLabel: "Scan to ask",
  verifiedBy: (charity: string) => `Verified by ${charity}`,
  /** "Verified by …" line for any kind of checker: a charity, an imam, or a community ambassador. */
  verifiedLine: (type: "charity" | "imam" | "ambassador", by: string | null): string | null => {
    if (type === "imam") return by ? `Imam-verified · ${by}` : "Imam-verified";
    if (type === "ambassador") return by ? `Verified by a community ambassador in ${by}` : "Verified by a community ambassador";
    return by ? `Verified by ${by}` : null;
  },
  /** How long a need has been waiting, from its posted date. */
  waiting: (days: number) => {
    if (days < 1) return "Posted today";
    if (days < 14) return `Waiting ${days} ${plural(days, "day", "days")}`;
    if (days < 60) return `Waiting ${Math.round(days / 7)} weeks`;
    return `Waiting ${Math.round(days / 30)} months`;
  },
  peopleShort: (n: number) => `${n} ${plural(n, "person has", "people have")} given`,
  impactHeading: "Community impact",
  impactMet: "Needs met this month",
  impactGiven: "Given to local needs",
  metChip: "Met",
};

/** Full-screen rotation cards: 12 seconds each, one per full rotation, in this order. */
export type RotationCard = { kind: "line"; large: string; small?: string };

export const ROTATION_CARDS: RotationCard[] = [
  { kind: "line", large: "Your zakat can help someone near you today.", small: "Scan any need on this screen." },
  { kind: "line", large: "Every need here is checked by LaunchGood.", small: "Real people, close to home." },
  { kind: "line", large: "[Line about zakat, to be approved by our scholar]" },
];

export const CELEBRATION = {
  large: "Alhamdulillah! Need met.",
  under: "This community just helped a neighbour.",
  totals: (raised: string, people: number) => (people > 0 ? `${raised} from ${people} ${plural(people, "person", "people")}` : raised),
};

export const EMPTY_STATE = {
  large: "No zakat needs near you right now.",
  small: "Know someone who needs help? Refer them at zakat.com.",
  qrLabel: "Refer at zakat.com",
  referUrl: "https://zakat.com",
};

/**
 * Need sentence: "[A mother of three], [8 km] away, needs help [to keep her home]."
 * Past tense once the need is met.
 */
export function needSentence(who: string | null, distance: string, purpose: string | null, met = false): string {
  const verb = met ? "needed help" : "needs help";
  return `${who ?? "A neighbour"}, ${distance} away, ${verb}${purpose ? ` ${purpose}` : ""}.`;
}

/**
 * v2 preview sentence. With a location: "A mother of three, 8 km away, needs help to keep her home."
 * Without one: "A mother of three in Scarborough needs help to keep her home."
 */
export function needSentenceV2(who: string | null, place: { distance: string } | { neighbourhood: string }, purpose: string | null, met = false): string {
  const verb = met ? "needed help" : "needs help";
  const tail = purpose ? ` ${purpose}` : "";
  if ("distance" in place) return `${who ?? "A neighbour"}, ${place.distance} away, ${verb}${tail}.`;
  return `${who ?? "A neighbour"} in ${place.neighbourhood} ${verb}${tail}.`;
}

/** TV sentence without place or distance (shown separately on the card): "A mother of three needs help to keep her home." */
export function needSentenceShort(who: string | null, purpose: string | null, met = false): string {
  return `${who ?? "A neighbour"} ${met ? "needed help" : "needs help"}${purpose ? ` ${purpose}` : ""}.`;
}

// ---------- Phone page after a scan ----------

export const NEED_PAGE = {
  topLine: (masjid: string) => `From ${masjid}'s screen`,
  toGo: (amount: string) => `${amount} to go`,
  met: "Met, alhamdulillah",
  raisedOf: (raised: string, goal: string) => `${raised} of ${goal} raised`,
  giveButton: "Give zakat on LaunchGood",
  giveNote: "Verified zakat need · you give directly on LaunchGood",
  followHeading: "Get a message when this need is met",
  followText: "",
  fieldLabel: "WhatsApp or mobile number",
  fieldPlaceholder: "416 555 0123",
  consent: "Send me one message when this need is met. I can reply STOP anytime.",
  followButton: "Notify me",
  followBusy: "Saving…",
  privacy: "We only use your number for this one message. It is never shown to anyone.",
  confirmation: "JazakAllahu khayran. We'll message you when it's met.",
  removeLink: "Remove my number",
  notListed: "This need is no longer listed",
  notListedText: "It may have been completed or closed. You can still give to other verified needs on LaunchGood.",
  goToLaunchGood: "Go to LaunchGood",
  errors: {
    phone: "Please enter your mobile number.",
    consent: "Please tick the box to agree to one message.",
    generic: "Something went wrong. Please try again.",
  },
};

/** /ask/:boardId — opened from the small "Need zakat?" QR on the TV. */
export const ASK_PAGE = {
  topLine: "Ask for zakat",
  heading: "Start a zakat request",
  intro: "Zakat is meant for people in your community who are struggling. You can ask for yourself or for someone you know.",
  startUrl: "https://www.launchgood.com/start",
  policyUrl: "https://www.launchgood.com/zakatpolicy",
  whoQuestion: "Who is this for?",
  forSelf: "For myself",
  forOther: "For someone I know",
  stepsHeading: "What happens",
  steps: {
    self: [
      "Start a fundraiser on LaunchGood and mark it as zakat eligible.",
      "Say what you need and how much. You do not have to share your name or photo.",
      "A local charity, imam or community ambassador checks it.",
      "Once it is checked, it shows on screens at masjids near you.",
    ],
    other: [
      "Ask them first. Only start a request with their permission.",
      "Start a fundraiser on LaunchGood for them and mark it as zakat eligible.",
      "A local charity, imam or community ambassador checks it.",
      "Once it is checked, it shows on screens at masjids near them.",
    ],
  },
  startButton: "Start on LaunchGood",
  startNote: "Free to start on LaunchGood",
  privacy: "Masjid screens never show names or photos of people in need.",
  talkHeading: "Not sure if you qualify?",
  talkText: "Speak to the imam or the masjid office. They can help you start the request.",
  policyLink: "Read LaunchGood's zakat rules",
};

export const REMOVE_PAGE = {
  heading: "Remove my number",
  text: "We'll delete your number and won't send you a message about this need.",
  button: "Remove my number",
  busy: "Removing…",
  doneHeading: "Your number has been removed",
  doneText: "We won't message you about this need. JazakAllahu khayran.",
};

/** The one message a follower receives when the need is met. */
export function metMessage(opts: { masjidName: string; sentence: string; people: number; raised: string; removeUrl: string }): string {
  const people = `${opts.people} ${plural(opts.people, "person", "people")}`;
  return (
    `Alhamdulillah! The need you followed near ${opts.masjidName} has been met: ${opts.sentence} ` +
    `${people} gave ${opts.raised}. JazakAllahu khayran.\n\n` +
    `Remove my number: ${opts.removeUrl}`
  );
}

// ---------- Masjid dashboard (admin link) ----------

export const DASHBOARD = {
  title: "Your screen's impact",
  headline: (met: number) => `Your community helped meet ${met} zakat ${plural(met, "need", "needs")} this month.`,
  cards: {
    metOnScreen: "Needs met",
    people: "People who scanned",
    scans: "Scans this month",
    waiting: "Still waiting nearby",
  },
  screenOn: (ago: string) => `Screen is on · last seen ${ago}`,
  screenOff: (since: string) => `Screen is off since ${since}. Check the TV or internet.`,
  screenNeverSeen: "Your screen hasn't been opened yet. Open your link on the masjid's TV.",
  screenPaused: "Your screen is paused.",
  chartScans: "Scans over the last 4 weeks",
  chartBusiest: "Busiest times",
  chartNeeds: "Needs your community helped",
  moneyLabel: "Raised for needs shown on your screen",
  followers: (n: number) => `${n} ${plural(n, "person is", "people are")} waiting for a message when a need is met`,
  buttons: {
    share: "Share your impact",
    poster: "Print poster",
    settings: "Edit settings",
    pause: "Pause screen",
    resume: "Resume screen",
  },
  referHeading: "Know someone who needs help?",
  referText: "Send them to zakat.com. We check their case for you.",
  referButton: "Refer someone",
  referUrl: "https://zakat.com",
  empty: "Your screen is set up. The first scans will appear here.",
  demoData: "Demo data: scan numbers include sample scans for this demo.",
};

export const SHARE_CARD = {
  line: (masjid: string, met: number) => `${masjid}'s community helped meet ${met} local zakat ${plural(met, "need", "needs")} this month.`,
  brand: BRAND.name,
};

// ---------- Install guide ----------

export const INSTALL = {
  heading: "How to put it on our TV",
  intro: "About 5 minutes. Most masjids don't need any new equipment.",
  options: {
    smartTv: "Smart TV with a browser",
    noBrowser: "TV without a browser",
    signage: "Prayer-time or signage software",
    laptop: "Laptop or small computer",
    usb: "Screen that only plays slides from a USB stick",
  },
  usbText: "A live page won't run there. Print the poster instead.",
  posterButton: "Print a poster",
};

// ---------- Community page ----------

export const COMMUNITY = {
  headline: (area: string) => `${area} masjids helping neighbours together`,
  sub: (masjids: number, met: number) =>
    `${masjids} ${plural(masjids, "masjid", "masjids")} · ${met} ${plural(met, "need", "needs")} met this month`,
  mapHint: "Tap a masjid to see its numbers.",
  privacy: "Pins show masjids only. We never show where people in need live.",
  button: "Add your masjid",
  listHeading: "Participating masjids",
  listNote: "Listed alphabetically.",
  demoData: "Demo data",
  popup: {
    met: (n: number) => `${plural(n, "need", "needs")} met this month`,
    scans: (n: number) => `${plural(n, "scan", "scans")} this month`,
    open: (_n: number) => "still waiting nearby",
  },
};

// ---------- Poster (A4) ----------

export const POSTER = {
  headline: "People near this masjid need your zakat.",
  line: (_masjid: string) => "Scan to see them and give.",
  small: "Local Zakat Screen · Verified by LaunchGood",
};

// ---------- Demo tour (for reviewers and judges) ----------

/**
 * One guided path through the whole product. Paths can use {board} (demo board id),
 * {code} (its short code) and {need} (the first need on its screen); the tour fills them in.
 */
export type TourStep = { path: string; title: string; text: string; who: string };

export const DEMO_TOUR = {
  boardId: "demo-gta-5",
  heading: "Take the tour",
  intro: "Walk through Local Zakat Screen as a masjid admin, a worshipper with a phone, and the wider community. Every step uses a sample masjid in North York, so nothing here needs a login.",
  start: "Start the tour",
  barLabel: "Demo tour",
  back: "Back",
  next: "Next",
  finish: "Finish",
  allSteps: "All steps",
  exit: "Exit tour",
  stepOf: (n: number, total: number) => `Step ${n} of ${total}`,
  offPath: "You've left the tour path.",
  returnTo: "Return to the tour",
  readOnly: "Demo dashboard: settings are read-only here. A real masjid changes them from its private admin link.",
  sampleNote: "The main screen shows live campaigns from LaunchGood. Only the demo dashboard and demo masjids use sample data.",
  opsNote: "There is also a password-protected operator page (/ops) for approving masjids and reissuing lost admin links. Ask the team for access.",
  steps: [
    { path: "/", who: "Masjid admin", title: "Open the screen", text: "One page, no setup: the home page already shows verified needs near you. Type a postcode to change the area. The gear button names the screen and saves a TV link. No account." },
    { path: "/m/{code}", who: "The masjid TV", title: "The TV screen (several needs)", text: "A saved screen on the masjid's TV: verified needs nearby, each with its own QR code. It moves on by itself and needs no mouse." },
    { path: "/m/{code}?layout=single", who: "The masjid TV", title: "One need at a time", text: "The other screen style: one need, large and easy to scan from across the room." },
    { path: "/n/{board}/{need}", who: "Worshipper's phone", title: "After scanning a QR code", text: "The phone page a QR code opens. Give on LaunchGood, or ask for one message when the need is met." },
    { path: "/m/{code}?demo=celebrate", who: "The masjid TV", title: "When a need is met", text: "When a need reaches 100%, the screen celebrates for 15 seconds." },
    { path: "/demo/dashboard", who: "Masjid admin", title: "The masjid's dashboard", text: "What the masjid sees from its private link: needs met, scans, busiest times, whether the TV is on, and a share image." },
    { path: "/poster/{code}", who: "Masjid admin", title: "Printable poster", text: "For screens that only play USB slides: an A4 poster whose QR code opens the live list of needs." },
    { path: "/n/{code}", who: "Worshipper's phone", title: "The poster's phone list", text: "What the poster's QR code opens: every current need near the masjid." },
    { path: "/community/gta", who: "The wider community", title: "Masjids together", text: "A public map of participating masjids in the area and what they met together this month. Masjid pins only, no ranking." },
  ] as TourStep[],
};

// ---------- Demo tour as a system map (concept, /demo/flow) ----------

/**
 * The same nine tour steps, drawn as one connected system. `step` is the 1-based tour step
 * a node opens; nodes without a step (LaunchGood, the one message) are context only.
 */
export type FlowLane = "admin" | "tv" | "phone" | "beyond";
export type FlowNode = { id: string; lane: FlowLane; row: number; step?: number; title: string; text: string; art: string };
export type FlowEdge = { from: string; to: string; label: string; optional?: boolean };

export const DEMO_FLOW = {
  eyebrow: "Demo tour · system map",
  heading: "How it works, from screen to impact",
  intro: "Each part passes something to the next: a link, a QR code, a donation, a met need. Follow the lines from the masjid admin to the wider community. Tap any numbered card to open it.",
  start: "Start at step 1",
  legendStep: "Tour stop: tap to open",
  legendContext: "Happens outside the app",
  legendOptional: "Optional path",
  loopNote: "Then the next need moves up, and it starts again.",
  lanes: {
    admin: { title: "Masjid admin", sub: "Sets it up once" },
    tv: { title: "The masjid TV", sub: "Runs by itself" },
    phone: { title: "Worshipper's phone", sub: "Scans and gives" },
    beyond: { title: "Beyond the masjid", sub: "LaunchGood and the area" },
  } as Record<FlowLane, { title: string; sub: string }>,
  nodes: [
    { id: "setup", lane: "admin", row: 1, step: 1, art: "setup", title: "Open the screen", text: "One page. Needs show straight away; name and save from the gear." },
    { id: "board", lane: "tv", row: 2, step: 2, art: "board", title: "Several needs", text: "Nearby needs, each with a QR code." },
    { id: "poster", lane: "admin", row: 2, step: 7, art: "poster", title: "Printable poster", text: "For screens that can't run a live page." },
    { id: "spotlight", lane: "tv", row: 3, step: 3, art: "spotlight", title: "One need at a time", text: "One need at a time, easy to scan." },
    { id: "list", lane: "phone", row: 3, step: 8, art: "list", title: "Poster's phone list", text: "Every current need near the masjid." },
    { id: "need", lane: "phone", row: 5, step: 4, art: "phone", title: "After scanning", text: "One need, one button to give." },
    { id: "launchgood", lane: "beyond", row: 6, art: "launchgood", title: "LaunchGood", text: "The donation goes straight to the verified campaign." },
    { id: "message", lane: "phone", row: 7, art: "message", title: "One message", text: "Followers hear once when the need is met." },
    { id: "celebrate", lane: "tv", row: 7, step: 5, art: "celebrate", title: "Need met", text: "The screen celebrates for 15 seconds." },
    { id: "dashboard", lane: "admin", row: 8, step: 6, art: "dashboard", title: "Masjid dashboard", text: "Needs met, scans, and whether the TV is on." },
    { id: "community", lane: "beyond", row: 9, step: 9, art: "community", title: "Masjids together", text: "What the area met together." },
  ] as FlowNode[],
  edges: [
    { from: "setup", to: "board", label: "screen link" },
    { from: "setup", to: "poster", label: "or print", optional: true },
    { from: "board", to: "spotlight", label: "or", optional: true },
    { from: "poster", to: "list", label: "QR scan" },
    { from: "spotlight", to: "need", label: "QR scan" },
    { from: "list", to: "need", label: "tap a need" },
    { from: "need", to: "launchgood", label: "donation" },
    { from: "need", to: "message", label: "follow", optional: true },
    { from: "launchgood", to: "celebrate", label: "need reaches 100%" },
    { from: "launchgood", to: "message", label: "need met" },
    { from: "celebrate", to: "dashboard", label: "scans and met needs" },
    { from: "dashboard", to: "community", label: "share image" },
  ] as FlowEdge[],
};


/* ---------- v2 pilot: which campaigns a screen shows (shared by API and web) ---------- */

export interface ScreenFiltersLike {
  mode: "broad" | "curated";
  hidden: string[];
  venueVerified: string[];
  onlyVenueVerified: boolean;
  accountIds: string[];
  onlyAccounts: boolean;
}

export const BROAD_FILTERS: ScreenFiltersLike = {
  mode: "broad", hidden: [], venueVerified: [], onlyVenueVerified: false, accountIds: [], onlyAccounts: false,
};

/** Broad = every campaign found for the area. Curated = minus hidden ones, then any switched-on pilot filter. */
export function applyScreenFilters<T extends { id: string; accountId: string }>(needs: T[], f: ScreenFiltersLike | null | undefined): T[] {
  if (!f || f.mode !== "curated") return needs;
  const hidden = new Set(f.hidden);
  const checked = new Set(f.venueVerified);
  const accounts = new Set(f.accountIds.map((a) => a.trim().toUpperCase()).filter(Boolean));
  return needs.filter(
    (n) =>
      !hidden.has(n.id) &&
      (!f.onlyVenueVerified || checked.has(n.id)) &&
      (!f.onlyAccounts || accounts.has(n.accountId.toUpperCase())),
  );
}
export { setQueryParams, campaignQrUrl, QR_SRC } from "./qr-url";
