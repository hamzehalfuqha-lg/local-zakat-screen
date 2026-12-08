import { pgTable, text, integer, doublePrecision, timestamp, serial } from "drizzle-orm/pg-core";

export const boardsTable = pgTable("boards", {
  id: text("id").primaryKey(),
  masjidName: text("masjid_name").notNull(),
  postalCode: text("postal_code").notNull(),
  radiusKm: integer("radius_km").notNull(),
  layout: text("layout", { enum: ["single", "board"] }).notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  placeName: text("place_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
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
export const scansTable = pgTable("scans", {
  id: serial("id").primaryKey(),
  boardId: text("board_id").notNull(),
  campaignId: text("campaign_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Scan = typeof scansTable.$inferSelect;
