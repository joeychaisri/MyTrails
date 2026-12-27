import type { DistanceChangeCase, Order, RefundCase } from "@/data/mockData";

/** Completed distance changes on an order, oldest first. */
export const completedChanges = (d?: DistanceChangeCase): DistanceChangeCase[] =>
  d ? [...(d.earlier ?? []), ...(d.status === "completed" ? [d] : [])] : [];
/** Positive: the runner pays. Negative: the runner gets it back. */
export const changeNet = (d: DistanceChangeCase): number => d.net ?? Math.max(0, d.difference);
/** What the runner paid at checkout, before any distance change. */
export const originalTicket = (o: Order): number => completedChanges(o.distanceChange)[0]?.fromPrice ?? o.amount;

/** Money runners paid for distance changes (difference plus fee). */
export const changePayments = (o: Order) =>
  completedChanges(o.distanceChange).flatMap((d, i) => (changeNet(d) > 0 ? [{ key: i ? `${o.id}-${i + 1}` : o.id, amount: changeNet(d), date: d.createdAt }] : []));

/** Money finance sends to a runner: a refunded order, or the price difference of a cheaper distance. */
export interface RunnerPayment {
  order: Order; kind: "refund" | "distance"; key: string; amount: number; status: "approved" | "refunded";
  date: string; payTo: RefundCase["payTo"]; afterPayout: boolean; deductFromRound?: string;
  /** Set for kind "distance". */
  change?: DistanceChangeCase;
}
export const paymentsToRunner = (o: Order): RunnerPayment[] => {
  const r = o.refund;
  return [
    ...completedChanges(o.distanceChange).flatMap((d, i): RunnerPayment[] => (d.refund
      ? [{ ...d.refund, order: o, kind: "distance", key: `${o.id}-distance${i ? `-${i + 1}` : ""}`, amount: -changeNet(d), date: d.createdAt, change: d }] : [])),
    ...(r && r.status !== "cancelled"
      ? [{ order: o, kind: "refund" as const, key: o.id, amount: r.amount, status: r.status, date: r.approvedAt, payTo: r.payTo, afterPayout: r.afterPayout, deductFromRound: r.deductFromRound }] : []),
  ];
};
export const paymentsToRunners = (orders: Order[]): RunnerPayment[] => orders.flatMap(paymentsToRunner);

/** Payout line for a payment key: "ORD-002" or "ORD-002-distance". */
export const paymentLabel = (key: string): string => {
  const [, order, distance] = key.match(/^(.*?)(-distance(?:-\d+)?)?$/)!;
  return distance ? `Distance change refund · order ${order}` : `Refund · order ${order}`;
};
