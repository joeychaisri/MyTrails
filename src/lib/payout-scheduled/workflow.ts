import { eventCalculation, validTimestamp } from "./calculation";
import { scheduledWindow } from "./schedule";
import type { ScheduledAction, ScheduledActor, ScheduledCloseEligibility, ScheduledCycle, ScheduledEvent, ScheduledSnapshot } from "./types";

export const completedCycle = (cycle: ScheduledCycle) => ["paid","fee-only","no-payout"].includes(cycle.status);
export function scheduledCloseEligibility(event: ScheduledEvent): ScheduledCloseEligibility {
  const balance=eventCalculation(event),reasons:string[]=[];
  if (!event.registrationClosed) reasons.push("Registration is still open.");
  if (!event.eventEnded) reasons.push("The event has not ended.");
  if (event.pendingFinancialItems) reasons.push("Resolve pending payments, refunds or disputes.");
  if (event.cycles.some(c=>!completedCycle(c))) reasons.push("Complete outstanding payout cycles.");
  if (balance.cashBalanceSatang>0) reasons.push("Pay or deduct the remaining balance in a payout cycle.");
  if (balance.recoveryDueSatang>0) reasons.push("Recover the outstanding organizer balance.");
  if (balance.feeDueSatang>balance.feeCollectedSatang) reasons.push("Collect the outstanding platform fee.");
  return {canClose:reasons.length===0,reasons};
}
const requireCondition=(condition: unknown,message: string): void=>{if(!condition) throw new Error(message);};

