import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { eventCalculation } from "@/lib/payout-scheduled/calculation";
import { scheduledCloseEligibility } from "@/lib/payout-scheduled/workflow";
import type { ScheduledAction, ScheduledActor, ScheduledEvent } from "@/lib/payout-scheduled/types";
import { money } from "./format";

export default function ScheduledEventClosing({event,actor,onAction,now}:{event:ScheduledEvent;actor:ScheduledActor;onAction:(a:ScheduledAction)=>void;now:string}) {
  const [repayment,setRepayment]=useState("");
  const b=eventCalculation(event),eligibility=scheduledCloseEligibility(event);
  const feeShortfall=Math.max(0,b.feeDueSatang-b.feeCollectedSatang-Math.max(0,b.cashBalanceSatang));
  const incomingDue=b.recoveryDueSatang+feeShortfall;
  const amount=Math.round(Number(repayment)*100);
  return <Card><CardHeader><CardTitle>Event account closing</CardTitle><p className="text-sm text-muted-foreground">A paid cycle and a closed event account are separate outcomes.</p></CardHeader><CardContent className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-3">{[["Cash balance",b.cashBalanceSatang],["Platform fee still to collect",b.feeDueSatang-b.feeCollectedSatang],["Organizer recovery due",b.recoveryDueSatang]].map(([label,value])=><div key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold">{money(Number(value))}</p></div>)}</div>
    {event.closed?<p className="rounded-lg bg-success/10 p-3 font-semibold text-success">Event account closed</p>:<>
      {eligibility.reasons.length>0 && <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{eligibility.reasons.map(r=><li key={r}>{r}</li>)}</ul>}
      {incomingDue>0 && <div className="rounded-lg border border-destructive/30 p-4"><p className="font-semibold">{b.recoveryDueSatang>0?"Organizer repayment case":"Outstanding platform fee"}</p><p className="mt-1 text-sm text-muted-foreground">Record incoming organizer payments. A remaining minimum fee can be paid directly in this demo, then deducted in the next reviewed cycle. This is a demo assumption, not a confirmed Runlah term.</p><label className="mt-3 block text-sm" htmlFor="c-repayment">Repayment amount (THB)</label><Input id="c-repayment" type="number" min="0.01" step="0.01" value={repayment} onChange={e=>setRepayment(e.target.value)} className="mt-1 max-w-xs"/><Button className="mt-3" disabled={actor!=="operator" || !Number.isSafeInteger(amount) || amount<=0 || amount>incomingDue} onClick={()=>onAction({type:"add-transaction",transaction:{id:`repay-${Date.now()}`,kind:"repayment",amountSatang:amount,settledAt:now}})}>{b.recoveryDueSatang>0?"Record organizer repayment":"Record organizer fee payment"}</Button></div>}
      <Button disabled={actor!=="operator" || !eligibility.canClose} onClick={()=>onAction({type:"close-event"})}>Close event account</Button>
      <details className="rounded-lg border border-border p-3 text-sm"><summary className="cursor-pointer font-medium">Demo controls · event completion</summary><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={actor!=="operator"} onClick={()=>onAction({type:"set-closing-state",registrationClosed:true,eventEnded:true,pendingFinancialItems:0})}>Simulate event ended and items cleared</Button><Button size="sm" variant="outline" disabled={actor!=="operator"} onClick={()=>onAction({type:"set-closing-state",registrationClosed:event.registrationClosed,eventEnded:event.eventEnded,pendingFinancialItems:1})}>Simulate pending refund</Button></div></details>
    </>}
  </CardContent></Card>;
}
