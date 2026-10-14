import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { ScheduledCycle, ScheduledEvent } from "@/lib/payout-scheduled/types";
import { money, date } from "./format";

export default function ScheduledOrganizerStatement({event,cycle}:{event:ScheduledEvent;cycle:ScheduledCycle}) {
  if(!cycle.committed) return null;
  const snapshot=cycle.snapshot;
  const previous=event.cycles.filter(c=>c.committed && c.window.cutoffAt<cycle.window.cutoffAt);
  const previousCutoff=previous.at(-1)?.window.cutoffAt;
  const sourceIds=new Set(snapshot?.sourceTransactionIds??[]);
  const transactions=event.transactions.filter(t=>sourceIds.has(t.id) && Date.parse(t.settledAt)<=Date.parse(cycle.window.cutoffAt) && (!previousCutoff || Date.parse(t.settledAt)>Date.parse(previousCutoff)));
  const nextDate=new Date(cycle.window.payoutDate+"T12:00:00Z");nextDate.setUTCMonth(nextDate.getUTCMonth()+1);
  const total=(kind:"sale"|"refund"|"repayment")=>transactions.filter(t=>t.kind===kind).reduce((sum,t)=>sum+t.amountSatang,0);
  const rows:[string,string][]=[
    ["Payout period ends",date(cycle.window.cutoffAt)],
    ["Scheduled payout date",date(cycle.window.payoutDate)],
    ["Next scheduled payout",event.closed?"No further payouts scheduled":date(nextDate.toISOString())+" · if a balance remains"],
    ["Collected this period",money(total("sale"))],
    ["Refunds this period",money(total("refund"))],
    ["Organizer payments this period",money(total("repayment"))],
    ["Post-cutoff refund adjustment",money(snapshot?.calculation.postCutoffRefundAdjustmentSatang??0)],
    ["Platform fee deducted this cycle",money(cycle.committed.feeDeductedSatang)],
    ["Platform fees collected to date",money(previous.reduce((s,c)=>s+c.committed!.feeDeductedSatang,0)+cycle.committed.feeDeductedSatang)],
    ["Fee carried forward",money(snapshot?.calculation.feeOutstandingSatang??0)],
    ["Transferred this cycle",money(cycle.committed.transferredSatang)],
    ["Total transferred to date",money(previous.reduce((s,c)=>s+c.committed!.transferredSatang,0)+cycle.committed.transferredSatang)],
    ["Receiving account",snapshot?.bankAccount??event.bankAccount],
    ["Bank reference",cycle.transfer?.reference??"No transfer required"],
    ["Bank confirmed",cycle.transfer?date(cycle.transfer.confirmedAt):"No bank transaction"],
    ["Evidence",cycle.transfer?.evidenceName??"Cycle ledger only"],
  ];
  const download=()=>{
    const csv=[...[['Organizer',event.organizer],['Event',event.name],['Cycle',cycle.id]],...rows].map(row=>row.map(v=>`"${v.replace(/"/g,'""')}"`).join(",")).join("\n");
    const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));
    const anchor=document.createElement("a");anchor.href=url;anchor.download=`scheduled-${event.id}-${cycle.id}.csv`;anchor.click();URL.revokeObjectURL(url);
  };
  return <Card><CardHeader><CardTitle>Organizer payout statement</CardTitle><p className="text-sm text-muted-foreground">{event.organizer} · {cycle.id} · Read-only demo receipt</p></CardHeader><CardContent>
    <dl className="divide-y divide-border">{rows.map(([label,value])=><div key={label} className="grid grid-cols-1 gap-1 py-3 text-sm sm:grid-cols-2"><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-medium sm:text-right">{value}</dd></div>)}</dl>
    {cycle.returnReason && <p className="mt-4 text-sm text-muted-foreground">{cycle.returnReason}</p>}
    <Button variant="outline" className="mt-5" onClick={download}>Download statement</Button>
  </CardContent></Card>;
}
