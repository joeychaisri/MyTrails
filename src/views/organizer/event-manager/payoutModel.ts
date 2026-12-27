import type { Order } from "@/data/mockData";
import { buildRounds, toDateOnly, type RoundRefund, type RoundSale, type RoundsResult } from "@/lib/payoutRounds";
import { changePayments, originalTicket, paymentsToRunners } from "@/lib/runnerPayments";
import { COLLECTED_STATUSES } from "./orderConstants";

// Sample orders are dated Dec 2026 – Jan 2027. The organizer's money screens read "today" as
// 25 Jan 2027 — the same day the admin payout sample uses — so both sides tell one story.
// Once a real registration arrives later than that, today is the real date.
export const SAMPLE_TODAY = "2027-01-25";

export const orderDate = (o: Order): string => toDateOnly(o.timestamp);

/** Paid through MyTrails (card or PromptPay). Cash, VIP and sponsor seats never pass through the platform. */
export const paidThroughPlatform = (o: Order): boolean => o.paymentMethod === "Stripe" || o.paymentMethod === "PromptPay";

/** Orders whose ticket money MyTrails collected — including ones now being refunded. Only these reach a payout round. */
export const paidOrders = (orders: Order[]): Order[] =>
  orders.filter((o) => paidThroughPlatform(o) && (COLLECTED_STATUSES.includes(o.status) || (o.refund && o.refund.status !== "cancelled")));

export function organizerToday(orders: Order[]): string {
  const real = new Date().toISOString().slice(0, 10);
  const latest = paidOrders(orders).map(orderDate).sort().at(-1) ?? SAMPLE_TODAY;
  // Sample data only → the fixed sample date. Anything newer (a live registration) → the real date.
  return latest > SAMPLE_TODAY ? (real > latest ? real : latest) : SAMPLE_TODAY;
}

export function eventRounds(orders: Order[], payoutDays: [number, number] = [10, 25], today = organizerToday(orders)): RoundsResult & { today: string } {
  const paid = paidOrders(orders);
  const sales: RoundSale[] = paid.map((o) => ({ id: o.id, date: orderDate(o), amount: originalTicket(o) }));
  // What a runner pays for a distance change (difference plus fee) is extra money on that day.
  for (const o of paid) for (const c of changePayments(o)) sales.push({ id: `${c.key}-upgrade`, date: toDateOnly(c.date), amount: c.amount });
  const refunds: RoundRefund[] = paymentsToRunners(paid).map((p) => ({ id: `${p.key}-refund`, saleId: p.order.id, date: toDateOnly(p.date), amount: p.amount }));
  return { ...buildRounds({ sales, refunds, today, payoutDays }), today };
}

export const baht = (amount: number) =>
  new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 0 }).format(amount);
export const shortDate = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(toDateOnly(value) + "T12:00:00Z"));
export const dayMonth = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(toDateOnly(value) + "T12:00:00Z"));
