import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { eventCalculation } from "@/lib/payout-scheduled/calculation";
import { completedCycle } from "@/lib/payout-scheduled/workflow";
import type { ScheduledAction, ScheduledActor, ScheduledCycle, ScheduledEvent } from "@/lib/payout-scheduled/types";
import ScheduledOrganizerStatement from "./ScheduledOrganizerStatement";
import ScheduledEventClosing from "./ScheduledEventClosing";
import { money,date } from "./format";

export default function ScheduledPayoutDetail({event,cycle,actor,onAction,onSelectCycle,now,onAdvancePayoutDate}:{event:ScheduledEvent;cycle?:ScheduledCycle;actor:ScheduledActor;onAction:(a:ScheduledAction)=>void;onSelectCycle:(id:string)=>void;now:string;onAdvancePayoutDate:()=>void}) {
  const [reference,setReference]=useState(""),[evidence,setEvidence]=useState(""),[reason,setReason]=useState("");
  const [confirmed,setConfirmed]=useState(new Date(Math.max(Date.parse((cycle?.window.payoutDate??"2026-11-07")+"T10:00:00+07:00"),Date.parse(cycle?.approvedAt??now))+7*60*60*1000).toISOString().slice(0,16));
  const latest=event.cycles.at(-1);
  const [month,setMonth]=useState(()=>{const d=new Date((latest?.window.payoutDate??"2026-09-07")+"T12:00:00Z");d.setUTCMonth(d.getUTCMonth()+1);return d.toISOString().slice(0,7);});
  const b=cycle?.snapshot?.calculation??eventCalculation(event,cycle?.window.cutoffAt);
  const isOperator=actor==="operator",done=cycle && completedCycle(cycle);
  const action=(type:"cutoff"|"submit"|"approve"|"complete-zero"|"retry")=>cycle && onAction({type,cycleId:cycle.id});
  const allComplete=event.cycles.every(completedCycle);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-2xl font-bold">{event.name}</h3><p className="mt-1 text-sm text-muted-foreground">{event.organizer}</p></div><Badge variant="outline">{event.closed?"Account closed":cycle?.status??"Schedule setup"}</Badge></div>
    <Card><CardContent className="space-y-3 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold">Monthly schedule · day {event.policy.payDay}</p><p className="mt-1 text-xs text-muted-foreground">{event.policy.payDay===7?"Prior month-end cutoff (demo assumption)":"15th-of-month cutoff"} · Calendar dates, no holiday adjustment in this demo</p></div>{event.cycles.length===0?<div className="flex gap-2">{([7,22] as const).map(day=><Button key={day} variant={event.policy.payDay===day?"default":"outline"} disabled={!isOperator} onClick={()=>onAction({type:"set-schedule",payDay:day})}>Day {day}</Button>)}</div>:<Badge variant="secondary">Schedule locked after first cycle</Badge>}</div>
      <div className="flex flex-wrap gap-2">{event.cycles.map(c=><Button key={c.id} size="sm" variant={cycle?.id===c.id?"default":"outline"} onClick={()=>onSelectCycle(c.id)}>{c.id} · {c.status}</Button>)}</div>
      {!event.closed && allComplete && <div className="flex flex-wrap items-end gap-3"><div><label htmlFor="c-month" className="text-xs text-muted-foreground">Next payout month</label><Input id="c-month" type="month" value={month} onChange={e=>setMonth(e.target.value)}/></div><Button variant="outline" disabled={!isOperator || !month} onClick={()=>onAction({type:"generate-cycle",cycleId:month,payoutMonth:month})}>Generate next cycle</Button></div>}
    </CardContent></Card>
    {cycle && <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>Cycle calculation · {cycle.id}</CardTitle><Badge variant="outline">{done?"Committed ledger":cycle.snapshot?"Locked approval snapshot":"Calculation preview"}</Badge></div><p className="text-sm text-muted-foreground">Cutoff {date(cycle.window.cutoffAt)} · Pay {date(cycle.window.payoutDate)} · Asia/Bangkok</p></CardHeader><CardContent className="space-y-5">
      <dl className="divide-y divide-border">{[
        ["Paid participants to cutoff",String(b.paidParticipants)],
        ["Collected to cutoff",money(b.salesSatang)],
        ["Refunds to cutoff",money(b.refundsSatang)],
        ["Organizer payments to cutoff",money(b.repaymentsSatang)],
        ["Fee due · ฿15/person, minimum 500",money(b.feeDueSatang)],
        ["Fees collected before this cycle",money(b.feeCollectedSatang)],
        ["Available after prior payouts",money(b.cashBalanceSatang)],
        ["Post-cutoff refund adjustment",money(b.postCutoffRefundAdjustmentSatang??0)],
        ["Fee deducted this cycle",money(b.feeToDeductSatang)],
        ["Fee carried forward",money(b.feeOutstandingSatang)],
        ["Scheduled payout",money(b.payoutSatang)],
      ].map(([label,value])=><div key={label} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
      <p className="rounded-lg bg-muted p-3 text-sm">Platform fees are collected first. If the available money is insufficient, the unpaid fee carries forward. Additional participants above 500 add only the fee not collected before. No reserve or advance cap is applied in this demo.</p>
      {cycle.returnReason && <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">{cycle.returnReason}</p>}
      <p className="text-sm">Receiving account: <strong>{cycle.snapshot?.bankAccount??event.bankAccount}</strong> · {event.bankVerified?"Verified":"Verification required"}</p>
      {done && <p className="font-semibold text-success">{cycle.status==="fee-only"?"Fee-only cycle completed":cycle.status==="no-payout"?"Cycle completed — no transfer":"Payout confirmed"}</p>}
      {!event.closed && <div className="space-y-3">
        {cycle.status==="open" && <Button disabled={!isOperator} onClick={()=>action("cutoff")}>Simulate cycle cutoff</Button>}
        {["review","returned"].includes(cycle.status) && <Button disabled={!isOperator || !event.bankVerified || Boolean(event.pendingFinancialItems)} onClick={()=>action("submit")}>Submit for approval</Button>}
        {cycle.status==="approval" && <><p className="text-sm text-muted-foreground">Prepared by {cycle.snapshot?.preparedBy}. Independent Finance Approver review is required.</p><div className="flex flex-wrap gap-3"><Button disabled={isOperator} onClick={()=>action("approve")}>Approve payout</Button><Input aria-label="Send-back reason" value={reason} onChange={e=>setReason(e.target.value)} placeholder="Reason for sending back" className="max-w-sm"/><Button variant="outline" disabled={isOperator || !reason.trim()} onClick={()=>onAction({type:"return",cycleId:cycle.id,reason})}>Send back</Button></div></>}
        {cycle.status==="ready" && b.payoutSatang===0 && <Button disabled={!isOperator} onClick={()=>action("complete-zero")}>Complete without transfer</Button>}
        {cycle.status==="ready" && b.payoutSatang>0 && <div className="space-y-3 rounded-lg border border-border p-4"><p className="font-semibold">Record confirmed bank transfer</p><p className="text-xs text-muted-foreground">Record the bank's confirmed outcome; this demo does not move money.</p><div className="grid gap-3 sm:grid-cols-2"><div><label htmlFor="c-reference" className="text-sm">Bank reference</label><Input id="c-reference" value={reference} onChange={e=>setReference(e.target.value)}/></div><div><label htmlFor="c-confirmed" className="text-sm">Confirmed time (Bangkok)</label><Input id="c-confirmed" type="datetime-local" value={confirmed} onChange={e=>setConfirmed(e.target.value)}/></div></div><div><label htmlFor="c-evidence" className="text-sm">Transfer evidence</label><Input id="c-evidence" type="file" accept=".pdf,image/*" onChange={e=>setEvidence(e.target.files?.[0]?.name??"")}/></div><Button disabled={!isOperator || !reference.trim() || !evidence || !confirmed} onClick={()=>onAction({type:"confirm-transfer",cycleId:cycle.id,reference,evidenceName:evidence,confirmedAt:new Date(confirmed+":00+07:00").toISOString()})}>Record confirmed transfer</Button></div>}
        {cycle.status==="failed" && <Button disabled={!isOperator} onClick={()=>action("retry")}>Repair and retry transfer</Button>}
      </div>}
      {cycle.previousSnapshots?.length ? <p className="text-xs text-muted-foreground">{cycle.previousSnapshots.length} earlier preparation snapshot(s) retained in this demo's audit record.</p>:null}
    </CardContent></Card>}
    {cycle && <ScheduledOrganizerStatement event={event} cycle={cycle}/>}
    <ScheduledEventClosing event={event} actor={actor} onAction={onAction} now={now}/>
    {!event.closed && <details className="rounded-xl border border-border p-4 text-sm"><summary className="cursor-pointer font-semibold">Demo controls · financial and bank events</summary><p className="mt-3 text-xs text-muted-foreground">Demo date: {date(now)}</p><div className="mt-4 flex flex-wrap gap-2">
      {cycle && <Button size="sm" variant="outline" onClick={onAdvancePayoutDate}>Simulate payout date</Button>}
      <Button size="sm" variant="outline" disabled={!isOperator} onClick={()=>onAction({type:"add-transaction",transaction:{id:`extra-${Date.now()}`,registrationId:`extra-${Date.now()}`,kind:"sale",amountSatang:1000000,settledAt:now}})}>Simulate ฿10,000 new receipts</Button>
      <Button size="sm" variant="outline" disabled={!isOperator} onClick={()=>onAction({type:"add-transaction",transaction:{id:`refund-${Date.now()}`,kind:"refund",amountSatang:5000000,settledAt:now}})}>Simulate ฿50,000 settled refund</Button>
      <Button size="sm" variant="outline" disabled={!isOperator} onClick={()=>onAction({type:"change-bank",account:event.bankAccount.includes("5678")?"Demo bank ···1234":"Demo bank ···5678"})}>Simulate bank-account change</Button>
      {!event.bankVerified && <Button size="sm" variant="outline" disabled={!isOperator} onClick={()=>onAction({type:"verify-bank"})}>Simulate account verified</Button>}
      {cycle?.status==="ready" && b.payoutSatang>0 && <Button size="sm" variant="outline" disabled={!isOperator} onClick={()=>onAction({type:"bank-failed",cycleId:cycle.id,reason:"Demo bank rejected the transfer"})}>Simulate bank rejection</Button>}
    </div></details>}
    <Card><CardHeader><CardTitle>Activity history</CardTitle></CardHeader><CardContent><ol className="space-y-3 text-sm">{event.activity.map((a,i)=><li key={i} className="break-words"><p className="font-medium">{a.message.replace(/-/g," ")}</p><p className="text-xs text-muted-foreground">{a.actor} · {date(a.at)}</p></li>)}</ol></CardContent></Card>
  </div>;
}
