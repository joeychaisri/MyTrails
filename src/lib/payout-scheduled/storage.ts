import { z } from "zod";
import { scheduledPayoutSeed } from "@/data/scheduledPayoutDemoData";
import { eventCalculation, validTimestamp } from "./calculation";
import { scheduledWindow } from "./schedule";
import type { PayDay, ScheduledDemoState } from "./types";

export const SCHEDULED_STORAGE_KEY="mytrails-payout-scheduled-demo-v1";
const money=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const timestamp=z.string().refine(value=>{try{validTimestamp(value);return true;}catch{return false;}});
const calculation=z.object({paidParticipants:money,salesSatang:money,refundsSatang:money,repaymentsSatang:money,feeDueSatang:money,feeCollectedSatang:money,cashBalanceSatang:z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),feeToDeductSatang:money,feeOutstandingSatang:money,payoutSatang:money,recoveryDueSatang:money,postCutoffRefundAdjustmentSatang:money.optional()});
const snapshot=z.object({calculation,sourceTransactionIds:z.array(z.string()),bankVersion:money,bankAccount:z.string().min(1),preparedBy:z.string().min(1),preparedAt:timestamp});
const cycle=z.object({id:z.string().min(1),window:z.object({cutoffAt:timestamp,payoutDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),status:z.enum(["open","review","approval","returned","ready","failed","paid","fee-only","no-payout","recovery"]),snapshot:snapshot.optional(),previousSnapshots:z.array(snapshot).optional(),approvedBy:z.string().optional(),approvedAt:timestamp.optional(),returnReason:z.string().optional(),transfer:z.object({reference:z.string().min(1),confirmedAt:timestamp,evidenceName:z.string().min(1)}).optional(),committed:z.object({id:z.string(),cutoffAt:timestamp,feeDeductedSatang:money,transferredSatang:money}).optional()});
const schema=z.object({version:z.literal(1),events:z.array(z.object({id:z.string().min(1),name:z.string().min(1),organizer:z.string(),policy:z.object({payDay:z.union([z.literal(7),z.literal(22),z.literal(10),z.literal(25)]),feePerParticipantSatang:money,minimumParticipants:money,countBasis:z.literal("ever-paid"),organizerFees:z.array(z.object({after:timestamp,until:timestamp.optional(),tiers:z.array(z.object({id:z.string(),fromRunner:z.number().int().nonnegative(),perHead:z.number().nonnegative()})),processingRatePct:z.number().nonnegative()})).optional()}),bankAccount:z.string().min(1),bankVersion:money,bankVerified:z.boolean(),registrationClosed:z.boolean(),eventEnded:z.boolean(),pendingFinancialItems:money,transactions:z.array(z.object({id:z.string().min(1),kind:z.enum(["sale","refund","repayment"]),amountSatang:money,settledAt:timestamp,registrationId:z.string().optional(),feesSatang:z.object({system:money,processing:money}).optional()})),cycles:z.array(cycle),closed:z.boolean(),activity:z.array(z.object({at:timestamp,actor:z.string(),message:z.string()}))}))});
export function validateScheduledState(input:unknown):ScheduledDemoState {
  const state=schema.parse(input) as ScheduledDemoState;
  if(new Set(state.events.map(e=>e.id)).size!==state.events.length) throw new Error("Duplicate event IDs.");
  for(const event of state.events) {
    eventCalculation(event);
    if(new Set(event.cycles.map(c=>c.id)).size!==event.cycles.length)throw new Error("Duplicate cycle IDs.");
    if(event.cycles.filter(c=>!["paid","fee-only","no-payout"].includes(c.status)).length>1)throw new Error("Multiple unresolved cycles.");
    let previousCutoff=-Infinity;
    for(const c of event.cycles) {
      // Twice-monthly events carry cycles on both days, so the day comes from the cycle itself.
      const cycleDay=Number(c.window.payoutDate.slice(8));
      const expected=scheduledWindow(c.window.payoutDate.slice(0,7),([7,22,10,25].includes(cycleDay)?cycleDay:event.policy.payDay) as PayDay);
      if(c.window.payoutDate!==expected.payoutDate || c.window.cutoffAt!==expected.cutoffAt || validTimestamp(c.window.cutoffAt)<=previousCutoff)throw new Error("Invalid or out-of-order cycle schedule.");
      previousCutoff=validTimestamp(c.window.cutoffAt);
      if(["approval","ready","failed"].includes(c.status) && !c.snapshot) throw new Error("Prepared cycle has no snapshot.");
      if(["paid","fee-only","no-payout"].includes(c.status)!==Boolean(c.committed)) throw new Error("Inconsistent committed cycle.");
      if(c.status==="paid" && (!c.transfer || !c.snapshot || c.committed!.transferredSatang!==c.snapshot.calculation.payoutSatang)) throw new Error("Incomplete paid record.");
      if(["ready","failed","paid","fee-only"].includes(c.status) && (!c.approvedAt || !c.approvedBy || !c.snapshot || validTimestamp(c.approvedAt)<validTimestamp(c.snapshot.preparedAt)))throw new Error("Missing chronological approval record.");
      if(c.transfer && (!c.approvedAt || validTimestamp(c.transfer.confirmedAt)<validTimestamp(c.approvedAt)))throw new Error("Transfer predates approval.");
      if(c.committed && (c.committed.id!==c.id || c.committed.cutoffAt!==c.window.cutoffAt)) throw new Error("Cycle commitment does not match its source.");
    }
  }
  return state;
}
export function loadScheduledDemo():{state:ScheduledDemoState;recovered:boolean} {
  try {const raw=localStorage.getItem(SCHEDULED_STORAGE_KEY);return {state:raw?validateScheduledState(JSON.parse(raw)):structuredClone(scheduledPayoutSeed),recovered:false};}
  catch{return {state:structuredClone(scheduledPayoutSeed),recovered:true};}
}
export function saveScheduledDemo(state:ScheduledDemoState):void {localStorage.setItem(SCHEDULED_STORAGE_KEY,JSON.stringify(validateScheduledState(state)));}
