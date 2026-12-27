export interface RefundPeriod {
  from: Date;
  to: Date;
  rate: number;
  processingFee: number;
  label: string;
}

export interface RefundCalculation {
  paymentFee: number;
  processingFee: number;
  refundRate: number;
  refundAmount: number;
  period: RefundPeriod | null;
  canRefund: boolean;
  nextDeadline: Date | null;
  nextRate: number | null;
}

export const REFUND_POLICY: RefundPeriod[] = [
  {
    from: new Date(2026, 3, 3),   // Apr 3
    to:   new Date(2026, 3, 12),  // Apr 12
    rate: 1.0,
    processingFee: 250,
    label: "3–12 เม.ย. 2026",
  },
  {
    from: new Date(2026, 3, 13),  // Apr 13
    to:   new Date(2026, 6, 31),  // Jul 31
    rate: 0.7,
    processingFee: 0,
    label: "13 เม.ย.–31 ก.ค. 2026",
  },
  {
    from: new Date(2026, 7, 1),   // Aug 1
    to:   new Date(2026, 8, 30),  // Sep 30
    rate: 0.5,
    processingFee: 0,
    label: "1 ส.ค.–30 ก.ย. 2026",
  },
];

export function getRefundPeriod(requestDate: Date): RefundPeriod | null {
  const d = new Date(requestDate.getFullYear(), requestDate.getMonth(), requestDate.getDate());
  return REFUND_POLICY.find((p) => d >= p.from && d <= p.to) ?? null;
}

export function calculateRefund(amount: number, requestDate: Date): RefundCalculation {
  const paymentFee = Math.round(amount * 0.05);
  const base = amount - paymentFee;
  const period = getRefundPeriod(requestDate);

  if (!period) {
    const nextDeadlineInfo = getNextDeadline(requestDate);
    return {
      paymentFee,
      processingFee: 0,
      refundRate: 0,
      refundAmount: 0,
      period: null,
      canRefund: false,
      nextDeadline: nextDeadlineInfo?.date ?? null,
      nextRate: nextDeadlineInfo?.rate ?? null,
    };
  }

  const processingFee = period.processingFee;
  const refundAmount = Math.max(0, Math.round((base - processingFee) * period.rate));
  const nextDeadlineInfo = getNextDeadline(requestDate);

  return {
    paymentFee,
    processingFee,
    refundRate: period.rate,
    refundAmount,
    period,
    canRefund: true,
    nextDeadline: nextDeadlineInfo?.date ?? null,
    nextRate: nextDeadlineInfo?.rate ?? null,
  };
}

function getNextDeadline(requestDate: Date): { date: Date; rate: number } | null {
  const d = new Date(requestDate.getFullYear(), requestDate.getMonth(), requestDate.getDate());
  for (let i = 0; i < REFUND_POLICY.length - 1; i++) {
    if (d >= REFUND_POLICY[i].from && d <= REFUND_POLICY[i].to) {
      const nextPeriod = REFUND_POLICY[i + 1];
      return { date: nextPeriod.from, rate: nextPeriod.rate };
    }
  }
  return null;
}

/**
 * The same three tiers for any event, counted back from race day. For Pong Yaeng Trail 2027
 * (16 Oct) they fall on the REFUND_POLICY dates one year later: 12 Apr, 31 Jul and 30 Sep.
 *
 * Unlike calculateRefund, the 5% is not taken off again here: the runner now pays service fees
 * on top of the ticket and those are never refunded, so the rate applies to the ticket price.
 */
export const LAST_DAY_BEFORE_RACE = [187, 77, 16];
export const REFUND_TIERS = REFUND_POLICY.map(({ rate, processingFee }, i) => ({
  percent: Math.round(rate * 100), processingFee, daysBefore: LAST_DAY_BEFORE_RACE[i],
}));

export interface EventRefund { percent: number; processingFee: number; amount: number; /** Last date (YYYY-MM-DD) this rate applies. */ until: string | null }

export const shiftDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Dates are YYYY-MM-DD. `contactedOn` is the day the runner contacted us, not the day we approve. */
export function eventRefund(ticketPrice: number, eventDate: string, contactedOn: string): EventRefund {
  const tier = REFUND_TIERS.find((t) => contactedOn <= shiftDays(eventDate, -t.daysBefore));
  if (!tier) return { percent: 0, processingFee: 0, amount: 0, until: null };
  return {
    percent: tier.percent, processingFee: tier.processingFee, until: shiftDays(eventDate, -tier.daysBefore),
    amount: Math.max(0, Math.round(((ticketPrice - tier.processingFee) * tier.percent) / 100)),
  };
}
