import { beforeEach, describe, expect, it } from "vitest";
import { reduceScheduledEvent, scheduledCloseEligibility } from "@/lib/payout-scheduled/workflow";
import { loadScheduledDemo, saveScheduledDemo, SCHEDULED_STORAGE_KEY } from "@/lib/payout-scheduled/storage";
import type { ScheduledEvent, ScheduledAction, ScheduledActor } from "@/lib/payout-scheduled/types";

const fixture = (count=300):ScheduledEvent => ({id:"test",name:"Test run",organizer:"Demo organizer",policy:{payDay:7,feePerParticipantSatang:1500,minimumParticipants:500,countBasis:"ever-paid"},bankAccount:"Demo bank 1234",bankVersion:1,bankVerified:true,registrationClosed:false,eventEnded:false,pendingFinancialItems:0,transactions:Array.from({length:count},(_,i)=>({id:`sale-${i}`,registrationId:`reg-${i}`,kind:"sale",amountSatang:100000,settledAt:"2026-09-01T03:00:00Z"})),cycles:[],closed:false,activity:[]});
const act=(event:ScheduledEvent,action:ScheduledAction,actor:ScheduledActor="operator",actorId=actor)=>reduceScheduledEvent(event,action,{actor,actorId,now:"2026-11-07T03:00:00Z"});
const cycle=(count=300)=>act(act(fixture(count),{type:"generate-cycle",cycleId:"oct",payoutMonth:"2026-10"}),{type:"cutoff",cycleId:"oct"});
const ready=(count=300)=>act(act(cycle(count),{type:"submit",cycleId:"oct"}),{type:"approve",cycleId:"oct"},"approver");
const transfer:ScheduledAction={type:"confirm-transfer",cycleId:"oct",reference:"DEMO-001",confirmedAt:"2026-11-07T03:00:00Z",evidenceName:"demo-proof.pdf"};

