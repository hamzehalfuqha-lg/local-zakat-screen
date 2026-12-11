import { pgTable, text, integer, doublePrecision, timestamp, serial, boolean, index, jsonb } from "drizzle-orm/pg-core";

export const boardsTable = pgTable("boards", {
  id: text("id").primaryKey(),
  masjidName: text("masjid_name").notNull(),
  postalCode: text("postal_code").notNull(),
  radiusKm: integer("radius_km").notNull(),
  layout: text("layout", { enum: ["single", "board", "vertical", "horizontal"] }).notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  placeName: text("place_name").notNull(),
  /** Short, TV-remote-friendly code for /m/:code, e.g. ALNOOR. Uppercase, unique. */
  shortCode: text("short_code").unique(),
  /** SHA-256 of the private admin link token. The token itself is shown once and never stored. */
  adminTokenHash: text("admin_token_hash").unique(),
  /** Unlisted by default. Only approved boards may appear on public pages (approved on /ops). */
  approved: boolean("approved").notNull().default(false),
  /** Set by the masjid admin; the TV shows a calm "paused" card instead of needs. */
  paused: boolean("paused").notNull().default(false),
  /** Sample masjid seeded for the demo (labelled "Demo data" on public pages). */
  isDemo: boolean("is_demo").notNull().default(false),
  /** Last heartbeat from the TV (sent every 5 minutes while the screen is open). */
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** v2 preview screens only (null on v1 boards): what was typed in the area box, e.g. "M1K" or "Scarborough". */
  nearQuery: text("near_query"),
  /** v2: venue accent colour, #rrggbb. */
  brandColor: text("brand_color"),
  /** v2: venue logo as a small data URL (resized in the browser to max 480px, ~100 KB). */
  logo: text("logo"),
  /** v2: the venue's own LaunchGood campaign. Null = find it from the venue name; "none" = don't show; else campaign ID/slug. */
  hostCampaign: text("host_campaign"),
  /** v2: true = zakat needs only (default), false = all local needs. */
  zakatOnly: boolean("zakat_only").notNull().default(true),
  /** v2 pilot: which campaigns the screen shows (broad / curated, hidden ids, optional filters). Null = broad. */
  screenFilters: jsonb("screen_filters").$type<{
    mode: "broad" | "curated";
    hidden: string[];
    venueVerified: string[];
    onlyVenueVerified: boolean;
    accountIds: string[];
    onlyAccounts: boolean;
  }>(),
});

export type Board = typeof boardsTable.$inferSelect;
export type InsertBoard = typeof boardsTable.$inferInsert;

/** Cache of Nominatim lookups, keyed by normalised query string. */
export const geocodeCacheTable = pgTable("geocode_cache", {
  query: text("query").primaryKey(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  placeName: text("place_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type GeocodeCacheRow = typeof geocodeCacheTable.$inferSelect;

/** One row per QR scan (repeat hits from the same device within 10 s are collapsed before insert). */
export const scansTable = pgTable(
  "scans",
  {
    id: serial("id").primaryKey(),
    boardId: text("board_id").notNull(),
    campaignId: text("campaign_id").notNull(),
    /** Anonymous random cookie ID of the phone (for "unique people"); null for scans logged before M4. */
    visitorId: text("visitor_id"),
    /** Seeded demo scans, labelled "Demo data" on the dashboard. */
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("scans_board_created_idx").on(t.boardId, t.createdAt)],
);

export type Scan = typeof scansTable.$inferSelect;

/** When each campaign was first seen at 100% funded (drives "Recently met" dates and the monthly count). */
export const metNeedsTable = pgTable("met_needs", {
  campaignId: text("campaign_id").primaryKey(),
  metAt: timestamp("met_at", { withTimezone: true }).notNull(),
});

/**
 * Plain, name-free screen copy for real LaunchGood campaigns, written once by AI and cached.
 * `sourceHash` is a hash of the title + tagline it was written from; a change triggers a rewrite.
 * `ok = false` means the AI judged the campaign unclear or unsuitable, so it is never shown.
 */
export const needCopyTable = pgTable("need_copy", {
  campaignId: text("campaign_id").primaryKey(),
  sourceHash: text("source_hash").notNull(),
  who: text("who"),
  purpose: text("purpose"),
  category: text("category"),
  ok: boolean("ok").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * AI-drawn card illustration per campaign (one-off, stored so it is drawn once).
 * Regenerated only when the campaign's screen copy changes (source_hash).
 */
export const needIconTable = pgTable("need_icon", {
  campaignId: text("campaign_id").primaryKey(),
  sourceHash: text("source_hash").notNull(),
  /** "ok" = image stored; "failed" = last try failed (retried after a while). */
  status: text("status", { enum: ["ok", "failed"] }).notNull(),
  /** Base64 JPEG. */
  image: text("image"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
