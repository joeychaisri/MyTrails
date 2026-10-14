import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { eventCalculation } from "@/lib/payout-scheduled/calculation";
import type { ScheduledEvent } from "@/lib/payout-scheduled/types";
import { money,date } from "./format";

const filters=["All","Awaiting review","Awaiting approval","Ready","Completed","Needs attention"] as const;
export default function ScheduledPayoutDashboard({events,onOpen}:{events:ScheduledEvent[];onOpen:(eventId:string,cycleId?:string)=>void}) {
  const [filter,setFilter]=useState<(typeof filters)[number]>("All");
  const visible=events.filter(e=>{
    const status=e.cycles.at(-1)?.status;
    return filter==="All" || filter==="Awaiting review" && ["open","review"].includes(status??"") || filter==="Awaiting approval" && status==="approval" || filter==="Ready" && status==="ready" || filter==="Completed" && ["paid","fee-only","no-payout"].includes(status??"") || filter==="Needs attention" && ["returned","failed","recovery"].includes(status??"");
  });
  const balances=events.map(e=>eventCalculation(e));
  return <div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-3">{[
      ["Event accounts",String(events.length)],
      ["Platform fees outstanding",money(balances.reduce((s,b)=>s+b.feeDueSatang-b.feeCollectedSatang,0))],
      ["Organizer recovery due",money(balances.reduce((s,b)=>s+b.recoveryDueSatang,0))],
    ].map(([label,value])=><Card key={label}><CardContent className="p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></CardContent></Card>)}</div>
    <div className="flex flex-wrap gap-2" aria-label="Payout filters">{filters.map(f=><Button key={f} size="sm" variant={filter===f?"default":"outline"} onClick={()=>setFilter(f)}>{f}</Button>)}</div>
    <div className="grid gap-4 lg:grid-cols-2">{visible.map(e=>{
      const c=e.cycles.at(-1),b=c?.snapshot?.calculation??eventCalculation(e,c?.window.cutoffAt);
      return <button key={e.id} onClick={()=>onOpen(e.id,c?.id)} className="rounded-xl border border-border bg-card p-5 text-left transition-colors hover:bg-muted/30">
        <div className="flex flex-wrap items-start justify-between gap-3"><h3 className="font-semibold">{e.name}</h3><Badge variant="outline">{e.closed?"Account closed":c?.status??"Schedule setup"}</Badge></div>
        <p className="mt-2 text-sm text-muted-foreground">{e.organizer} · Pay on day {e.policy.payDay}</p>
        {c && <p className="mt-3 text-xs text-muted-foreground">Cutoff {date(c.window.cutoffAt)} · Payout {date(c.window.payoutDate)}</p>}
        <div className="mt-4 grid grid-cols-2 gap-4"><div><p className="text-xs text-muted-foreground">{c?.committed?"Transferred this cycle":"Scheduled payout"}</p><p className="mt-1 text-lg font-bold">{money(c?.committed?.transferredSatang??b.payoutSatang)}</p></div><div><p className="text-xs text-muted-foreground">Fee carried forward</p><p className="mt-1 font-semibold">{money(b.feeOutstandingSatang)}</p></div></div>
        <p className="mt-4 text-sm font-semibold text-primary">Open payout record →</p>
      </button>;
    })}</div>
    {!visible.length && <p className="rounded-xl border border-border p-6 text-muted-foreground">No payout records match this filter. Choose All to review the event accounts.</p>}
  </div>;
}
