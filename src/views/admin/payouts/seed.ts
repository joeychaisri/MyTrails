import type { ScheduledAction, ScheduledDemoState, ScheduledEvent, ScheduledTransaction } from "@/lib/payout-scheduled/types";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";
import { GATEWAY_RATE } from "./shared";

// Demo "today": Saturday 7 Nov 2026, 12:00 Bangkok — the November payout day. Payout days are fixed (7th / 22nd).
export const DEMO_NOW = "2026-11-07T05:00:00Z";
// Seeded actions happen earlier the same morning (09:00 Bangkok).
const SEED_AT = "2026-11-07T02:00:00Z";
export const OPERATOR = "Admin (owner)";
export const APPROVER = OPERATOR;

function sales(prefix: string, count: number, priceThb: number, date: string, start = 0): ScheduledTransaction[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-sale-${start + i}`, registrationId: `${prefix}-runner-${start + i}`, kind: "sale",
    amountSatang: Math.round(priceThb * 100 * (1 - GATEWAY_RATE)), settledAt: date,
  }));
}
const base = (id: string, name: string, organizer: string, bank: string, count: number, price: number, payDay: 7 | 22 = 7): ScheduledEvent => ({
  id, name, organizer, policy: { payDay, feePerParticipantSatang: 1500, minimumParticipants: 500, countBasis: "ever-paid" },
  bankAccount: bank, bankVersion: 1, bankVerified: true, registrationClosed: false, eventEnded: false, pendingFinancialItems: 0,
  transactions: sales(id, count, price, "2026-10-12T03:00:00Z"), cycles: [], closed: false, activity: [],
});
const act = (e: ScheduledEvent, a: ScheduledAction, actor: "operator" | "approver" = "operator", now = SEED_AT) =>
  reduceScheduledEvent(e, a, { actor, actorId: actor === "operator" ? OPERATOR : APPROVER, now, singleAdmin: true });

const openNov = (e: ScheduledEvent) => act(act(e, { type: "generate-cycle", cycleId: "nov-2026", payoutMonth: "2026-11" }), { type: "cutoff", cycleId: "nov-2026" });
function paidOct(e: ScheduledEvent, ref: string) {
  e.transactions = e.transactions.map(t => ({ ...t, settledAt: "2026-09-14T03:00:00Z" }));
  const at = "2026-10-07T02:00:00Z";
  e = act(e, { type: "generate-cycle", cycleId: "oct-2026", payoutMonth: "2026-10" }, "operator", at);
  e = act(e, { type: "cutoff", cycleId: "oct-2026" }, "operator", at);
  e = act(e, { type: "submit", cycleId: "oct-2026" }, "operator", at);
  e = act(e, { type: "approve", cycleId: "oct-2026" }, "approver", "2026-10-07T02:30:00Z");
  return act(e, { type: "confirm-transfer", cycleId: "oct-2026", reference: ref, confirmedAt: "2026-10-07T04:00:00Z", evidenceName: `${ref}.pdf` }, "operator", "2026-10-07T04:00:00Z");
}

function createSeed(): ScheduledDemoState {
  // 1. Ready for Operator review
  const review = openNov(base("doi-inthanon", "Doi Inthanon Trail 2026", "Northern Trail Club", "KBank ···4821", 620, 1500));
  // 2. Second event ready for review
  const approval = openNov(base("khao-yai", "Khao Yai Ultra 2026", "Khao Yai Adventure Co.", "SCB ···7730", 450, 1800));
  // 3. Approved, ready to record the bank transfer
  let ready = openNov(base("chiang-dao", "Chiang Dao Night Run", "Siam Run Series", "BBL ···1056", 800, 900));
  ready = act(act(ready, { type: "submit", cycleId: "nov-2026" }), { type: "approve", cycleId: "nov-2026" }, "approver");
  // 4. Second cycle: paid in October, 300 more runners joined since
  let growth = paidOct(base("pong-yaeng", "Pong Yaeng Trail 2026", "Trail Events Co.", "KBank ···2290", 300, 1200), "KB-OCT-0087");
  growth.transactions.push(...sales("pong-yaeng", 300, 1200, "2026-10-20T03:00:00Z", 300));
  growth = openNov(growth);
  // 5. Small event: money collected is less than the 500-runner minimum fee — fee carries forward
  const shortage = openNov(base("phu-kradueng", "Phu Kradueng Fun Run", "Loei Outdoor", "KTB ···6612", 10, 450));
  // 6. October run: bank rejected the approved transfer — still unpaid, carried over
  let failed = base("mae-hong-son", "Mae Hong Son Ridge Run", "Ridge Runners Thailand", "TTB ···3348", 520, 1600);
  failed.transactions = failed.transactions.map(t => ({ ...t, settledAt: "2026-09-20T03:00:00Z" }));
  const oct = "2026-10-07T02:00:00Z";
  failed = act(failed, { type: "generate-cycle", cycleId: "oct-2026", payoutMonth: "2026-10" }, "operator", oct);
  failed = act(failed, { type: "cutoff", cycleId: "oct-2026" }, "operator", oct);
  failed = act(failed, { type: "submit", cycleId: "oct-2026" }, "operator", oct);
  failed = act(failed, { type: "approve", cycleId: "oct-2026" }, "approver", oct);
  failed = act(failed, { type: "bank-failed", cycleId: "oct-2026", reason: "Receiving bank returned the transfer: account name does not match." }, "operator", "2026-10-07T05:00:00Z");
  // 7. Receiving account changed after approval — must re-verify and re-approve
  let bank = openNov(base("suan-phueng", "Suan Phueng Forest Run", "Ratchaburi Runners", "GSB ···9021", 510, 1100));
  bank = act(act(bank, { type: "submit", cycleId: "nov-2026" }), { type: "approve", cycleId: "nov-2026" }, "approver");
  bank = act(bank, { type: "change-bank", account: "KBank ···5512" });
  // 8. Bank credit that could not be matched to a registration
  const unmatched = openNov(base("doi-suthep", "Doi Suthep Vertical", "Chiang Mai Vertical Club", "SCB ···4410", 560, 1300));
  unmatched.pendingFinancialItems = 1;
  // 9. Cancelled event: refunds after the October payout leave a negative balance
  let recovery = paidOct(base("kanchanaburi", "Kanchanaburi River Trail (Cancelled)", "River Trail Events", "BAY ···7784", 300, 1000), "BAY-OCT-0412");
  recovery = act(recovery, { type: "add-transaction", transaction: { id: "kanchanaburi-refund-batch", kind: "refund", amountSatang: 6000000, settledAt: "2026-10-18T03:00:00Z" } }, "operator", "2026-10-18T03:00:00Z");
  recovery = openNov(recovery);
  recovery.registrationClosed = true; recovery.eventEnded = true;
  // 10. Finished event, fully paid — ready to close the account
  const done = paidOct(base("koh-chang", "Koh Chang Coastal Run", "Island Run Co.", "KBank ···3009", 520, 1000), "KB-OCT-0102");
  done.registrationClosed = true; done.eventEnded = true;
  // 12–13. Day-22 schedule: 23 Nov run (22nd is a Sunday) — before cutoff, so amounts are estimates
  const huaHin = act(base("hua-hin", "Hua Hin Beach Run 2026", "Seaside Events Co.", "SCB ···2207", 700, 900, 22), { type: "generate-cycle", cycleId: "nov-2026", payoutMonth: "2026-11" });
  const khaoKho = act(base("khao-kho", "Khao Kho Mountain Trail", "Phetchabun Trail Team", "KBank ···6630", 380, 1700, 22), { type: "generate-cycle", cycleId: "nov-2026", payoutMonth: "2026-11" });
  // 11. New event: payout day not chosen yet
  const setup = base("nan-highland", "Nan Highland Trail 2027", "Nan Mountain Runners", "KTB ···8820", 120, 1400);
  return { version: 1, events: [review, approval, ready, growth, shortage, failed, bank, unmatched, recovery, done, huaHin, khaoKho, setup] };
}
export const demoSeed = createSeed();
