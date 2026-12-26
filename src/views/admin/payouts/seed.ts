import type { ScheduledAction, ScheduledDemoState, ScheduledEvent, ScheduledTransaction } from "@/lib/payout-scheduled/types";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";
import { mockOrders } from "@/data/mockData";
import { LINKED_LEDGER_EVENT_ID, saleTransactionsFor } from "@/lib/linkedEvent";

// Demo "today": Monday 25 Jan 2027, 12:00 Bangkok — a payout day.
// Every event is paid twice a month, on the 10th and the 25th (agreed 25 Dec 2026).
// Cut-off is this prototype's assumption: money settled on days 1–15 is paid on the 25th,
// money settled from the 16th to month-end is paid on the 10th of the next month.
// Runners pay the service fees on top of the ticket, so the ledger holds full ticket
// prices and nothing is deducted from the organizer.
export const DEMO_NOW = "2027-01-25T05:00:00Z";
// Seeded actions happen earlier the same morning (09:00 Bangkok).
const SEED_AT = "2027-01-25T02:00:00Z";
export const OPERATOR = "Admin (owner)";
export const APPROVER = OPERATOR;
export const RUN_NOW = { cycleId: "2027-01-25", payoutMonth: "2027-01", payDay: 25 } as const;
const RUN_PREV = { cycleId: "2027-01-10", payoutMonth: "2027-01", payDay: 10 } as const;
const RUN_NEXT = { cycleId: "2027-02-10", payoutMonth: "2027-02", payDay: 10 } as const;
// Settlement dates inside each run's period.
const IN_PREV = "2026-12-22T03:00:00Z"; // 16–31 Dec → paid 10 Jan
const IN_NOW = "2027-01-11T03:00:00Z";  // 1–15 Jan  → paid 25 Jan
const IN_NEXT = "2027-01-20T03:00:00Z"; // 16–31 Jan → paid 10 Feb

