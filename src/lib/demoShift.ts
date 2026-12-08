import type { Event } from "@/data/mockData";

// Lab-preview helper: move every date in the mock seed forward by N days and
// prefix root-relative cover paths with the deploy base. With days = 0 and
// base = "/" the seed is returned untouched, so the normal app is unaffected.

const pad = (n: number) => String(n).padStart(2, "0");

/** Shift "yyyy-MM-dd" or "yyyy-MM-ddTHH:mm"; anything else passes through. */
export function shiftDateString(value: string | undefined, days: number): string | undefined {
  if (!value || !days) return value;
  const m = /^(\d{4})-(\d{2})-(\d{2})(T\d{2}:\d{2}.*)?$/.exec(value);
  if (!m) return value;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}${m[4] ?? ""}`;
}

export function shiftDemoEvents(events: Event[], days: number, base = "/"): Event[] {
  if (!days && base === "/") return events;
  const s = (v: string | undefined) => shiftDateString(v, days);
  return events.map((e) => ({
    ...e,
    coverImage: e.coverImage.startsWith("/") && base !== "/" ? base.replace(/\/$/, "") + e.coverImage : e.coverImage,
    date: s(e.date) ?? "",
    endDate: s(e.endDate) ?? "",
    publishAt: s(e.publishAt),
    categories: e.categories.map((c) => ({
      ...c,
      raceDate: s(c.raceDate) ?? "",
      tickets: c.tickets.map((t) => ({ ...t, salesStart: s(t.salesStart), salesEnd: s(t.salesEnd) })),
    })),
  }));
}