describe("scheduled ledger workflow",()=>{
  it("re-prepares a returned payout with a disclosed post-cutoff refund adjustment",()=>{
    let r=act(ready(),{type:"add-transaction",transaction:{id:"late",kind:"refund",amountSatang:5000000,settledAt:"2026-10-01T03:00:00Z"}});
    r=act(r,{type:"submit",cycleId:"oct"});
    expect(r.cycles[0].snapshot?.calculation.payoutSatang).toBe(24250000);
    r=act(r,{type:"approve",cycleId:"oct"},"approver");
    r=act(r,{...transfer,confirmedAt:"2026-11-07T03:00:00Z"});
    expect(r.cycles[0].committed?.transferredSatang).toBe(24250000);
    expect(scheduledCloseEligibility({...r,eventEnded:true,registrationClosed:true}).canClose).toBe(true);
  });
  it("rejects a transfer confirmed before its approval was prepared",()=>{
    expect(()=>act(ready(),{...transfer,confirmedAt:"2026-10-07T03:00:00Z"})).toThrow(/prepar|approv/i);
  });
  it("commits fees and cash once, after independent approval and confirmed evidence",()=>{
    const r=ready(); expect(r.cycles[0].committed).toBeUndefined();
    const paid=act(r,transfer); expect(paid.cycles[0].committed?.transferredSatang).toBe(29250000);
    expect(paid.cycles[0].committed?.feeDeductedSatang).toBe(750000);
    expect(act(paid,transfer)).toEqual(paid);
    expect(r.cycles[0].status).toBe("ready");
  });
  it("rejects operator approval, self-approval, and missing transfer evidence",()=>{
    const submitted=act(cycle(),{type:"submit",cycleId:"oct"});
    expect(()=>act(submitted,{type:"approve",cycleId:"oct"})).toThrow();
    expect(()=>act(submitted,{type:"approve",cycleId:"oct"},"approver","operator")).toThrow();
    expect(()=>act(ready(),{...transfer,evidenceName:""})).toThrow();
  });
  it("completes fee-only and no-payout cycles without a bank reference",()=>{
    const short=act(ready(5),{type:"complete-zero",cycleId:"oct"});
    expect(short.cycles[0].status).toBe("fee-only"); expect(short.cycles[0].transfer).toBeUndefined();
    expect(short.cycles[0].committed?.feeDeductedSatang).toBe(500000);
    expect(scheduledCloseEligibility({...short,eventEnded:true,registrationClosed:true}).canClose).toBe(false);
    let paid=act(ready(),transfer);
    paid=act(paid,{type:"generate-cycle",cycleId:"nov",payoutMonth:"2026-11"});
    paid=act(paid,{type:"cutoff",cycleId:"nov"}); paid=act(paid,{type:"submit",cycleId:"nov"});
    paid=act(paid,{type:"approve",cycleId:"nov"},"approver"); paid=act(paid,{type:"complete-zero",cycleId:"nov"});
    expect(paid.cycles[1].status).toBe("no-payout"); expect(paid.cycles[1].committed?.feeDeductedSatang).toBe(0);
  });
  it("requires fresh approval after changing the receiving account",()=>{
    let r=act(ready(),{type:"change-bank",account:"Demo new account"});
    expect(r.cycles[0].status).toBe("returned"); expect(r.bankVerified).toBe(false);
    expect(()=>act(r,transfer)).toThrow(); expect(r.cycles[0].snapshot?.bankAccount).toBe("Demo bank 1234");
    r=act(r,{type:"verify-bank"}); r=act(r,{type:"submit",cycleId:"oct"});
    expect(r.cycles[0].previousSnapshots).toHaveLength(1);
  });
  it("keeps failed transfers uncommitted and retries without double deductions",()=>{
    let r=act(ready(),{type:"bank-failed",cycleId:"oct",reason:"Receiving bank unavailable"});
    expect(r.cycles[0].committed).toBeUndefined();
    r=act(r,{type:"retry",cycleId:"oct"}); r=act(r,transfer);
    expect(r.cycles[0].committed?.feeDeductedSatang).toBe(750000);
  });
  it("invalidates an unaffordable approved transfer after a late refund",()=>{
    const r=act(ready(),{type:"add-transaction",transaction:{id:"late-refund",kind:"refund",amountSatang:5000000,settledAt:"2026-10-01T03:00:00Z"}});
    expect(r.cycles[0].status).toBe("returned"); expect(()=>act(r,transfer)).toThrow();
  });
  it("leaves new post-cutoff sales for the next cycle",()=>{
    const r=act(ready(),{type:"add-transaction",transaction:{id:"new-sale",registrationId:"new",kind:"sale",amountSatang:100000,settledAt:"2026-10-01T03:00:00Z"}});
    expect(r.cycles[0].status).toBe("ready"); expect(r.cycles[0].snapshot?.calculation.payoutSatang).toBe(29250000);
  });
  it("locks the schedule and prevents newer cycles consuming an unresolved balance",()=>{
    expect(()=>act(cycle(),{type:"set-schedule",payDay:22})).toThrow();
    expect(()=>act(cycle(),{type:"generate-cycle",cycleId:"nov",payoutMonth:"2026-11"})).toThrow();
  });
  it("closes an exact-zero event without another transfer and blocks pending items",()=>{
    const paid={...act(ready(),transfer),registrationClosed:true,eventEnded:true};
    expect(scheduledCloseEligibility(paid).canClose).toBe(true);
    expect(act(paid,{type:"close-event"}).closed).toBe(true);
    expect(()=>act({...paid,pendingFinancialItems:1},{type:"close-event"})).toThrow();
  });
  it("keeps partial recovery open and closes after full repayment",()=>{
    let r={...act(ready(),transfer),registrationClosed:true,eventEnded:true};
    r=act(r,{type:"add-transaction",transaction:{id:"refund",kind:"refund",amountSatang:5000000,settledAt:"2026-10-01T03:00:00Z"}});
    r=act(r,{type:"add-transaction",transaction:{id:"repay1",kind:"repayment",amountSatang:2000000,settledAt:"2026-10-02T03:00:00Z"}});
    expect(scheduledCloseEligibility(r).canClose).toBe(false);
    r=act(r,{type:"add-transaction",transaction:{id:"repay2",kind:"repayment",amountSatang:3000000,settledAt:"2026-10-03T03:00:00Z"}});
    expect(scheduledCloseEligibility(r).canClose).toBe(true);
  });
});
describe("isolated C persistence",()=>{
  beforeEach(()=>localStorage.clear());
  it("recovers invalid storage and leaves A/B history intact",()=>{
    localStorage.setItem("mytrails-payout-workflow-demo-v6","prior-A-B-state");
    localStorage.setItem(SCHEDULED_STORAGE_KEY,"bad-json");
    expect(loadScheduledDemo().recovered).toBe(true);
    saveScheduledDemo({version:1,events:[fixture()]});
    expect(loadScheduledDemo().state.events[0].id).toBe("test");
    expect(localStorage.getItem("mytrails-payout-workflow-demo-v6")).toBe("prior-A-B-state");
  });
  it("rejects stale versions and invalid monetary state",()=>{
    localStorage.setItem(SCHEDULED_STORAGE_KEY,JSON.stringify({version:2,events:[]})); expect(loadScheduledDemo().recovered).toBe(true);
    const bad=fixture();bad.transactions[0].amountSatang=-1;
    localStorage.setItem(SCHEDULED_STORAGE_KEY,JSON.stringify({version:1,events:[bad]})); expect(loadScheduledDemo().recovered).toBe(true);
  });
  it("recovers impossible calendar dates and multiple unresolved cycles",()=>{
    const bad=cycle();bad.cycles[0].window.payoutDate="2026-13-07";
    localStorage.setItem(SCHEDULED_STORAGE_KEY,JSON.stringify({version:1,events:[bad]}));
    expect(loadScheduledDemo().recovered).toBe(true);
    const duplicated=cycle();duplicated.cycles.push({...duplicated.cycles[0],id:"extra"});
    localStorage.setItem(SCHEDULED_STORAGE_KEY,JSON.stringify({version:1,events:[duplicated]}));
    expect(loadScheduledDemo().recovered).toBe(true);
  });
});
