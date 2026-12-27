import { useEffect, useState } from "react";
import type { Order } from "@/data/mockData";
import { validateScheduledState } from "@/lib/payout-scheduled/storage";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";
import type { ScheduledAction, ScheduledDemoState, ScheduledEvent } from "@/lib/payout-scheduled/types";
import { LINKED_LEDGER_EVENT_ID, missingSales, refundTxId } from "@/lib/linkedEvent";
import type { RunnerPayment } from "@/lib/runnerPayments";
import type { PlatformFeePolicy } from "@/lib/platformFee";
import { DEMO_NOW, OPERATOR, demoSeed } from "./seed";

/**
 * The payout ledger (mock, this browser only). The admin payout pages own it; the organizer
 * screens of the linked event read it and add to it, which is what joins the two sides.
 */
export const PAYOUTS_STORAGE_KEY = "mytrails-payouts-v3";
const CHANGED = "mytrails-ledger-changed";
export interface Ledger { state: ScheduledDemoState; now: string }

export const freshLedger = (): Ledger => ({ state: structuredClone(demoSeed), now: DEMO_NOW });
export function loadLedger(): Ledger {
  try {
    const raw = localStorage.getItem(PAYOUTS_STORAGE_KEY);
    if (!raw) return freshLedger();
    const v = JSON.parse(raw);
    return { state: validateScheduledState(v.state), now: v.now ?? DEMO_NOW };
  } catch { return freshLedger(); }
}
export function saveLedger(ledger: Ledger): void {
  try { localStorage.setItem(PAYOUTS_STORAGE_KEY, JSON.stringify(ledger)); } catch { /* demo only */ }
  window.dispatchEvent(new Event(CHANGED));
}

/** Ledger as React state. Follows changes made elsewhere in this tab and in other tabs. */
export function useLedger(): [Ledger, (next: Ledger) => void] {
  const [ledger, setLedger] = useState(loadLedger);
  useEffect(() => {
    const refresh = () => setLedger(loadLedger());
    const onStorage = (e: StorageEvent) => { if (e.key === PAYOUTS_STORAGE_KEY || e.key === null) refresh(); };
    window.addEventListener(CHANGED, refresh);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener(CHANGED, refresh); window.removeEventListener("storage", onStorage); };
  }, []);
  return [ledger, (next) => { setLedger(next); saveLedger(next); }];
}

export const runAction = (event: ScheduledEvent, action: ScheduledAction, now: string): ScheduledEvent =>
  reduceScheduledEvent(event, action, { actor: ["approve", "return"].includes(action.type) ? "approver" : "operator", actorId: OPERATOR, now, singleAdmin: true });

export const linkedEvent = (ledger: Ledger): ScheduledEvent | undefined => ledger.state.events.find((e) => e.id === LINKED_LEDGER_EVENT_ID);

function withLinked(ledger: Ledger, change: (event: ScheduledEvent) => ScheduledEvent): Ledger {
  const event = linkedEvent(ledger);
  if (!event || event.closed) return ledger;
  const updated = change(event);
  return updated === event ? ledger : { ...ledger, state: { ...ledger.state, events: ledger.state.events.map((e) => (e.id === updated.id ? updated : e)) } };
}

/** Put any sale the organizer side knows about (new registration, paid upgrade) into the ledger. */
export function syncLinkedSales(ledger: Ledger, orders: Order[]): Ledger {
  return withLinked(ledger, (event) => {
    const missing = missingSales(event, orders, ledger.now);
    return missing.reduce((e, transaction) => runAction(e, { type: "add-transaction", transaction }, ledger.now), event);
  });
}

/**
 * Admin → Settings decides who pays the service fees. When it is the organizer, the fees come out of
 * every round finance has not locked yet; rounds already approved or transferred keep their amount.
 * A change of payer or price closes the running span and starts a new one from the last locked round.
 */
export function applyFeePolicy(ledger: Ledger, fee: PlatformFeePolicy): Ledger {
  const want = fee.payer === "organizer" ? { tiers: fee.tiers, processingRatePct: fee.processingRatePct } : undefined;
  let changed = false;
  const events = ledger.state.events.map((event) => {
    if (event.closed) return event;
    const spans = event.policy.organizerFees ?? [], open = spans.find((s) => !s.until);
    if (open ? want && JSON.stringify({ tiers: open.tiers, processingRatePct: open.processingRatePct }) === JSON.stringify(want) : !want) return event;
    changed = true;
    const locked = event.cycles.filter((c) => c.committed || ["approval", "ready", "failed"].includes(c.status)).map((c) => c.window.cutoffAt).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
    const kept = spans.flatMap((s) => (s.until ? [s] : locked && Date.parse(locked) > Date.parse(s.after) ? [{ ...s, until: locked }] : []));
    const organizerFees = want ? [...kept, { after: locked ?? "1970-01-01T00:00:00Z", ...want }] : kept;
    return { ...event, policy: { ...event.policy, organizerFees: organizerFees.length ? organizerFees : undefined } };
  });
  return changed ? { ...ledger, state: { ...ledger.state, events } } : ledger;
}

/** Finance has sent the refund to the runner: the money leaves the event's balance. */
export function payRunnerRefund(ledger: Ledger, payment: RunnerPayment): Ledger {
  return withLinked(ledger, (event) => {
    const id = refundTxId(payment.key);
    if (event.transactions.some((t) => t.id === id)) return event;
    return runAction(event, { type: "add-transaction", transaction: { id, kind: "refund", amountSatang: Math.round(payment.amount * 100), settledAt: ledger.now } }, ledger.now);
  });
}

/** The organizer changed the receiving account: finance must verify it before the next transfer. */
export function changeLinkedBank(ledger: Ledger, account: string): Ledger {
  return withLinked(ledger, (event) => (event.bankAccount === account ? event : runAction(event, { type: "change-bank", account }, ledger.now)));
}

const BANK_SHORT: Record<string, string> = { kbank: "KBank", scb: "SCB", bbl: "BBL", ktb: "KTB", bay: "BAY", tmb: "TTB", gsb: "GSB", uob: "UOB", cimb: "CIMB", lh: "LH" };
/** "KBank ···789-0" — how the payout pages write a receiving account. */
export const bankLabel = (info: { bank: string; accountNumber: string }): string =>
  `${BANK_SHORT[info.bank] ?? info.bank.toUpperCase()} ···${info.accountNumber.trim().slice(-5)}`;
