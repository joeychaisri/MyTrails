import { z } from "zod";
import { scheduledPayoutSeed } from "@/data/scheduledPayoutDemoData";
import { eventCalculation, validTimestamp } from "./calculation";
import type { ScheduledDemoState } from "./types";

export const SCHEDULED_STORAGE_KEY="mytrails-payout-scheduled-demo-v1";
const money=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const timestamp=z.string().refine(value=>{try{validTimestamp(value);return true;}catch{return false;}});
const calculation=z.object({paidParticipants:money,salesSatang:money,refundsSatang:money,repaymentsSatang:money,feeDueSatang:money,feeCollectedSatang:money,cashBalanceSatang:z.number().int(),feeToDeductSatang:money,feeOutstandingSatang:money,payoutSatang:money,recoveryDueSatang:money});
const snapshot=z.object({calculation,sourceTransactionIds:z.array(z.string()),bankVersion:money,bankAccount:z.string().min(1),preparedBy:z.string().min(1),preparedAt:timestamp});
const cycle=z.object({id:z.string().min(1),window:z.object({cutoffAt:timestamp,payoutDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),status:z.enum(["open","review","approval","returned","ready","failed","paid","fee-only","no-payout","recovery"]),snapshot:snapshot.optional(),previousSnapshots:z.array(snapshot).optional(),approvedBy:z.string().optional(),returnReason:z.string().optional(),transfer:z.object({reference:z.string().min(1),confirmedAt:timestamp,evidenceName:z.string().min(1)}).optional(),committed:z.object({id:z.string(),cutoffAt:timestamp,feeDeductedSatang:money,transferredSatang:money}).optional()});
const schema=z.object({version:z.literal(1),events:z.array(z.object({id:z.string().min(1),name:z.string().min(1),organizer:z.string(),policy:z.object({payDay:z.union([z.literal(7),z.literal(22)]),feePerParticipantSatang:money,minimumParticipants:money,countBasis:z.literal("ever-paid")}),bankAccount:z.string().min(1),bankVersion:money,bankVerified:z.boolean(),registrationClosed:z.boolean(),eventEnded:z.boolean(),pendingFinancialItems:money,transactions:z.array(z.object({id:z.string().min(1),kind:z.enum(["sale","refund","repayment"]),amountSatang:money,settledAt:timestamp,registrationId:z.string().optional()})),cycles:z.array(cycle),closed:z.boolean(),activity:z.array(z.object({at:timestamp,actor:z.string(),message:z.string()}))}))});
export function validateScheduledState(input:unknown):ScheduledDemoState {
  const state=schema.parse(input) as ScheduledDemoState;
  if(new Set(state.events.map(e=>e.id)).size!==state.events.length) throw new Error("Duplicate event IDs.");
  for(const event of state.events) {
    eventCalculation(event);
    if(new Set(event.cycles.map(c=>c.id)).size!==event.cycles.length)throw new Error("Duplicate cycle IDs.");
    for(const c of event.cycles) {
      if(["approval","ready","failed"].includes(c.status) && !c.snapshot) throw new Error("Prepared cycle has no snapshot.");
      if(["paid","fee-only","no-payout"].includes(c.status)!==Boolean(c.committed)) throw new Error("Inconsistent committed cycle.");
      if(c.status==="paid" && (!c.transfer || !c.snapshot || c.committed!.transferredSatang!==c.snapshot.calculation.payoutSatang)) throw new Error("Incomplete paid record.");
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
