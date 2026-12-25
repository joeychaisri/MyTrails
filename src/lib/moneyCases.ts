import type { DistanceChangeCase, Order, RefundCase } from "@/data/mockData";

/**
 * Refund and distance-change cases an organizer opens on an order. Prototype-only:
 * kept in this browser (localStorage) so they survive a reload and so the dashboard's
 * notifications can read them. Nothing here reaches Supabase.
 */
export const MONEY_CASES_KEY = "mytrails-money-cases-v1";
export type OrderCases = { refund?: RefundCase; distanceChange?: DistanceChangeCase };
type Stored = Record<string, Record<string, OrderCases>>; // eventId → orderId → cases

function read(): Stored {
  try { return JSON.parse(localStorage.getItem(MONEY_CASES_KEY) ?? "{}") as Stored; } catch { return {}; }
}

export const loadCases = (eventId: string): Record<string, OrderCases> => read()[eventId] ?? {};
export const loadAllCases = (): Stored => read();

export function saveCase(eventId: string, orderId: string, patch: OrderCases): void {
  try {
    const all = read();
    all[eventId] = { ...all[eventId], [orderId]: { ...all[eventId]?.[orderId], ...patch } };
    localStorage.setItem(MONEY_CASES_KEY, JSON.stringify(all));
  } catch { /* prototype only */ }
}

/** Put stored cases back onto freshly-loaded orders (status, distance and amount follow the case). */
export function applyCases(orders: Order[], eventId: string): Order[] {
  const cases = loadCases(eventId);
  return orders.map((o) => {
    const c = cases[o.id];
    if (!c) return o;
    let next: Order = { ...o, ...c };
    if (c.distanceChange?.status === "completed") next = { ...next, category: c.distanceChange.to, amount: c.distanceChange.toPrice };
    if (c.refund && c.refund.status !== "cancelled") next = { ...next, status: c.refund.status === "refunded" ? "refunded" : "pending_refund" };
    return next;
  });
}
