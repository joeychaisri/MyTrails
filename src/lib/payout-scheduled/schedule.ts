import type { PayDay, ScheduledWindow } from "./types";

export function scheduledWindow(payoutMonth: string, payDay: PayDay): ScheduledWindow {
  const match=/^(\d{4})-(\d{2})$/.exec(payoutMonth);
  if (!match || +match[1]<2000 || +match[2]<1 || +match[2]>12 || ![7,22].includes(payDay)) throw new Error("Invalid payout month or day.");
  const year=+match[1],month=+match[2];
  const nextMidnight=payDay===7 ? Date.UTC(year,month-1,1) : Date.UTC(year,month-1,16);
  return {cutoffAt:new Date(nextMidnight-7*60*60*1000-1).toISOString(),payoutDate:`${payoutMonth}-${String(payDay).padStart(2,"0")}`};
}
