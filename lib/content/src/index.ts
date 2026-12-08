/**
 * Every user-facing line of Spread the Cloth, in one place.
 * Edit wording here; the web app and the API server both read this file.
 *
 * Rules: always "donation", never "gift". Never say Bilal collected zakat.
 * Never mention gender in the story. No names or photos of people in need.
 * No guilt-based wording.
 */

export const ARABIC_LINE = "فبسط بلال ثوبه";

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const BRAND = {
  name: "Spread the Cloth",
  tagline: "Verified local zakat needs on your masjid's screen",
  tabTitle: "Spread the Cloth · Verified local zakat on your masjid's screen",
  verifiedFooter: "Verified zakat-eligible needs on LaunchGood",
};

// ---------- Setup page (masjid admins) ----------

export const SETUP = {
  eyebrow: "For masjid admins and boards",
  arabic: ARABIC_LINE,
  headline: "Spread the cloth in your masjid.",
  body: "On the day of Eid, Bilal spread his cloth on the ground. The people gave what they had, and every bit of it went to those in need. Your masjid's screen can be that cloth today. It shows verified zakat needs from your own neighbourhood, and anyone can give in seconds.",
  steps: [
    "Tell us where your masjid is.",
    "Open your link on the masjid's screen.",
    "Leave it running. Your community does the rest.",
  ],
  labels: {
    masjidName: "Masjid name",
    postalCode: "Postcode or ZIP code",
    radius: "How far to look (km)",
    layout: "Screen style",
  },
  layouts: {
    board: { name: "Board", description: "Several needs at once, with your community's progress" },
    single: { name: "Spotlight", description: "One need at a time, large and easy to scan" },
  },
  button: "Spread the cloth",
  buttonBusy: "Finding your masjid…",
  underButton: "Free · No account needed · Takes about 2 minutes",
  demoLink: "See it in a Toronto masjid",
  tourLink: "Take the full demo tour",
  /** Board shown by the demo link (a sample North York masjid). */
  demoBoardId: "demo-gta-5",
  postcodeError: "We couldn't find that postcode. Try the first part, like M5V or 48126.",
  errors: {
    name: "Please enter the masjid name.",
    nameTooLong: "Masjid name must be 60 characters or fewer.",
    postcode: "Please enter a postcode or ZIP code.",
    radius: "How far to look must be between 1 and 100 km.",
    generic: "Something went wrong. Please try again.",
  },
};

// ---------- Setup result ----------

export const SETUP_RESULT = {
  headline: "Your cloth is spread.",
  found: (needs: number, km: number, place: string) =>
    `We found ${needs} verified ${plural(needs, "need", "needs")} within ${km} km of ${place}.`,
  shortLinkHeading: "Type this on your masjid's screen",
  openHere: "Open on this screen",
  copyLink: "Copy link",
  copied: "Copied",
  printPoster: "Print a poster",
  privateHeading: "Save your private admin link",
  privateText: "This is the only way to change settings and see your masjid's impact. Keep it somewhere safe.",
  copyPrivate: "Copy private link",
  installLink: "How do I get this on our TV?",
};

// ---------- TV screen ----------

export const TV = {
  header: "Your neighbours are waiting.",
  near: (masjid: string) => `Verified zakat needs near ${masjid}`,
  toGo: "to go",
  of: (goal: string) => `of ${goal}`,
  people: (n: number) => `${n} ${plural(n, "person from this community has", "people from this community have")} given`,
  qrLabel: "Scan to give your zakat",
  urgent: (when: string | null) => (when ? `Urgent · needed by ${when}` : "Urgent"),
  urgentToday: "Urgent · needed today",
  /** Shown at 80% funded or more. */
  almostThere: "Almost there. Help close it today.",
  almostThereAt: 80,
  sideHeading: "Your community this month",
  sideStats: (met: number, gave: number, waiting: number) => [
    `${met} ${plural(met, "need", "needs")} met`,
    `${gave} ${plural(gave, "person", "people")} gave`,
    `${waiting} ${plural(waiting, "neighbour", "neighbours")} still waiting`,
  ],
  recentlyMetHeading: "Met by this community",
  metOn: (date: string) => `Met ${date}`,
  metTotals: (raised: string, people: number) => (people > 0 ? `${raised} · ${people} ${plural(people, "person", "people")} gave` : raised),
  footerRight: BRAND.verifiedFooter,
  paused: "This screen is paused by the masjid.",
  offline: "Reconnecting. The cloth is still spread.",
  loading: "Spreading the cloth…",
  notFound: "This screen could not be found",
  notFoundSub: "Please create a new screen link from the setup page.",
  noCode: (code: string) => `No screen with the code ${code}`,
  noCodeSub: "Check the code on the setup page.",
  pageOf: (n: number, total: number) => `${n} of ${total}`,
};

