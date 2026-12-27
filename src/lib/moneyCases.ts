import type { DistanceChangeCase, Order, OrderLogEntry, RefundCase } from "@/data/mockData";
import { completedChanges } from "@/lib/runnerPayments";

/**
 * Refund and distance-change cases an organizer opens on an order. Prototype-only:
 * kept in this browser (localStorage) so they survive a reload and so the dashboard's
 * notifications can read them. Nothing here reaches Supabase.
 */
export const MONEY_CASES_KEY = "mytrails-money-cases-v2";
export type OrderCases = { refund?: RefundCase; distanceChange?: DistanceChangeCase; log?: OrderLogEntry[] };
type Stored = Record<string, Record<string, OrderCases>>; // eventId → orderId → cases

function read(): Stored {
  try { return JSON.parse(localStorage.getItem(MONEY_CASES_KEY) ?? "{}") as Stored; } catch { return {}; }
}

export const loadCases = (eventId: string): Record<string, OrderCases> => read()[eventId] ?? {};
export const loadAllCases = (): Stored => read();

/** Save a case change; `entry` is appended to the order's stored history. */
export function saveCase(eventId: string, orderId: string, patch: OrderCases, entry?: OrderLogEntry): void {
  try {
    const all = read();
    const old = all[eventId]?.[orderId];
    all[eventId] = { ...all[eventId], [orderId]: { ...old, ...patch, log: entry ? [...(old?.log ?? []), entry] : old?.log } };
    localStorage.setItem(MONEY_CASES_KEY, JSON.stringify(all));
  } catch { /* prototype only */ }
}

/** Put stored cases back onto freshly-loaded orders (status, distance and amount follow the case). */
export function applyCases(orders: Order[], eventId: string): Order[] {
  const cases = loadCases(eventId);
  return orders.map((o) => {
    const c = cases[o.id];
    if (!c) return o;
    const { log, ...rest } = c;
    let next: Order = { ...o, ...rest, log: [...o.log, ...(log ?? [])] };
    const current = completedChanges(c.distanceChange).at(-1);
    if (current) next = { ...next, category: current.to, amount: current.toPrice };
    if (c.refund && c.refund.status !== "cancelled") next = { ...next, status: c.refund.status === "refunded" ? "refunded" : "pending_refund" };
    return next;
  });
}
