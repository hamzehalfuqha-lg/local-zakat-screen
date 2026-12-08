/**
 * The single place where a message leaves the app. No SMS/WhatsApp provider
 * is connected yet, so every message stays in the outbox as "not_sent".
 * To connect one later (e.g. Twilio), implement the call here and return
 * { status: "sent", providerId } or { status: "failed", detail }.
 */
export interface OutgoingMessage {
  /** E.164 number, e.g. +14165550123 */
  to: string;
  body: string;
}

export type SendResult =
  | { status: "sent"; providerId: string }
  | { status: "not_sent"; detail: string }
  | { status: "failed"; detail: string };

export async function sendMessage(_msg: OutgoingMessage): Promise<SendResult> {
  return { status: "not_sent", detail: "No SMS or WhatsApp provider connected yet" };
}
