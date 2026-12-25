import type { PayDay, ScheduledWindow } from "./types";

export function scheduledWindow(payoutMonth: string, payDay: PayDay): ScheduledWindow {
  const match=/^(\d{4})-(\d{2})$/.exec(payoutMonth);
  if (!match || +match[1]<2000 || +match[2]<1 || +match[2]>12 || ![7,22,10,25].includes(payDay)) throw new Error("Invalid payout month or day.");
  const year=+match[1],month=+match[2];
  // Early day (7th / 10th) covers money settled up to the end of the previous month;
  // late day (22nd / 25th) covers money settled up to the 15th.
  const nextMidnight=payDay<=10 ? Date.UTC(year,month-1,1) : Date.UTC(year,month-1,16);
  return {cutoffAt:new Date(nextMidnight-7*60*60*1000-1).toISOString(),payoutDate:`${payoutMonth}-${String(payDay).padStart(2,"0")}`};
}

/** The payout after `payoutDate` on the twice-monthly schedule (10th → 25th → 10th of next month). */
export function nextTwiceMonthly(payoutDate: string): { payoutMonth: string; payDay: 10 | 25; payoutDate: string } {
  const [y,m,d]=payoutDate.split("-").map(Number);
  if(d<25) return {payoutMonth:payoutDate.slice(0,7),payDay:25,payoutDate:`${payoutDate.slice(0,7)}-25`};
  const ny=m===12?y+1:y,nm=m===12?1:m+1,month=`${ny}-${String(nm).padStart(2,"0")}`;
  return {payoutMonth:month,payDay:10,payoutDate:`${month}-10`};
}