// singleAdmin: the platform runs payouts with one admin, so the preparer may also approve (Joey, 29 Oct 2026).
export function reduceScheduledEvent(original: ScheduledEvent, action: ScheduledAction, context: {actor:ScheduledActor;actorId:string;now:string;singleAdmin?:boolean}): ScheduledEvent {
  validTimestamp(context.now);
  requireCondition(context.actorId.trim(),"An actor identity is required.");
  if ("cycleId" in action) {
    const old=original.cycles.find(c=>c.id===action.cycleId);
    if (old && completedCycle(old) && ["complete-zero","confirm-transfer"].includes(action.type)) return original;
  }
  requireCondition(!original.closed,"This event account is already closed.");
  const event:ScheduledEvent=JSON.parse(JSON.stringify(original));
  const operator=()=>requireCondition(context.actor==="operator","Only Finance Operator can perform this action.");
  const approver=()=>requireCondition(context.actor==="approver","Only Finance Approver can perform this action.");
  const find=()=>{
    requireCondition("cycleId" in action,"Cycle ID is required.");
    const cycle=event.cycles.find(c=>c.id===(action as {cycleId:string}).cycleId);
    requireCondition(cycle,"Payout cycle not found."); return cycle!;
  };
  const invalidate=(cycle:ScheduledCycle,reason:string)=>{cycle.status="returned";cycle.returnReason=reason;cycle.approvedBy=undefined;cycle.approvedAt=undefined;};
  const canTransfer=(cycle:ScheduledCycle)=>{
    const snap=cycle.snapshot!;
    requireCondition(event.bankVerified && snap.bankVersion===event.bankVersion && snap.bankAccount===event.bankAccount,"Verify the account and submit a fresh approval.");
    const live=eventCalculation(event);
    requireCondition(live.cashBalanceSatang>=snap.calculation.payoutSatang+snap.calculation.feeToDeductSatang,"Approved payout is no longer affordable; review the new refunds.");
    requireCondition(!event.pendingFinancialItems,"Resolve pending financial exceptions first.");
  };
  switch(action.type) {
    case "set-schedule":operator();requireCondition(event.cycles.length===0,"Schedule is locked after a cycle is generated.");requireCondition([7,22].includes(action.payDay),"Choose day 7 or 22.");event.policy.payDay=action.payDay;break;
    case "generate-cycle": {
      operator();requireCondition(action.cycleId.trim() && !event.cycles.some(c=>c.id===action.cycleId),"Cycle ID must be unique.");
      requireCondition(event.cycles.every(completedCycle),"Resolve the previous cycle before opening another.");
      const window=scheduledWindow(action.payoutMonth,action.payDay??event.policy.payDay);
      requireCondition(event.cycles.every(c=>validTimestamp(c.window.cutoffAt)<validTimestamp(window.cutoffAt)),"Cycle dates must advance chronologically.");
      event.cycles.push({id:action.cycleId,window,status:"open"});break;
    }
    case "cutoff": {
      operator();const c=find();requireCondition(c.status==="open","Only open cycles can reach cutoff.");
      requireCondition(validTimestamp(context.now)>=validTimestamp(c.window.cutoffAt),"The cycle cutoff has not arrived.");
      c.status=eventCalculation(event,c.window.cutoffAt).recoveryDueSatang>0 ? "recovery" : "review";break;
    }
    case "submit": {
      operator();const c=find();requireCondition(["review","returned"].includes(c.status),"Cycle is not ready for preparation.");
      requireCondition(event.bankVerified && !event.pendingFinancialItems,"Verify the bank and resolve pending financial exceptions.");
      const calculation=eventCalculation(event,c.window.cutoffAt);
      // Keep the sales cutoff, but disclose a refund adjustment when later refunds
      // reduce the cash actually available for this untransferred payout.
      const live=eventCalculation(event);
      const adjustment=Math.max(0,calculation.cashBalanceSatang-live.cashBalanceSatang);
      if(adjustment) {
        calculation.postCutoffRefundAdjustmentSatang=adjustment;
        calculation.cashBalanceSatang-=adjustment;
        calculation.feeToDeductSatang=Math.min(Math.max(calculation.cashBalanceSatang,0),calculation.feeDueSatang-calculation.feeCollectedSatang);
        calculation.feeOutstandingSatang=calculation.feeDueSatang-calculation.feeCollectedSatang-calculation.feeToDeductSatang;
        calculation.payoutSatang=Math.max(calculation.cashBalanceSatang-calculation.feeToDeductSatang,0);
        calculation.recoveryDueSatang=Math.max(-calculation.cashBalanceSatang,0);
      }
      requireCondition(!calculation.recoveryDueSatang,"Recover the negative balance before preparing a payout.");
      if(c.snapshot) c.previousSnapshots=[...(c.previousSnapshots??[]),c.snapshot];
      const snapshot:ScheduledSnapshot={calculation,sourceTransactionIds:event.transactions.filter(t=>validTimestamp(t.settledAt)<=validTimestamp(c.window.cutoffAt)).map(t=>t.id),bankVersion:event.bankVersion,bankAccount:event.bankAccount,preparedBy:context.actorId,preparedAt:context.now};
      c.snapshot=snapshot;c.status="approval";c.approvedBy=undefined;c.approvedAt=undefined;c.returnReason=undefined;break;
    }
    case "approve": {
      approver();const c=find();requireCondition(c.status==="approval" && c.snapshot,"No prepared snapshot awaits approval.");
      requireCondition(context.singleAdmin || c.snapshot!.preparedBy!==context.actorId,"The preparer cannot approve their own payout.");
      canTransfer(c);c.status="ready";c.approvedBy=context.actorId;c.approvedAt=context.now;break;
    }
    case "return": {approver();const c=find();requireCondition(c.status==="approval" && action.reason.trim(),"Return a submitted calculation with a reason.");invalidate(c,action.reason.trim());break;}
    case "confirm-transfer": {
      operator();const c=find();requireCondition(c.status==="ready" && c.snapshot,"Transfer requires an approved snapshot.");canTransfer(c);
      requireCondition(c.snapshot!.calculation.payoutSatang>0,"Use no-transfer completion for a zero payout.");
      requireCondition(action.reference.trim() && action.evidenceName.trim(),"Reference and transfer evidence are required.");
      const confirmed=validTimestamp(action.confirmedAt);
      requireCondition(c.approvedAt && confirmed>=validTimestamp(c.approvedAt) && confirmed>=validTimestamp(c.snapshot!.preparedAt),"Transfer confirmation cannot predate preparation or approval.");
      requireCondition(confirmed>=Date.parse(c.window.payoutDate+"T00:00:00+07:00") && confirmed<=validTimestamp(context.now),"Confirmation must be on/after the payout date and no later than demo time.");
      c.transfer={reference:action.reference.trim(),confirmedAt:action.confirmedAt,evidenceName:action.evidenceName.trim()};
      c.committed={id:c.id,cutoffAt:c.window.cutoffAt,feeDeductedSatang:c.snapshot!.calculation.feeToDeductSatang,transferredSatang:c.snapshot!.calculation.payoutSatang};c.status="paid";break;
    }
    case "complete-zero": {
      operator();const c=find();requireCondition(c.status==="ready" && c.snapshot?.calculation.payoutSatang===0,"No-transfer completion requires an approved zero payout.");canTransfer(c);
      c.committed={id:c.id,cutoffAt:c.window.cutoffAt,feeDeductedSatang:c.snapshot!.calculation.feeToDeductSatang,transferredSatang:0};
      c.status=c.committed.feeDeductedSatang>0?"fee-only":"no-payout";break;
    }
    case "bank-failed": {operator();const c=find();requireCondition(c.status==="ready" && c.snapshot!.calculation.payoutSatang>0 && action.reason.trim(),"Only an approved positive transfer can fail.");c.status="failed";c.returnReason=action.reason.trim();break;}
    case "retry": {operator();const c=find();requireCondition(c.status==="failed","Only failed transfers can retry.");canTransfer(c);c.status="ready";break;}
    case "change-bank":operator();requireCondition(action.account.trim(),"Bank account is required.");event.bankAccount=action.account.trim();event.bankVersion++;event.bankVerified=false;event.cycles.filter(c=>["approval","ready","failed"].includes(c.status)).forEach(c=>invalidate(c,"Receiving account changed; verify and resubmit."));break;
    case "verify-bank":operator();event.bankVerified=true;break;
    case "add-transaction": {
      operator();event.transactions.push(action.transaction);const live=eventCalculation(event);
      for(const c of event.cycles) {
        if (["approval","ready","failed"].includes(c.status) && c.snapshot && (validTimestamp(action.transaction.settledAt)<=validTimestamp(c.window.cutoffAt) || live.cashBalanceSatang<c.snapshot.calculation.payoutSatang+c.snapshot.calculation.feeToDeductSatang)) invalidate(c,"Settled financial data changed; prepare a fresh calculation.");
        if(c.status==="recovery" && live.recoveryDueSatang===0) {
          c.snapshot={calculation:{...live,feeToDeductSatang:0,feeOutstandingSatang:live.feeDueSatang-live.feeCollectedSatang,payoutSatang:0},sourceTransactionIds:event.transactions.map(t=>t.id),bankVersion:event.bankVersion,bankAccount:event.bankAccount,preparedBy:context.actorId,preparedAt:context.now};
          c.status="no-payout";c.committed={id:c.id,cutoffAt:c.window.cutoffAt,feeDeductedSatang:0,transferredSatang:0};c.returnReason="Recovery cleared through recorded organizer repayments; inspect the repayment history.";
        }
      }
      break;
    }
    case "set-closing-state":operator();requireCondition(Number.isSafeInteger(action.pendingFinancialItems) && action.pendingFinancialItems>=0,"Invalid pending item count.");event.registrationClosed=action.registrationClosed;event.eventEnded=action.eventEnded;event.pendingFinancialItems=action.pendingFinancialItems;break;
    case "close-event":operator();{const eligibility=scheduledCloseEligibility(event);requireCondition(eligibility.canClose,eligibility.reasons.join(" "));event.closed=true;}break;
  }
  eventCalculation(event);
  event.activity.push({at:context.now,actor:context.actorId,message:action.type+("cycleId" in action?` · ${action.cycleId}`:"")+("reason" in action?` · ${action.reason}`:"")});
  return event;
}
