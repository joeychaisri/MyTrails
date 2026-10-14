import type { Meta, StoryObj } from "@storybook/react-vite";
import ScheduledPayoutPreview from "@/views/admin/payout-scheduled/ScheduledPayoutPreview";
import { scheduledPayoutSeed, SCHEDULED_DEMO_NOW } from "@/data/scheduledPayoutDemoData";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";
import type { ScheduledAction, ScheduledActor, ScheduledDemoState } from "@/lib/payout-scheduled/types";

const meta={title:"Experiments (not for build)/Option C · Scheduled Payouts",component:ScheduledPayoutPreview,parameters:{layout:"fullscreen"}} satisfies Meta<typeof ScheduledPayoutPreview>;
export default meta;
type Story=StoryObj<typeof meta>;
function pin(id:string,actions:Array<{action:ScheduledAction;actor?:ScheduledActor}>=[]):ScheduledDemoState {
  const state=structuredClone(scheduledPayoutSeed);
  for(const {action,actor="operator"} of actions)state.events=state.events.map(e=>e.id===id?reduceScheduledEvent(e,action,{actor,actorId:actor==="operator"?"Nina · Operator":"Mek · Approver",now:SCHEDULED_DEMO_NOW}):e);
  return state;
}
const submit={action:{type:"submit",cycleId:"oct-2026"} as ScheduledAction};
const approve={action:{type:"approve",cycleId:"oct-2026"} as ScheduledAction,actor:"approver" as const};
function story(id:string,state?:ScheduledDemoState,actor:ScheduledActor="operator"):Story {
  return {render:()=> <div className="min-h-screen bg-background p-5 text-foreground"><ScheduledPayoutPreview initialEventId={id} initialState={state??pin(id)} initialActor={actor} persist={false}/></div>};
}
export const CycleReview=story("c-normal");
export const AwaitingApproval=story("c-normal",pin("c-normal",[submit]),"approver");
export const ReadyToTransfer=story("c-normal",pin("c-normal",[submit,approve]));
export const FeeOnlyCompleted=story("c-fee-shortage",pin("c-fee-shortage",[submit,approve,{action:{type:"complete-zero",cycleId:"oct-2026"}}]));
export const AdditionalParticipants=story("c-growth");
export const TransferFailed=story("c-bank-failure");
export const RecoveryPartial=story("c-refund-recovery",pin("c-refund-recovery",[{action:{type:"add-transaction",transaction:{id:"partial-repay",kind:"repayment",amountSatang:2000000,settledAt:SCHEDULED_DEMO_NOW}}}]));
export const OrganizerStatement=story("c-zero-close");
export const ZeroBalanceClosure=story("c-zero-close",pin("c-zero-close",[{action:{type:"close-event"}}]));
export const ScheduleSetup=story("c-schedule-setup");
