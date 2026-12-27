import type { Order } from "@/data/mockData";
import { eventCalculation, payoutPreview } from "@/lib/payout-scheduled/calculation";
import type { ScheduledCycle, ScheduledEvent, ScheduledTransaction } from "@/lib/payout-scheduled/types";
import { refundsAwaitingFinance, refundsAwaitingRunner } from "@/lib/linkedEvent";
import { roundFor, toDateOnly, type RoundsResult } from "@/lib/payoutRounds";
import { perHeadForRunner, processingFeeFor, type PlatformFeePolicy } from "@/lib/platformFee";

/**
 * What the organizer's Payouts page draws. Two sources produce it:
 *   • fromDates  — events that only have sample orders: status follows the calendar.
 *   • fromLedger — the event that shares the admin ledger: status follows what finance
 *     actually did (approved, transferred, bank rejected), with the real bank reference.
 */
export type ViewStatus = "transferred" | "processing" | "scheduled" | "collecting" | "failed" | "owed";
export interface ViewLine { id: string; label: string; amount: number; pending?: boolean }
export interface ViewRound {
  payoutDate: string; periodStart: string; periodEnd: string;
  salesCount: number; salesTotal: number; refunds: ViewLine[];
  carriedIn: number; amount: number; carriedOut: number; status: ViewStatus;
  reference?: string; note?: string;
  /** Service fees taken out of this round. 0 when the runner pays them. */
  fees: number;
}
export interface PayoutView {
  rounds: ViewRound[]; next?: ViewRound; owed: number; totalTransferred: number; today: string;
  /** Receiving account as finance holds it, and whether it still needs verifying. */
  account?: string; accountPending?: boolean;
  /** True when the rounds come from the shared ledger. */
  live: boolean;
}

export function fromDates(result: RoundsResult & { today: string }, policy?: PlatformFeePolicy): PayoutView {
  let position = 0;
  const feesOf = (r: RoundsResult["rounds"][number]) => r.sales.reduce((sum, s) => {
    const upgrade = s.id.endsWith("-upgrade");
    if (!upgrade) position++;
    // Transferred rounds were settled before the organizer started paying.
    if (policy?.payer !== "organizer" || r.status === "transferred") return sum;
    return sum + (upgrade ? 0 : perHeadForRunner(position, policy.tiers)) + processingFeeFor(s.amount, policy.processingRatePct);
  }, 0);
  const rounds: ViewRound[] = result.rounds.map((r) => { const fees = Math.min(r.amount, feesOf(r)); return {
    payoutDate: r.payoutDate, periodStart: r.periodStart, periodEnd: r.periodEnd,
    salesCount: r.sales.length, salesTotal: r.salesTotal,
    refunds: r.refunds.map((x) => ({ id: x.id, label: `Refund · order ${x.saleId ?? ""}`, amount: x.amount })),
    carriedIn: r.carriedIn, amount: r.amount - fees, fees, carriedOut: r.carriedOut, status: r.status,
    reference: r.status === "transferred" ? `MT-${r.payoutDate.replace(/-/g, "")}` : undefined,
  }; });
  return { rounds, next: rounds.find((r) => r.payoutDate === result.next?.payoutDate), owed: result.owed, totalTransferred: result.totalTransferred, today: result.today, live: false };
}

const baht = (satang: number) => satang / 100;
const bangkokDate = (isoTime: string) => new Date(Date.parse(isoTime) + 7 * 3600_000).toISOString().slice(0, 10);
const orderOf = (tx: ScheduledTransaction) => tx.id.split("-refund-")[1] ?? "";
const refundLine = (tx: ScheduledTransaction): ViewLine => ({ id: tx.id, label: orderOf(tx) ? `Refund · order ${orderOf(tx)}` : "Refunds to runners", amount: baht(tx.amountSatang) });

/** Amount a cycle will pay, mirroring how the admin side prepares it. */
function cycleAmount(event: ScheduledEvent, cycle: ScheduledCycle): number {
  if (cycle.committed) return cycle.committed.transferredSatang;
  if (cycle.snapshot && cycle.status !== "returned") return cycle.snapshot.calculation.payoutSatang;
  return payoutPreview(event, cycle.window.cutoffAt).payoutSatang;
}
function cycleFees(event: ScheduledEvent, cycle: ScheduledCycle): number {
  if (cycle.committed) return cycle.committed.feeDeductedSatang;
  if (cycle.snapshot && cycle.status !== "returned") return cycle.snapshot.calculation.feeToDeductSatang;
  return payoutPreview(event, cycle.window.cutoffAt).feeToDeductSatang;
}
const cycleStatus = (cycle: ScheduledCycle): ViewStatus =>
  cycle.committed ? "transferred" : cycle.status === "failed" ? "failed" : cycle.status === "recovery" ? "owed" : cycle.status === "open" ? "collecting" : "processing";