/** Full-screen rotation cards: 12 seconds each, one per full rotation, in this order. */
export type RotationCard =
  | { kind: "story"; arabic: string; english: string; closing: string; source: string; reviewStatus: "PENDING SCHOLAR REVIEW" | "APPROVED" }
  | { kind: "line"; large: string; small?: string };

export const ROTATION_CARDS: RotationCard[] = [
  {
    kind: "story",
    reviewStatus: "PENDING SCHOLAR REVIEW",
    arabic: ARABIC_LINE,
    english: "On the day of Eid, Bilal spread his cloth on the ground. The people gave what they had, rings, earrings, whatever was in their hands, and all of it went to those in need.",
    closing: "This screen is your masjid's cloth.",
    source: "From Sahih al-Bukhari and Sahih Muslim",
  },
  { kind: "line", large: "The person you help may live on your street.", small: "Every need here is a neighbour, verified by LaunchGood." },
  { kind: "line", large: "Zakat that stays close to home.", small: "Scan any need on this screen and give in seconds." },
  { kind: "line", large: "[Line about zakat, to be approved by our scholar]" },
];

export const CELEBRATION = {
  large: "Alhamdulillah. The cloth is full.",
  under: "This community met a neighbour's need.",
  totals: (raised: string, people: number) => (people > 0 ? `${raised} · ${people} ${plural(people, "person", "people")} gave` : raised),
};

export const EMPTY_STATE = {
  large: "No verified needs near you right now, alhamdulillah.",
  small: "Know a neighbour who is struggling? Refer them, quietly and with dignity.",
  qrLabel: "Refer someone at zakat.com",
  referUrl: "https://zakat.com",
};

/**
 * Need sentence: "[A mother of three], [8 km] from this masjid, needs help [to keep her home]."
 * Past tense once the need is met.
 */
export function needSentence(who: string | null, distance: string, purpose: string | null, met = false): string {
  const verb = met ? "needed help" : "needs help";
  return `${who ?? "A neighbour"}, ${distance} from this masjid, ${verb}${purpose ? ` ${purpose}` : ""}.`;
}

// ---------- Phone page after a scan ----------

export const NEED_PAGE = {
  topLine: (masjid: string) => `From the cloth at ${masjid}`,
  toGo: (amount: string) => `${amount} to go`,
  met: "Met, alhamdulillah",
  raisedOf: (raised: string, goal: string) => `${raised} of ${goal} raised`,
  giveButton: "Give your zakat on LaunchGood",
  giveNote: "Verified zakat-eligible need · you give directly on LaunchGood",
  followHeading: "Want to know when the cloth is full?",
  followText: "We'll send you one message when this need is met.",
  fieldLabel: "WhatsApp or mobile number",
  fieldPlaceholder: "416 555 0123",
  consent: "I agree to receive one message when this need is met. I can reply STOP at any time.",
  followButton: "Tell me when it's met",
  followBusy: "Saving…",
  privacy: "We only use your number for this one message. It is never shown to anyone.",
  confirmation: "JazakAllahu khayran. We'll let you know when your community meets this need.",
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
    `Alhamdulillah, the cloth is full. The need you followed near ${opts.masjidName} has been met: ${opts.sentence} ` +
    `${people} gave ${opts.raised}. JazakAllahu khayran for standing with your neighbour.\n\n` +
    `Remove my number: ${opts.removeUrl}`
  );
}

// ---------- Masjid dashboard (admin link) ----------

