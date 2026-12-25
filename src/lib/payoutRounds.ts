/**
 * Twice-monthly payout rounds for one event, as the organizer sees them.
 *
 * Agreed (25 Dec 2026 meeting): money is transferred on the 10th and the 25th.
 * Assumed by this prototype (not discussed): the cut-off. Sales paid on days 1–15 go
 * out on the 25th of the same month; sales paid from the 16th to month-end go out on
 * the 10th of the next month. Payout dates are not moved for weekends or holidays.
 *
 * A refund is taken out of the first payout that has not been transferred yet on the day
 * it is approved — including a round whose cut-off has passed but whose date has not come.
 * If that leaves the round negative, the shortfall carries into the next round; when
 * no later round can absorb it the organizer owes it back.
 *
 * Dates are calendar dates ("YYYY-MM-DD"), no time zones.
 */
export interface RoundSale { id: string; date: string; amount: number }
export interface RoundRefund { id: string; date: string; amount: number; saleId?: string }

export type RoundStatus = "transferred" | "scheduled" | "collecting";

export interface PayoutRound {
  payoutDate: string;
  periodStart: string;
  periodEnd: string;
  sales: RoundSale[];
  salesTotal: number;
  refunds: RoundRefund[];
  refundsTotal: number;
  /** Shortfall brought in from the previous round (≥ 0). */
  carriedIn: number;
  /** Amount transferred / to transfer (never below 0). */
  amount: number;
  /** Shortfall this round could not cover, passed to the next one (≥ 0). */
  carriedOut: number;
  status: RoundStatus;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export const toDateOnly = (value: string): string => value.slice(0, 10);

/** The round a payment made on `date` belongs to. */
export function roundFor(date: string, payoutDays: [number, number] = [10, 25]): { payoutDate: string; periodStart: string; periodEnd: string } {
  const [y, m, d] = toDateOnly(date).split("-").map(Number);
  const [early, late] = [...payoutDays].sort((a, b) => a - b);
  if (d <= 15) return { payoutDate: ymd(y, m, late), periodStart: ymd(y, m, 1), periodEnd: ymd(y, m, 15) };
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return { payoutDate: ymd(ny, nm, early), periodStart: ymd(y, m, 16), periodEnd: ymd(y, m, lastDay(y, m)) };
}

/** The round after the one that pays on `payoutDate`. */
export function nextRound(payoutDate: string, payoutDays: [number, number] = [10, 25]) {
  const [y, m, d] = payoutDate.split("-").map(Number);
  const late = Math.max(...payoutDays);
  // Late round (25th) covered 1–15 → next period starts on the 16th of the same month.
  // Early round (10th) covered 16–end of the previous month → next period starts on the 1st of this month.
  return roundFor(d === late ? ymd(y, m, 16) : ymd(y, m, 1), payoutDays);
}

/** The first payout date strictly after `date` — the round a refund approved on `date` comes out of. */
export function nextPayoutAfter(date: string, payoutDays: [number, number] = [10, 25]): string {
  const day = toDateOnly(date);
  const current = roundFor(day, payoutDays);
  // The round before the current one may still be waiting for its payout date.
  const [y, m, d] = day.split("-").map(Number);
  const [early, late] = [...payoutDays].sort((a, b) => a - b);
  const previous = d <= 15 ? ymd(y, m, early) : ymd(y, m, late);
  return previous > day ? previous : current.payoutDate;
}

export function roundStatus(round: { payoutDate: string; periodEnd: string }, today: string): RoundStatus {
  const t = toDateOnly(today);
  if (round.payoutDate <= t) return "transferred";
  return round.periodEnd < t ? "scheduled" : "collecting";
}

export interface RoundsResult {
  rounds: PayoutRound[];
  /** Shortfall left after the last round — the organizer owes this back. */
  owed: number;
  totalTransferred: number;
  /** The next round that will actually move money (scheduled first, else collecting). */
  next?: PayoutRound;
}

export function buildRounds(input: { sales: RoundSale[]; refunds?: RoundRefund[]; today: string; payoutDays?: [number, number] }): RoundsResult {
  const payoutDays = input.payoutDays ?? [10, 25];
  const today = toDateOnly(input.today);
  const sales = [...input.sales].sort((a, b) => a.date.localeCompare(b.date));
  const refunds = [...(input.refunds ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  if (!sales.length && !refunds.length) return { rounds: [], owed: 0, totalTransferred: 0 };

  // Every round from the first movement up to the one that contains today.
  const first = roundFor((sales[0] ?? refunds[0]).date, payoutDays);
  const lastMovement = [sales.at(-1)?.date, refunds.at(-1)?.date, today].filter(Boolean).sort().at(-1)!;
  const end = roundFor(lastMovement, payoutDays).payoutDate;
  const refundRound = new Map(refunds.map((r) => [r.id, nextPayoutAfter(r.date, payoutDays)]));
  const windows = [first];
  while (windows.at(-1)!.payoutDate < end) windows.push(nextRound(windows.at(-1)!.payoutDate, payoutDays));

  let carry = 0;
  const rounds: PayoutRound[] = windows.map((w) => {
    const inPeriod = (d: string) => toDateOnly(d) >= w.periodStart && toDateOnly(d) <= w.periodEnd;
    const s = sales.filter((x) => inPeriod(x.date));
    const r = refunds.filter((x) => refundRound.get(x.id) === w.payoutDate);
    const salesTotal = s.reduce((t, x) => t + x.amount, 0);
    const refundsTotal = r.reduce((t, x) => t + x.amount, 0);
    const net = salesTotal - refundsTotal - carry;
    const round: PayoutRound = {
      ...w, sales: s, salesTotal, refunds: r, refundsTotal, carriedIn: carry,
      amount: Math.max(0, net), carriedOut: Math.max(0, -net), status: roundStatus(w, today),
    };
    carry = round.carriedOut;
    return round;
  });

  const upcoming = rounds.filter((r) => r.status !== "transferred");
  return {
    rounds,
    owed: carry,
    totalTransferred: rounds.filter((r) => r.status === "transferred").reduce((t, r) => t + r.amount, 0),
    next: upcoming.find((r) => r.status === "scheduled") ?? upcoming[0],
  };
}

/** Has the money for a payment made on `saleDate` already been transferred to the organizer? */
export const saleAlreadyTransferred = (saleDate: string, today: string, payoutDays: [number, number] = [10, 25]): boolean =>
  roundFor(saleDate, payoutDays).payoutDate <= toDateOnly(today);