export function fromLedger(event: ScheduledEvent, now: string, orders: Order[]): PayoutView {
  const today = bangkokDate(now);
  const cycles = [...event.cycles].sort((a, b) => a.window.cutoffAt.localeCompare(b.window.cutoffAt));
  const rounds: ViewRound[] = cycles.map((c, i) => {
    const from = i ? Date.parse(cycles[i - 1].window.cutoffAt) : -Infinity, to = Date.parse(c.window.cutoffAt);
    const inWindow = event.transactions.filter((t) => Date.parse(t.settledAt) > from && Date.parse(t.settledAt) <= to);
    const sales = inWindow.filter((t) => t.kind === "sale");
    const window = roundFor(bangkokDate(c.window.cutoffAt));
    return {
      payoutDate: c.window.payoutDate, periodStart: window.periodStart, periodEnd: window.periodEnd,
      salesCount: sales.length, salesTotal: baht(sales.reduce((s, t) => s + t.amountSatang, 0)),
      refunds: inWindow.filter((t) => t.kind === "refund").map(refundLine),
      carriedIn: 0, carriedOut: 0, amount: baht(cycleAmount(event, c)), fees: baht(cycleFees(event, c)), status: cycleStatus(c),
      reference: c.transfer?.reference,
      note: c.status === "failed" ? c.returnReason : c.committed && !c.committed.transferredSatang ? "Closed without a transfer" : undefined,
    };
  });

  // Money that arrived after the last round finance opened: shown as the rounds still to come.
  const lastCut = cycles.length ? Date.parse(cycles.at(-1)!.window.cutoffAt) : -Infinity;
  const later = event.transactions.filter((t) => Date.parse(t.settledAt) > lastCut);
  const upcoming = new Map<string, ViewRound>();
  const roundAt = (date: string) => {
    const w = roundFor(date);
    if (!upcoming.has(w.payoutDate)) upcoming.set(w.payoutDate, { ...w, salesCount: 0, salesTotal: 0, refunds: [], carriedIn: 0, amount: 0, fees: 0, carriedOut: 0, status: w.periodEnd < today ? "scheduled" : "collecting" });
    return upcoming.get(w.payoutDate)!;
  };
  for (const t of later) {
    const r = roundAt(bangkokDate(t.settledAt));
    if (t.kind === "sale") { r.salesCount++; r.salesTotal += baht(t.amountSatang); }
    if (t.kind === "refund") r.refunds.push(refundLine(t));
    if (t.kind === "repayment") r.refunds.push({ id: t.id, label: "Your repayment to MyTrails", amount: -baht(t.amountSatang) });
  }
  // Refunds you approved that have not been paid to the runner yet: reserved in the round open today.
  const pending = [...refundsAwaitingRunner(orders), ...refundsAwaitingFinance(orders)];
  for (const o of pending) roundAt(today).refunds.push({ id: `pending-${o.id}`, label: `Refund · order ${o.id} · ${o.refund!.status === "link_sent" ? "waiting for the runner" : "being paid by MyTrails"}`, amount: o.refund!.amount, pending: true });
  if (!event.closed && !event.eventEnded) roundAt(today);

  // What is left for the rounds still to come = the money MyTrails holds today, less what the
  // opened rounds will pay and the refunds already promised. The ledger is the single source,
  // so the organizer's "you owe" figure can never drift from the admin Repayments page.
  const pendingTotal = pending.reduce((s, o) => s + o.refund!.amount, 0);
  const reserved = rounds.reduce((s, r, i) => s + (cycles[i].committed ? 0 : r.amount + r.fees), 0);
  let free = baht(eventCalculation(event).cashBalanceSatang) - reserved - pendingTotal;
  // A round finance has not locked yet gives way first, exactly as the admin queue does.
  const lastCycle = cycles.at(-1), held = lastCycle && !lastCycle.committed && !(lastCycle.snapshot && lastCycle.status !== "returned") ? rounds.at(-1) : undefined;
  if (free < 0 && held && held.amount > 0) { const take = Math.min(held.amount, -free); held.amount -= take; free += take; }
  const sorted = [...upcoming.values()].sort((a, b) => a.payoutDate.localeCompare(b.payoutDate));
  const netOf = (r: ViewRound) => r.salesTotal - r.refunds.reduce((s, x) => s + x.amount, 0);
  let carry = sorted.reduce((s, r) => s + netOf(r), 0) - free;
  let feesTaken = rounds.reduce((s, r) => s + r.fees, 0);
  const projected = sorted.map((r) => {
    const net = netOf(r) - carry;
    const due = baht(eventCalculation(event, `${r.periodEnd}T23:59:59.999+07:00`).feeDueSatang) - feesTaken;
    const fees = Math.min(Math.max(0, net), Math.max(0, due));
    feesTaken += fees;
    const round = { ...r, carriedIn: Math.max(0, carry), amount: Math.max(0, net) - fees, fees, carriedOut: Math.max(0, -net) };
    carry = round.carriedOut;
    return round;
  });
  if (!sorted.length) carry = Math.max(0, -free);

  const all = [...rounds, ...projected];
  const open = all.filter((r) => r.status !== "transferred");
  return {
    rounds: all, today, live: true, owed: carry,
    next: open.find((r) => r.status === "failed" || r.status === "processing") ?? open.find((r) => r.status === "scheduled") ?? open[0],
    totalTransferred: baht(cycles.reduce((s, c) => s + (c.committed?.transferredSatang ?? 0), 0)),
    account: event.bankAccount, accountPending: !event.bankVerified,
  };
}

/** For the refund dialog: where is this order's money right now? */
export function ledgerMoneyInfo(event: ScheduledEvent, now: string, orderId: string): { afterPayout: boolean; paidRound?: string; deductRound: string } {
  const tx = event.transactions.find((t) => t.kind === "sale" && t.registrationId === orderId);
  const paid = tx && event.cycles.filter((c) => c.committed && c.committed.transferredSatang > 0).find((c) => Date.parse(tx.settledAt) <= Date.parse(c.window.cutoffAt));
  return { afterPayout: Boolean(paid), paidRound: paid?.window.payoutDate, deductRound: roundFor(bangkokDate(now)).payoutDate };
}
export { toDateOnly };
