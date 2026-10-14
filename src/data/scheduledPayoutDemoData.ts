import type { ScheduledDemoState, ScheduledEvent, ScheduledTransaction } from "@/lib/payout-scheduled/types";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";

export const SCHEDULED_DEMO_NOW="2026-11-08T05:00:00Z";
function sales(count:number,start=0,date="2026-09-01T03:00:00Z"):ScheduledTransaction[] {return Array.from({length:count},(_,i)=>({id:`sale-${start+i}`,registrationId:`runner-${start+i}`,kind:"sale",amountSatang:100000,settledAt:date}));}
const base=(id:string,name:string,count:number):ScheduledEvent=>({id,name,organizer:"Trail Events Co. · demo",policy:{payDay:7,feePerParticipantSatang:1500,minimumParticipants:500,countBasis:"ever-paid"},bankAccount:"Demo bank ···1234",bankVersion:1,bankVerified:true,registrationClosed:false,eventEnded:false,pendingFinancialItems:0,transactions:sales(count),cycles:[],closed:false,activity:[]});
const op=(e:ScheduledEvent,a:Parameters<typeof reduceScheduledEvent>[1],actor:"operator"|"approver"="operator")=>reduceScheduledEvent(e,a,{actor,actorId:actor==="operator"?"Nina · Operator":"Mek · Approver",now:SCHEDULED_DEMO_NOW});
function prepared(e:ScheduledEvent) { e=op(e,{type:"generate-cycle",cycleId:"oct-2026",payoutMonth:"2026-10"});return op(e,{type:"cutoff",cycleId:"oct-2026"}); }
function paid(e:ScheduledEvent) {
  const historical=(action:Parameters<typeof reduceScheduledEvent>[1],actor:"operator"|"approver"="operator",now="2026-10-07T02:00:00Z")=>{
    e=reduceScheduledEvent(e,action,{actor,actorId:actor==="operator"?"Nina · Operator":"Mek · Approver",now});
  };
  historical({type:"generate-cycle",cycleId:"oct-2026",payoutMonth:"2026-10"});historical({type:"cutoff",cycleId:"oct-2026"});historical({type:"submit",cycleId:"oct-2026"});historical({type:"approve",cycleId:"oct-2026"},"approver");
  historical({type:"confirm-transfer",cycleId:"oct-2026",reference:"DEMO-OCT-01",confirmedAt:"2026-10-07T03:00:00Z",evidenceName:"demo-oct-receipt.pdf"},"operator","2026-10-07T03:00:00Z");return e;
}
function createSeed():ScheduledDemoState {
  const normal=prepared(base("c-normal","Community Run · first payout",300));
  const shortage=prepared(base("c-fee-shortage","Small Run · fee carry-forward",5));
  let growth=paid(base("c-growth","Growing Run · 300 to 600 runners",300));growth.transactions.push(...sales(300,300,"2026-10-01T03:00:00Z"));growth=op(growth,{type:"generate-cycle",cycleId:"nov-2026",payoutMonth:"2026-11"});growth=op(growth,{type:"cutoff",cycleId:"nov-2026"});
  let recovery=paid(base("c-refund-recovery","Cancelled Run · organizer recovery",300));recovery=op(recovery,{type:"add-transaction",transaction:{id:"refund-50k",kind:"refund",amountSatang:5000000,settledAt:"2026-10-01T03:00:00Z"}});recovery=op(recovery,{type:"generate-cycle",cycleId:"nov-2026",payoutMonth:"2026-11"});recovery=op(recovery,{type:"cutoff",cycleId:"nov-2026"});recovery.eventEnded=true;recovery.registrationClosed=true;
  let failed=prepared(base("c-bank-failure","Ridge Run · transfer retry",300));failed=op(failed,{type:"submit",cycleId:"oct-2026"});failed=op(failed,{type:"approve",cycleId:"oct-2026"},"approver");failed=op(failed,{type:"bank-failed",cycleId:"oct-2026",reason:"Demo receiving bank unavailable"});
  const closed=paid(base("c-zero-close","Finished Run · zero-balance closing",300));closed.eventEnded=true;closed.registrationClosed=true;
  return {version:1,events:[normal,shortage,growth,recovery,failed,closed,base("c-schedule-setup","New Community Run · choose payout day",300)]};
}
export const scheduledPayoutSeed=createSeed();
