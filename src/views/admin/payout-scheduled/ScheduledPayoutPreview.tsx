import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loadScheduledDemo,saveScheduledDemo } from "@/lib/payout-scheduled/storage";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";
import type { ScheduledAction,ScheduledActor,ScheduledDemoState } from "@/lib/payout-scheduled/types";
import { scheduledPayoutSeed,SCHEDULED_DEMO_NOW } from "@/data/scheduledPayoutDemoData";
import ScheduledPayoutDashboard from "./ScheduledPayoutDashboard";
import ScheduledPayoutDetail from "./ScheduledPayoutDetail";

export interface ScheduledPayoutPreviewProps {
  initialEventId?:string;initialCycleId?:string;initialActor?:ScheduledActor;initialState?:ScheduledDemoState;persist?:boolean;
  onEventChange?:(eventId:string|null,cycleId?:string)=>void;
}
export default function ScheduledPayoutPreview({initialEventId,initialCycleId,initialActor="operator",initialState,persist=true,onEventChange}:ScheduledPayoutPreviewProps) {
  const [loaded]=useState(()=>initialState?{state:structuredClone(initialState),recovered:false}:persist?loadScheduledDemo():{state:structuredClone(scheduledPayoutSeed),recovered:false});
  const [state,setState]=useState(loaded.state),[actor,setActor]=useState(initialActor),[error,setError]=useState(loaded.recovered?"Saved demo could not be read. Fresh C scenarios have been loaded; A/B history is intact.":"");
  const [selection,setSelection]=useState<{eventId?:string;cycleId?:string}>({eventId:initialEventId,cycleId:initialCycleId});
  const [demoNow,setDemoNow]=useState(()=>new Date(Math.max(Date.parse(SCHEDULED_DEMO_NOW),...loaded.state.events.flatMap(e=>e.activity.map(a=>Date.parse(a.at))))).toISOString());
  useEffect(()=>setSelection({eventId:initialEventId,cycleId:initialCycleId}),[initialEventId,initialCycleId]);
  const [pending,setPending]=useState<ScheduledAction|null>(null);
  const event=state.events.find(e=>e.id===selection.eventId);
  const cycle=event?.cycles.find(c=>c.id===selection.cycleId)??(!selection.cycleId?event?.cycles.at(-1):undefined);
  const hasSelection=Boolean(selection.eventId || selection.cycleId);
  const notFound=hasSelection && (!event || Boolean(selection.cycleId && !cycle));
  const select=(eventId?:string,cycleId?:string)=>{setSelection({eventId,cycleId});onEventChange?.(eventId??null,cycleId);setError("");};
  const apply=()=>{
    if(!event || !pending) return;
    try {
      const now="cycleId" in pending && cycle && pending.type==="cutoff" && cycle.window.cutoffAt>demoNow?new Date(Date.parse(cycle.window.cutoffAt)+1000).toISOString():demoNow;
      const updated=reduceScheduledEvent(event,pending,{actor,actorId:actor==="operator"?"Nina · Operator":"Mek · Approver",now});
      const next={...state,events:state.events.map(e=>e.id===updated.id?updated:e)};
      if(persist)saveScheduledDemo(next);setState(next);setDemoNow(now);setError("");
      if(pending.type==="generate-cycle")select(updated.id,pending.cycleId);
    } catch(e){setError(e instanceof Error?e.message:"The action could not be saved.");}
    setPending(null);
  };
  const reset=()=>{try{const next=structuredClone(scheduledPayoutSeed);if(persist)saveScheduledDemo(next);setState(next);setDemoNow(SCHEDULED_DEMO_NOW);setSelection({});onEventChange?.(null);setError("");}catch{setError("The demo could not be saved. Browser storage may be unavailable.");}};
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex flex-wrap gap-2"><Badge variant="outline">Option C · Draft experiment</Badge><Badge variant="secondary">Inspired by Runlah · demo assumptions</Badge></div><h2 className="mt-3 text-2xl font-bold">Scheduled full payouts</h2><p className="mt-2 max-w-3xl text-sm text-muted-foreground">Monthly payouts after registration-service fees. ฿15 per paid participant, minimum 500. Each event receives its available balance on the agreed schedule.</p></div><Button variant="outline" size="sm" onClick={reset}>Reset C demo</Button></div>
    <Card><CardContent className="flex flex-wrap items-center justify-between gap-4 p-4"><p className="max-w-xl text-xs text-muted-foreground">Interactive browser-only demo. No production records are changed and no money or notifications are sent.</p><div className="flex flex-wrap gap-2"><Button size="sm" variant={actor==="operator"?"default":"outline"} onClick={()=>setActor("operator")}>Finance Operator</Button><Button size="sm" variant={actor==="approver"?"default":"outline"} onClick={()=>setActor("approver")}>Finance Approver</Button></div></CardContent></Card>
    <details className="rounded-lg border border-border bg-muted/20 p-4 text-sm"><summary className="cursor-pointer font-semibold">Reference terms and demo assumptions</summary><div className="mt-3 grid gap-4 sm:grid-cols-2"><div><p className="font-semibold">Reported by Joey after speaking with Runlah</p><ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground"><li>฿15 per participant, minimum 500; 500 is not a cap.</li><li>One payout per month, on the agreed 7th or 22nd.</li><li>First payout deducts the registration-service fee.</li><li>The remaining collected amount is transferred.</li></ul></div><div><p className="font-semibold">Assumptions for this C experiment</p><ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground"><li>Count unique ever-paid registrations; refunds do not reduce the fee.</li><li>Unpaid fees carry forward; later growth adds incremental fees.</li><li>Day 7 uses prior month-end, day 22 uses the 15th; no holiday adjustment.</li><li>No reserve/cap; late refunds may require organizer repayment.</li></ul></div></div><p className="mt-3 text-xs text-muted-foreground">Interview recorded 14 Oct 2026. The assumptions have not been confirmed by Runlah or approved as MyTrails policy.</p></details>
    {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
    {hasSelection && <Button variant="ghost" onClick={()=>select()}>Back to payout list</Button>}
    {notFound?<Card><CardContent className="p-6"><p>Payout record not found: {selection.eventId} / {selection.cycleId}. Return to the payout list to choose an available demo record.</p></CardContent></Card>:event?<ScheduledPayoutDetail key={`${event.id}-${cycle?.id??"setup"}`} event={event} cycle={cycle} actor={actor} now={demoNow} onAdvancePayoutDate={()=>cycle&&setDemoNow(new Date(Math.max(Date.parse(demoNow),Date.parse(cycle.window.payoutDate+"T10:00:00+07:00"))).toISOString())} onAction={setPending} onSelectCycle={id=>select(event.id,id)}/>:<ScheduledPayoutDashboard events={state.events} onOpen={select}/>}
    <Dialog open={Boolean(pending)} onOpenChange={open=>!open&&setPending(null)}><DialogContent><DialogHeader><DialogTitle>Confirm demo action</DialogTitle><DialogDescription>{pending?.type.replace(/-/g," ")} for {event?.name}. This changes only the C demo saved in this browser.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={()=>setPending(null)}>Cancel</Button><Button onClick={apply}>Confirm action</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
