import type { Order } from "@/data/mockData";
import { buildRounds, toDateOnly, type RoundRefund, type RoundSale, type RoundsResult } from "@/lib/payoutRounds";
import { COLLECTED_STATUSES } from "./orderConstants";

// The sample orders are dated January 2025. The organizer's money screens read "today" as
// 1 Feb 2025 so the sample shows one round already transferred, one scheduled and one still
// collecting. Once a real registration arrives later than that, today is the real date.
export const SAMPLE_TODAY = "2025-02-01";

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
  const sales: RoundSale[] = paid.map((o) => ({ id: o.id, date: orderDate(o), amount: o.distanceChange?.status === "completed" ? o.distanceChange.fromPrice : o.amount }));
  // A completed upgrade is extra ticket money paid on the day the runner settled the difference.
  for (const o of paid) {
    const d = o.distanceChange;
    if (d?.status === "completed" && d.difference > 0) sales.push({ id: `${o.id}-upgrade`, date: toDateOnly(d.createdAt), amount: d.difference });
  }
  const refunds: RoundRefund[] = paid.flatMap((o) =>
    o.refund && o.refund.status !== "cancelled" ? [{ id: `${o.id}-refund`, saleId: o.id, date: toDateOnly(o.refund.approvedAt), amount: o.refund.amount }] : []);
  return { ...buildRounds({ sales, refunds, today, payoutDays }), today };
}

export const baht = (amount: number) =>
  new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 0 }).format(amount);
export const shortDate = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(toDateOnly(value) + "T12:00:00Z"));
export const dayMonth = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(toDateOnly(value) + "T12:00:00Z"));
