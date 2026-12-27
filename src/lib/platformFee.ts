/**
 * Per-runner platform fee (hybrid model from the 25 Dec 2026 meeting).
 *
 * The runner pays, on top of the ticket price:
 *   • a system fee per head — priced by the tier their position (1st, 2nd … Nth paid
 *     runner of the event) falls in; and
 *   • a payment-processing fee — a percentage of the ticket price.
 * The organizer receives the ticket price in full.
 *
 * Tiers are MARGINAL: runner 301 pays the second tier's rate, runners 1–300 keep the
 * first tier's rate. (The meeting did not say whether ฿20 applies to the whole event;
 * marginal is the prototype's assumption and the numbers are not locked.)
 * Everything here is plain data so Admin → Settings can change it without a deploy.
 */
export interface FeeTier {
  id: string;
  /** 1-based position of the first runner this tier applies to. */
  fromRunner: number;
  /** THB charged per runner in this tier. */
  perHead: number;
}

export type FeePayer = "runner" | "organizer";

export interface PlatformFeePolicy {
  tiers: FeeTier[];
  /** % of the ticket price. Meeting: "we already charge 5%"; stacking with the per-head fee is unconfirmed. */
  processingRatePct: number;
  payer: FeePayer;
  /** Days of the month money is transferred to organizers. Agreed: 10 and 25. */
  payoutDays: [number, number];
}

export const DEFAULT_FEE_POLICY: PlatformFeePolicy = {
  tiers: [
    { id: "tier-1", fromRunner: 1, perHead: 25 },
    { id: "tier-2", fromRunner: 301, perHead: 20 },
  ],
  processingRatePct: 5,
  payer: "runner",
  payoutDays: [10, 25],
};

export const sortedTiers = (tiers: FeeTier[]): FeeTier[] =>
  [...tiers].sort((a, b) => a.fromRunner - b.fromRunner);

/** The tier the Nth paid runner falls in. A position below every tier uses the first one. */
export function tierForRunner(position: number, tiers: FeeTier[]): FeeTier | undefined {
  const sorted = sortedTiers(tiers);
  if (!sorted.length) return undefined;
  return sorted.filter((t) => position >= t.fromRunner).pop() ?? sorted[0];
}

export const perHeadForRunner = (position: number, tiers: FeeTier[]): number =>
  Math.max(0, tierForRunner(position, tiers)?.perHead ?? 0);

export interface TierLine {
  tier: FeeTier;
  /** e.g. "1–300" or "301+" */
  range: string;
  runners: number;
  subtotal: number;
}

/** How `count` runners split across the tiers (only tiers that hold at least one runner get a non-zero line). */
export function systemFeeBreakdown(count: number, tiers: FeeTier[]): TierLine[] {
  const sorted = sortedTiers(tiers);
  const n = Math.max(0, Math.floor(count));
  return sorted.map((tier, i) => {
    const next = sorted[i + 1];
    // The first tier also absorbs any positions below its own start.
    const start = i === 0 ? 1 : tier.fromRunner;
    const end = next ? next.fromRunner - 1 : Infinity;
    const runners = Math.max(0, Math.min(n, end) - start + 1);
    const range = Number.isFinite(end) ? `${start.toLocaleString()}–${end.toLocaleString()}` : `${start.toLocaleString()}+`;
    return { tier, range, runners, subtotal: runners * Math.max(0, tier.perHead) };
  });
}

/** Total system fee for an event with `count` paid runners. */
export const systemFeeTotal = (count: number, tiers: FeeTier[]): number =>
  systemFeeBreakdown(count, tiers).reduce((sum, line) => sum + line.subtotal, 0);

export const processingFeeFor = (ticketPrice: number, ratePct: number): number =>
  Math.max(0, Math.round((ticketPrice * ratePct) / 100));

export interface RunnerCharge {
  ticket: number;
  systemFee: number;
  processingFee: number;
  /** What the runner pays at checkout. */
  total: number;
  /** The part of `total` that is never refunded (the two fees). */
  nonRefundable: number;
}

/** What the Nth paid runner is charged for a ticket of `ticketPrice`. */
export function runnerCharge(ticketPrice: number, position: number, policy: PlatformFeePolicy): RunnerCharge {
  const systemFee = perHeadForRunner(position, policy.tiers);
  const processingFee = processingFeeFor(ticketPrice, policy.processingRatePct);
  const fees = policy.payer === "runner" ? systemFee + processingFee : 0;
  return { ticket: ticketPrice, systemFee, processingFee, total: ticketPrice + fees, nonRefundable: fees };
}

/** What the runner pays in total for a registration: ticket plus the fees fixed at checkout. */
export const paidByRunner = (r: { amount: number; fees?: { system: number; processing: number; payer: FeePayer } }): number =>
  r.amount + (r.fees?.payer === "runner" ? r.fees.system + r.fees.processing : 0);

export interface EventFeeEstimate {
  runners: number;
  ticketRevenue: number;
  systemFee: number;
  processingFee: number;
  /** systemFee + processingFee — what the platform collects. */
  platformFees: number;
  /** Ticket revenue the organizer is paid. Full ticket revenue when the runner pays the fees. */
  organizerReceives: number;
  lines: TierLine[];
}

/** Fee picture for an event from its ticket tiers (planned capacity) or from actual sales. */
export function estimateEventFees(
  tickets: { price: number; quantity: number }[],
  policy: PlatformFeePolicy
): EventFeeEstimate {
  const runners = tickets.reduce((s, t) => s + Math.max(0, t.quantity), 0);
  const ticketRevenue = tickets.reduce((s, t) => s + Math.max(0, t.price) * Math.max(0, t.quantity), 0);
  const lines = systemFeeBreakdown(runners, policy.tiers);
  const systemFee = lines.reduce((s, l) => s + l.subtotal, 0);
  const processingFee = processingFeeFor(ticketRevenue, policy.processingRatePct);
  const platformFees = systemFee + processingFee;
  return {
    runners, ticketRevenue, systemFee, processingFee, platformFees, lines,
    organizerReceives: policy.payer === "runner" ? ticketRevenue : ticketRevenue - platformFees,
  };
}

/** Same picture when only a head count and a revenue total are known (actual sales). */
export const feesFromTotals = (runners: number, ticketRevenue: number, policy: PlatformFeePolicy): EventFeeEstimate =>
  estimateEventFees(runners > 0 ? [{ price: ticketRevenue / runners, quantity: runners }] : [], policy);

/** Platform policy with an event's own tiers swapped in (admin override at review). */
export const policyForEvent = (policy: PlatformFeePolicy, overrideTiers?: FeeTier[]): PlatformFeePolicy =>
  overrideTiers?.length ? { ...policy, tiers: overrideTiers } : policy;

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
/** "10th and 25th" */
export const payoutDaysLabel = (policy: PlatformFeePolicy): string =>
  [...policy.payoutDays].sort((a, b) => a - b).map(ordinal).join(" and ");
