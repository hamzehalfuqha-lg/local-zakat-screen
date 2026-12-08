import { pgTable, text, timestamp, serial, integer, boolean, unique, index } from "drizzle-orm/pg-core";

/**
 * "Tell me when this need is met". Stores only the number, the need, the board,
 * the consent text shown, and the time. Numbers are never shown in the app.
 */
export const followsTable = pgTable(
  "follows",
  {
    id: serial("id").primaryKey(),
    /** Normalised to +<country><number>. */
    phone: text("phone").notNull(),
    boardId: text("board_id").notNull(),
    campaignId: text("campaign_id").notNull(),
    consentText: text("consent_text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("follows_phone_board_campaign_unique").on(t.phone, t.boardId, t.campaignId),
    index("follows_campaign_idx").on(t.campaignId),
  ],
);

export type Follow = typeof followsTable.$inferSelect;

/**
 * One "need met" message per follow. Messages wait here until a provider is
 * connected (status not_sent); removing a number deletes its messages too.
 */
export const outboxTable = pgTable("outbox", {
  id: serial("id").primaryKey(),
  followId: integer("follow_id")
    .notNull()
    .unique()
    .references(() => followsTable.id, { onDelete: "cascade" }),
  boardId: text("board_id").notNull(),
  campaignId: text("campaign_id").notNull(),
  body: text("body").notNull(),
  /** not_sent (no provider yet) | sent | failed */
  status: text("status", { enum: ["not_sent", "sent", "failed"] }).notNull(),
  statusDetail: text("status_detail"),
  /** Created from the /ops "mark as met" demo button rather than real funding. */
  simulated: boolean("simulated").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

export type OutboxMessage = typeof outboxTable.$inferSelect;