export const DASHBOARD = {
  title: "Your masjid's cloth",
  headline: (met: number) => `Your community met ${met} ${plural(met, "neighbour's need", "neighbours' needs")} this month.`,
  cards: {
    metOnScreen: "Needs met while on your screen",
    people: "People who stopped to scan",
    scans: "Scans this month",
    waiting: "Neighbours still waiting nearby",
  },
  screenOn: (ago: string) => `Your screen is on · last seen ${ago}`,
  screenOff: (since: string) => `Your screen has been off since ${since}. Check the TV or its internet.`,
  screenNeverSeen: "Your screen hasn't been opened yet. Open your link on the masjid's screen.",
  screenPaused: "Your screen is paused.",
  chartScans: "Scans over the last 4 weeks",
  chartBusiest: "Your busiest times",
  chartNeeds: "Needs your community helped",
  moneyLabel: "Raised for needs shown on your screen",
  followers: (n: number) => `${n} ${plural(n, "person is", "people are")} waiting to hear when a need is met`,
  buttons: {
    share: "Share your masjid's impact",
    poster: "Print a poster",
    settings: "Edit screen settings",
    pause: "Pause screen",
    resume: "Resume screen",
  },
  referHeading: "Know someone in your community who needs help?",
  referText: "Send them to zakat.com. We verify their case so your team doesn't have to.",
  referButton: "Refer a case",
  referUrl: "https://zakat.com",
  empty: "Your cloth is spread. The first scans will appear here.",
  demoData: "Demo data: scan numbers include sample scans for this demo.",
};

export const SHARE_CARD = {
  line: (masjid: string, met: number) => `${masjid}'s community met ${met} ${plural(met, "neighbour's need", "neighbours' needs")} this month.`,
  arabic: ARABIC_LINE,
  brand: BRAND.name,
};

// ---------- Install guide ----------

export const INSTALL = {
  heading: "Get it on your screen",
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
  headline: "One cloth, many masjids.",
  sub: (masjids: number, area: string, met: number) =>
    `Together, ${masjids} ${area} ${plural(masjids, "masjid", "masjids")} met ${met} ${plural(met, "neighbour's need", "neighbours' needs")} this month.`,
  mapHint: "Tap a masjid to see its community's progress.",
  privacy: "Pins show masjids only. We never show where people in need live.",
  button: "Bring the cloth to your masjid",
  listHeading: "Participating masjids",
  listNote: "Listed alphabetically.",
  demoData: "Demo data",
  popup: {
    met: (n: number) => `${plural(n, "need", "needs")} met this month`,
    scans: (n: number) => `${plural(n, "scan", "scans")} this month`,
    open: (n: number) => `${plural(n, "neighbour", "neighbours")} still waiting nearby`,
  },
};

// ---------- Poster (A4) ----------

export const POSTER = {
  arabic: ARABIC_LINE,
  headline: "Your neighbours are waiting.",
  line: (masjid: string) => `Scan to see verified zakat needs near ${masjid} and give in seconds.`,
  small: "Spread the Cloth · Verified by LaunchGood",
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
  intro: "Walk through Spread the Cloth as a masjid admin, a worshipper with a phone, and the wider community. Every step uses a sample masjid in North York, so nothing here needs a login.",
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
  sampleNote: "All needs are sample data shaped like LaunchGood campaigns. Scan numbers include demo scans.",
  opsNote: "There is also a password-protected operator page (/ops) for approving masjids and reissuing lost admin links. Ask the team for access.",
  steps: [
    { path: "/", who: "Masjid admin", title: "Set up a screen", text: "A masjid admin enters a name and postcode. No account. Try it with any Canadian postcode or US ZIP code, or press Next to use the sample masjid." },
    { path: "/b/{board}", who: "The masjid TV", title: "The TV screen (Board style)", text: "What the masjid's TV shows: verified needs nearby, each with its own QR code. It rotates by itself and needs no mouse." },
    { path: "/b/{board}?layout=single", who: "The masjid TV", title: "Spotlight style", text: "The other screen style: one need at a time, large and easy to scan from across the room." },
    { path: "/b/{board}?card=story", who: "The masjid TV", title: "The story card", text: "Once per rotation a full-screen card appears. This one tells the story of Bilal's cloth. (Pending scholar review.)" },
    { path: "/b/{board}?demo=celebrate", who: "The masjid TV", title: "When a need is met", text: "When a need reaches 100%, the screen celebrates for 15 seconds." },
    { path: "/n/{board}/{need}", who: "Worshipper's phone", title: "After scanning a QR code", text: "The phone page a QR code opens. Give on LaunchGood, or ask for one message when the need is met." },
    { path: "/demo/dashboard", who: "Masjid admin", title: "The masjid's dashboard", text: "What the masjid sees from its private link: needs met, scans, busiest times, whether the TV is on, and a share image." },
    { path: "/poster/{code}", who: "Masjid admin", title: "Printable poster", text: "For screens that only play USB slides: an A4 poster whose QR code opens the live list of needs." },
    { path: "/n/{code}", who: "Worshipper's phone", title: "The poster's phone list", text: "What the poster's QR code opens: every current need near the masjid." },
    { path: "/community/gta", who: "The wider community", title: "One cloth, many masjids", text: "A public map of participating masjids in the area and what they met together this month. Masjid pins only, no ranking." },
  ] as TourStep[],
};