function sales(prefix: string, count: number, priceThb: number, date: string, start = 0): ScheduledTransaction[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-sale-${start + i}`, registrationId: `${prefix}-runner-${start + i}`, kind: "sale",
    amountSatang: priceThb * 100, settledAt: date,
  }));
}
const base = (id: string, name: string, organizer: string, bank: string, count: number, price: number, settled = IN_NOW): ScheduledEvent => ({
  id, name, organizer, policy: { payDay: 10, feePerParticipantSatang: 0, minimumParticipants: 0, countBasis: "ever-paid" },
  bankAccount: bank, bankVersion: 1, bankVerified: true, registrationClosed: false, eventEnded: false, pendingFinancialItems: 0,
  transactions: sales(id, count, price, settled), cycles: [], closed: false, activity: [],
});
const act = (e: ScheduledEvent, a: ScheduledAction, actor: "operator" | "approver" = "operator", now = SEED_AT) =>
  reduceScheduledEvent(e, a, { actor, actorId: actor === "operator" ? OPERATOR : APPROVER, now, singleAdmin: true });

const openNow = (e: ScheduledEvent) => act(act(e, { type: "generate-cycle", ...RUN_NOW }), { type: "cutoff", cycleId: RUN_NOW.cycleId });
// Paid in full on the 10 Jan run.
function paidPrev(e: ScheduledEvent, ref: string) {
  const at = "2027-01-10T02:00:00Z";
  e = act(e, { type: "generate-cycle", ...RUN_PREV }, "operator", at);
  e = act(e, { type: "cutoff", cycleId: RUN_PREV.cycleId }, "operator", at);
  e = act(e, { type: "submit", cycleId: RUN_PREV.cycleId }, "operator", at);
  e = act(e, { type: "approve", cycleId: RUN_PREV.cycleId }, "approver", "2027-01-10T02:30:00Z");
  return act(e, { type: "confirm-transfer", cycleId: RUN_PREV.cycleId, reference: ref, confirmedAt: "2027-01-10T04:00:00Z", evidenceName: `${ref}.pdf` }, "operator", "2027-01-10T04:00:00Z");
}

// The one event shared with the organizer side (organizer event "1"). Its sales are the organizer's
// own sample orders, so both sides show the same money: Dec registrations were paid on 10 Jan,
// 14–15 Jan registrations wait in today's 25 Jan run, later ones collect for 10 Feb.
function linkedSeed(): ScheduledEvent {
  const event: ScheduledEvent = {
    ...base(LINKED_LEDGER_EVENT_ID, "Doi Inthanon Trail Challenge", "Trail Events Co.", "KBank ···789-0", 0, 0),
    transactions: saleTransactionsFor(mockOrders, DEMO_NOW),
  };
  return openNow(paidPrev(event, "KB-0110-7890"));
}

function createSeed(): ScheduledDemoState {
  // 1. Ready for review
  const review = openNow(base("doi-inthanon", "Doi Inthanon Trail 2027", "Northern Trail Club", "KBank ···4821", 620, 1500));
  // 2. Second event ready for review
  const approval = openNow(base("khao-yai", "Khao Yai Ultra 2027", "Khao Yai Adventure Co.", "SCB ···7730", 450, 1800));
  // 3. Approved, ready to record the bank transfer
  let ready = openNow(base("chiang-dao", "Chiang Dao Night Run", "Siam Run Series", "BBL ···1056", 800, 900));
  ready = act(act(ready, { type: "submit", cycleId: RUN_NOW.cycleId }), { type: "approve", cycleId: RUN_NOW.cycleId }, "approver");
  // 4. Second round: paid on 10 Jan, 300 more runners joined in 1–15 Jan
  let growth = paidPrev(base("pong-yaeng", "Pong Yaeng Trail 2027", "Trail Events Co.", "KBank ···2290", 300, 1200, IN_PREV), "KB-0110-0087");
  growth.transactions.push(...sales("pong-yaeng", 300, 1200, IN_NOW, 300));
  growth = openNow(growth);
  // 5. Small event — no minimum under the per-runner model, so it is simply paid what it collected
  const small = openNow(base("phu-kradueng", "Phu Kradueng Fun Run", "Loei Outdoor", "KTB ···6612", 10, 450));
  // 6. 10 Jan run: bank rejected the approved transfer — still unpaid, carried over
  let failed = base("mae-hong-son", "Mae Hong Son Ridge Run", "Ridge Runners Thailand", "TTB ···3348", 520, 1600, IN_PREV);
  const prevAt = "2027-01-10T02:00:00Z";
  failed = act(failed, { type: "generate-cycle", ...RUN_PREV }, "operator", prevAt);
  failed = act(failed, { type: "cutoff", cycleId: RUN_PREV.cycleId }, "operator", prevAt);
  failed = act(failed, { type: "submit", cycleId: RUN_PREV.cycleId }, "operator", prevAt);
  failed = act(failed, { type: "approve", cycleId: RUN_PREV.cycleId }, "approver", prevAt);
  failed = act(failed, { type: "bank-failed", cycleId: RUN_PREV.cycleId, reason: "Receiving bank returned the transfer: account name does not match." }, "operator", "2027-01-10T05:00:00Z");
  // 7. Receiving account changed after approval — must re-verify and re-approve
  let bank = openNow(base("suan-phueng", "Suan Phueng Forest Run", "Ratchaburi Runners", "GSB ···9021", 510, 1100));
  bank = act(act(bank, { type: "submit", cycleId: RUN_NOW.cycleId }), { type: "approve", cycleId: RUN_NOW.cycleId }, "approver");
  bank = act(bank, { type: "change-bank", account: "KBank ···5512" });
  // 8. Bank credit that could not be matched to a registration
  const unmatched = openNow(base("doi-suthep", "Doi Suthep Vertical", "Chiang Mai Vertical Club", "SCB ···4410", 560, 1300));
  unmatched.pendingFinancialItems = 1;
  // 9. Refunds after money was already transferred: cancelled event, organizer must send money back
  let recovery = paidPrev(base("kanchanaburi", "Kanchanaburi River Trail (Cancelled)", "River Trail Events", "BAY ···7784", 300, 1000, IN_PREV), "BAY-0110-0412");
  recovery = act(recovery, { type: "add-transaction", transaction: { id: "kanchanaburi-refund-batch", kind: "refund", amountSatang: 6000000, settledAt: "2027-01-13T03:00:00Z" } }, "operator", "2027-01-13T03:00:00Z");
  recovery = openNow(recovery);
  recovery.registrationClosed = true; recovery.eventEnded = true;
  // 10. A few single refunds after the 10 Jan transfer — smaller than new sales, so they are netted off this round
  let netted = paidPrev(base("khao-kho", "Khao Kho Mountain Trail", "Phetchabun Trail Team", "KBank ···6630", 380, 1700, IN_PREV), "KB-0110-0131");
  netted.transactions.push(...sales("khao-kho", 40, 1700, IN_NOW, 380));
  netted = act(netted, { type: "add-transaction", transaction: { id: "khao-kho-refund-1", kind: "refund", amountSatang: 3 * 119000, settledAt: "2027-01-12T03:00:00Z" } }, "operator", "2027-01-12T03:00:00Z");
  netted = openNow(netted);
  // 11. Finished event, fully paid — ready to close the account
  const done = paidPrev(base("koh-chang", "Koh Chang Coastal Run", "Island Run Co.", "KBank ···3009", 520, 1000, IN_PREV), "KB-0110-0102");
  done.registrationClosed = true; done.eventEnded = true;
  // 12. Next run (10 Feb): still collecting, so amounts are estimates
  const huaHin = act(base("hua-hin", "Hua Hin Beach Run 2027", "Seaside Events Co.", "SCB ···2207", 700, 900, IN_NEXT), { type: "generate-cycle", ...RUN_NEXT });
  // 13. New event: first registrations, no payout round opened yet
  const setup = base("nan-highland", "Nan Highland Trail 2027", "Nan Mountain Runners", "KTB ···8820", 120, 1400, IN_NEXT);
  return { version: 1, events: [linkedSeed(), review, approval, ready, growth, small, failed, bank, unmatched, recovery, netted, done, huaHin, setup] };
}
export const demoSeed = createSeed();
