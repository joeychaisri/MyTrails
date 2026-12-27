/**
 * One organizer event that runs on the SAME money ledger as the admin payout queue.
 *
 * Everything else in the prototype is two separate samples: the organizer screens work out
 * payout rounds from order dates, the admin queue has its own made-up events. For this one
 * event (Doi Inthanon Trail Challenge, organizer event "1") both sides read and write one
 * ledger entry, so a demo can run end to end:
 *   organizer approves a refund → finance pays it in the admin queue →
 *   the organizer's order and next payout change; admin records a transfer → the organizer's
 *   round turns "Transferred" with the bank reference.
 *
 * Pure helpers only — the ledger itself is stored by views/admin/payouts/ledgerStore.
 */
import type { Order } from "@/data/mockData";
import type { ScheduledEvent, ScheduledTransaction } from "@/lib/payout-scheduled/types";

export const LINKED_ORGANIZER_EVENT_ID = "1";
export const LINKED_LEDGER_EVENT_ID = "org1-doi-inthanon";
export const isLinkedEvent = (organizerEventId?: string) => organizerEventId === LINKED_ORGANIZER_EVENT_ID;

// Same set the organizer order screens treat as "money collected".
const COLLECTED = new Set([
  "complete_trc_issued", "complete_receipt_issued", "complete_crn_issued", "complete_stripe_wait_receipt", "complete_wait_receipt",
  "complete_wait_trc", "complete_stripe_wait_trc", "complete_wait_crn", "complete_name_change_new", "name_change_receipt_issued",
  "complete_wns", "complete_wns_receipt", "edit_trc",
]);
const throughPlatform = (o: Order) => o.paymentMethod === "Stripe" || o.paymentMethod === "PromptPay";
/** Ticket money MyTrails collected for this order (also true while it is being refunded). */
export const collectedByPlatform = (o: Order) => throughPlatform(o) && (COLLECTED.has(o.status) || Boolean(o.refund && o.refund.status !== "cancelled"));

const iso = (timestamp: string) => `${timestamp.replace(" ", "T")}+07:00`;
export const saleTxId = (orderId: string) => `${LINKED_LEDGER_EVENT_ID}-sale-${orderId}`;
export const upgradeTxId = (orderId: string) => `${LINKED_LEDGER_EVENT_ID}-upgrade-${orderId}`;
export const refundTxId = (orderId: string) => `${LINKED_LEDGER_EVENT_ID}-refund-${orderId}`;

/**
 * The sale lines the ledger should hold for these orders. Sample orders keep their own date;
 * anything that happens live (a new registration, a paid upgrade) is stamped with the ledger's "now".
 */
export function saleTransactionsFor(orders: Order[], now: string): ScheduledTransaction[] {
  const out: ScheduledTransaction[] = [];
  for (const o of orders) {
    if (!collectedByPlatform(o)) continue;
    const change = o.distanceChange?.status === "completed" ? o.distanceChange : undefined;
    out.push({
      id: saleTxId(o.id), kind: "sale", registrationId: o.id,
      amountSatang: Math.round((change ? change.fromPrice : o.amount) * 100),
      settledAt: o.registrationId ? now : new Date(iso(o.timestamp)).toISOString(),
      ...(o.fees ? { feesSatang: { system: Math.round(o.fees.system * 100), processing: Math.round(o.fees.processing * 100) } } : {}),
    });
    if (change && change.difference > 0) out.push({ id: upgradeTxId(o.id), kind: "sale", registrationId: o.id, amountSatang: Math.round(change.difference * 100), settledAt: now, feesSatang: { system: 0, processing: 0 } });
  }
  return out;
}

/** Sale lines that are in `orders` but not yet in the ledger event. */
export const missingSales = (event: ScheduledEvent, orders: Order[], now: string): ScheduledTransaction[] => {
  const have = new Set(event.transactions.map((t) => t.id));
  return saleTransactionsFor(orders, now).filter((t) => !have.has(t.id));
};

/** Runner refunds the organizer approved that finance has not paid yet. */
export const refundsAwaitingFinance = (orders: Order[]) => orders.filter((o) => o.refund?.status === "approved");