// ---------- Demo tour as a system map (concept, /demo/flow) ----------

/**
 * The same ten tour steps, drawn as one connected system. `step` is the 1-based tour step
 * a node opens; nodes without a step (LaunchGood, the one message) are context only.
 */
export type FlowLane = "admin" | "tv" | "phone" | "beyond";
export type FlowNode = { id: string; lane: FlowLane; row: number; step?: number; title: string; text: string; art: string };
export type FlowEdge = { from: string; to: string; label: string; optional?: boolean };

export const DEMO_FLOW = {
  eyebrow: "Demo tour · system map",
  heading: "One cloth, followed thread by thread.",
  intro: "Every part of Spread the Cloth hands something to the next: a link, a QR code, a donation, a met need. Follow the gold thread from the masjid admin to the wider community. Tap any numbered stop to open it.",
  start: "Start at step 1",
  listLink: "See the steps as a list",
  legendStep: "Tour stop: tap to open",
  legendContext: "Happens outside the app",
  legendOptional: "Optional path",
  loopNote: "Then the next need moves up, and the cloth is spread again.",
  lanes: {
    admin: { title: "Masjid admin", sub: "Sets it up once" },
    tv: { title: "The masjid TV", sub: "Runs by itself" },
    phone: { title: "Worshipper's phone", sub: "Scans and gives" },
    beyond: { title: "Beyond the masjid", sub: "LaunchGood and the area" },
  } as Record<FlowLane, { title: string; sub: string }>,
  nodes: [
    { id: "setup", lane: "admin", row: 1, step: 1, art: "setup", title: "Set up a screen", text: "Name and postcode. No account." },
    { id: "board", lane: "tv", row: 2, step: 2, art: "board", title: "Board style", text: "Nearby needs, each with a QR code." },
    { id: "poster", lane: "admin", row: 2, step: 8, art: "poster", title: "Printable poster", text: "For screens that can't run a live page." },
    { id: "spotlight", lane: "tv", row: 3, step: 3, art: "spotlight", title: "Spotlight style", text: "One need at a time, easy to scan." },
    { id: "list", lane: "phone", row: 3, step: 9, art: "list", title: "Poster's phone list", text: "Every current need near the masjid." },
    { id: "story", lane: "tv", row: 4, step: 4, art: "story", title: "The story card", text: "Bilal's cloth, once per rotation." },
    { id: "need", lane: "phone", row: 5, step: 6, art: "phone", title: "After scanning", text: "One need, one button to give." },
    { id: "launchgood", lane: "beyond", row: 6, art: "launchgood", title: "LaunchGood", text: "The donation goes straight to the verified campaign." },
    { id: "message", lane: "phone", row: 7, art: "message", title: "One message", text: "Followers hear once when the need is met." },
    { id: "celebrate", lane: "tv", row: 7, step: 5, art: "celebrate", title: "The cloth is full", text: "The screen celebrates for 15 seconds." },
    { id: "dashboard", lane: "admin", row: 8, step: 7, art: "dashboard", title: "Masjid dashboard", text: "Needs met, scans, and whether the TV is on." },
    { id: "community", lane: "beyond", row: 9, step: 10, art: "community", title: "One cloth, many masjids", text: "What the area met together." },
  ] as FlowNode[],
  edges: [
    { from: "setup", to: "board", label: "screen link" },
    { from: "setup", to: "poster", label: "or print", optional: true },
    { from: "board", to: "spotlight", label: "or", optional: true },
    { from: "poster", to: "list", label: "QR scan" },
    { from: "spotlight", to: "story", label: "rotates in" },
    { from: "story", to: "need", label: "QR scan" },
    { from: "list", to: "need", label: "tap a need" },
    { from: "need", to: "launchgood", label: "donation" },
    { from: "need", to: "message", label: "follow", optional: true },
    { from: "launchgood", to: "celebrate", label: "need reaches 100%" },
    { from: "launchgood", to: "message", label: "need met" },
    { from: "celebrate", to: "dashboard", label: "scans and met needs" },
    { from: "dashboard", to: "community", label: "share image" },
  ] as FlowEdge[],
};
