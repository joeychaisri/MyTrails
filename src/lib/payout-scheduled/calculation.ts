import { perHeadForRunner } from "@/lib/platformFee";
import type { CalculateScheduledInput, OrganizerFeeSpan, ScheduledCalculation, ScheduledEvent, ScheduledTransaction } from "./types";

export function moneyInteger(value: number): number {
  if (!Number.isSafeInteger(value)) throw new Error("Money must be a finite safe integer in satang.");
  return value;
}
export function validTimestamp(value: string): number {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) throw new Error("Invalid settled timestamp.");
  return Date.parse(value);
}
/** Service fees the organizer owes on sales settled up to `cutoff`, for the spans when the organizer pays them. */
export function organizerFeesDueSatang(spans: OrganizerFeeSpan[] | undefined, transactions: ScheduledTransaction[], cutoff: number): number {
  if (!spans?.length) return 0;
  const seen = new Set<string>();
  let due = 0;
  const sales = transactions.filter((t) => t.kind === "sale" && validTimestamp(t.settledAt) <= cutoff).sort((a, b) => validTimestamp(a.settledAt) - validTimestamp(b.settledAt));
  for (const t of sales) {
    // An upgrade is a second sale of the same runner: processing fee only, no second system fee.
    const isNew = !seen.has(t.registrationId!); seen.add(t.registrationId!);
    const at = validTimestamp(t.settledAt), span = spans.find((s) => at > validTimestamp(s.after) && (!s.until || at <= validTimestamp(s.until)));
    if (span) due += t.feesSatang ? t.feesSatang.system + t.feesSatang.processing : (isNew ? Math.round(perHeadForRunner(seen.size, span.tiers) * 100) : 0) + Math.round((t.amountSatang * span.processingRatePct) / 100);
  }
  return moneyInteger(due);
}
export function calculateScheduled({ policy, cutoffAt, transactions, committedCycles }: CalculateScheduledInput): ScheduledCalculation {
  const cutoff=validTimestamp(cutoffAt);
  if (![7,22,10,25].includes(policy.payDay) || policy.countBasis!=="ever-paid" || !Number.isSafeInteger(policy.minimumParticipants) || policy.minimumParticipants<0 || moneyInteger(policy.feePerParticipantSatang)<0) throw new Error("Invalid fee policy.");
  const ids=new Set<string>(), participants=new Set<string>();
  let salesSatang=0,refundsSatang=0,repaymentsSatang=0;
  for (const tx of transactions) {
    if (!tx.id || ids.has(tx.id)) throw new Error("Duplicate or missing financial transaction ID.");
    ids.add(tx.id);
    if (moneyInteger(tx.amountSatang)<0) throw new Error("Negative transaction amount.");
    const timestamp=validTimestamp(tx.settledAt);
    if (!["sale","refund","repayment"].includes(tx.kind)) throw new Error("Unknown transaction kind.");
    if (tx.kind==="sale" && !tx.registrationId?.trim()) throw new Error("Sale requires a registration identifier.");
    if (timestamp>cutoff) continue;
    if (tx.kind==="sale") { participants.add(tx.registrationId!); salesSatang=moneyInteger(salesSatang+tx.amountSatang); }
    if (tx.kind==="refund") refundsSatang=moneyInteger(refundsSatang+tx.amountSatang);
    if (tx.kind==="repayment") repaymentsSatang=moneyInteger(repaymentsSatang+tx.amountSatang);
  }
  const cycleIds=new Set<string>();
  let feeCollectedSatang=0,transferredSatang=0;
  for (const cycle of committedCycles) {
    if (!cycle.id || cycleIds.has(cycle.id)) throw new Error("Duplicate committed cycle ID.");
    cycleIds.add(cycle.id);
    if (validTimestamp(cycle.cutoffAt)>cutoff) throw new Error("Cannot calculate before a committed cycle.");
    if (moneyInteger(cycle.feeDeductedSatang)<0 || moneyInteger(cycle.transferredSatang)<0) throw new Error("Negative committed amount.");
    feeCollectedSatang=moneyInteger(feeCollectedSatang+cycle.feeDeductedSatang);
    transferredSatang=moneyInteger(transferredSatang+cycle.transferredSatang);
  }
  const feeDueSatang=moneyInteger(Math.max(participants.size,policy.minimumParticipants)*policy.feePerParticipantSatang+organizerFeesDueSatang(policy.organizerFees,transactions,cutoff));
  if (feeCollectedSatang>feeDueSatang) throw new Error("Collected fees exceed the applicable fee.");
  const cashBalanceSatang=moneyInteger(moneyInteger(moneyInteger(salesSatang-refundsSatang)+repaymentsSatang)-feeCollectedSatang-transferredSatang);
  const feeToDeductSatang=Math.min(Math.max(cashBalanceSatang,0),feeDueSatang-feeCollectedSatang);
  return { paidParticipants:participants.size,salesSatang,refundsSatang,repaymentsSatang,feeDueSatang,feeCollectedSatang,cashBalanceSatang,feeToDeductSatang,feeOutstandingSatang:feeDueSatang-feeCollectedSatang-feeToDeductSatang,payoutSatang:Math.max(cashBalanceSatang-feeToDeductSatang,0),recoveryDueSatang:Math.max(-cashBalanceSatang,0) };
}

export function eventCalculation(event: ScheduledEvent, cutoffAt = "9999-12-31T23:59:59.999Z") {
  return calculateScheduled({ policy:event.policy,transactions:event.transactions,cutoffAt,committedCycles:event.cycles.flatMap(c=>c.committed ? [c.committed] : []) });
}

/**
 * What a round would pay if it were prepared right now: the cutoff figure, less any refund
 * made after the cutoff that newer sales have not covered. The submit step, the admin
 * preview and the organizer's Payouts page all use this, so they always show one number.
 */
export function payoutPreview(event: ScheduledEvent, cutoffAt: string) {
  const calculation = eventCalculation(event, cutoffAt), live = eventCalculation(event);
  const adjustment = Math.max(0, calculation.cashBalanceSatang - live.cashBalanceSatang);
  if (adjustment) {
    calculation.postCutoffRefundAdjustmentSatang = adjustment;
    calculation.cashBalanceSatang -= adjustment;
    calculation.feeToDeductSatang = Math.min(Math.max(calculation.cashBalanceSatang, 0), calculation.feeDueSatang - calculation.feeCollectedSatang);
    calculation.feeOutstandingSatang = calculation.feeDueSatang - calculation.feeCollectedSatang - calculation.feeToDeductSatang;
    calculation.payoutSatang = Math.max(calculation.cashBalanceSatang - calculation.feeToDeductSatang, 0);
    calculation.recoveryDueSatang = Math.max(-calculation.cashBalanceSatang, 0);
  }
  return calculation;
}
