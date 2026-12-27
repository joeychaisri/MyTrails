import type { FeeTier } from "@/lib/platformFee";

export type MoneySatang = number;
// 7 / 22: one payout a month on the organizer's chosen day (earlier demos).
// 10 / 25: every event is paid on both days (agreed 25 Dec 2026).
export type PayDay = 7 | 22 | 10 | 25;
export interface ScheduledTransaction { id: string; kind: "sale" | "refund" | "repayment"; amountSatang: MoneySatang; settledAt: string; registrationId?: string;
  /** Service fees fixed at checkout. Without them the fee is worked out from the runner's position. */
  feesSatang?: { system: MoneySatang; processing: MoneySatang } }
/** While this span is on, service fees come out of the payout: sales settled in (after, until]. */
export interface OrganizerFeeSpan { after: string; until?: string; tiers: FeeTier[]; processingRatePct: number }
export interface ScheduledPolicy { payDay: PayDay; feePerParticipantSatang: MoneySatang; minimumParticipants: number; countBasis: "ever-paid"; organizerFees?: OrganizerFeeSpan[] }
export interface CommittedCycle { id: string; cutoffAt: string; feeDeductedSatang: MoneySatang; transferredSatang: MoneySatang }
export interface ScheduledCalculation {
  paidParticipants: number; salesSatang: MoneySatang; refundsSatang: MoneySatang; repaymentsSatang: MoneySatang;
  feeDueSatang: MoneySatang; feeCollectedSatang: MoneySatang; cashBalanceSatang: MoneySatang;
  feeToDeductSatang: MoneySatang; feeOutstandingSatang: MoneySatang; payoutSatang: MoneySatang; recoveryDueSatang: MoneySatang;
  postCutoffRefundAdjustmentSatang?: MoneySatang;
}
export interface CalculateScheduledInput { policy: ScheduledPolicy; cutoffAt: string; transactions: ScheduledTransaction[]; committedCycles: CommittedCycle[] }
export interface ScheduledWindow { cutoffAt: string; payoutDate: string }
export type ScheduledActor = "operator" | "approver";
export type ScheduledCycleStatus = "open" | "review" | "approval" | "returned" | "ready" | "failed" | "paid" | "fee-only" | "no-payout" | "recovery";
export interface ScheduledSnapshot { calculation: ScheduledCalculation; sourceTransactionIds: string[]; bankVersion: number; bankAccount: string; preparedBy: string; preparedAt: string }
export interface ScheduledCycle {
  id: string; window: ScheduledWindow; status: ScheduledCycleStatus; snapshot?: ScheduledSnapshot;
  previousSnapshots?: ScheduledSnapshot[]; approvedBy?: string; approvedAt?: string; returnReason?: string;
  transfer?: { reference: string; confirmedAt: string; evidenceName: string }; committed?: CommittedCycle;
}
export interface ScheduledEvent {
  id: string; name: string; organizer: string; policy: ScheduledPolicy; bankAccount: string; bankVersion: number; bankVerified: boolean;
  registrationClosed: boolean; eventEnded: boolean; pendingFinancialItems: number;
  transactions: ScheduledTransaction[]; cycles: ScheduledCycle[]; closed: boolean;
  activity: Array<{ at: string; actor: string; message: string }>;
}
export interface ScheduledDemoState { version: 1; events: ScheduledEvent[] }
export interface ScheduledCloseEligibility { canClose: boolean; reasons: string[] }
export type ScheduledAction =
  | { type: "set-schedule"; payDay: PayDay }
  | { type: "generate-cycle"; cycleId: string; payoutMonth: string; payDay?: PayDay }
  | { type: "cutoff" | "submit" | "approve" | "complete-zero" | "retry"; cycleId: string }
  | { type: "return" | "bank-failed"; cycleId: string; reason: string }
  | { type: "confirm-transfer"; cycleId: string; reference: string; confirmedAt: string; evidenceName: string }
  | { type: "change-bank"; account: string }
  | { type: "verify-bank" }
  | { type: "add-transaction"; transaction: ScheduledTransaction }
  | { type: "set-closing-state"; registrationClosed: boolean; eventEnded: boolean; pendingFinancialItems: number }
  | { type: "close-event" };
