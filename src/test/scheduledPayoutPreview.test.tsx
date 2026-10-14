import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ScheduledPayoutPreview from "@/views/admin/payout-scheduled/ScheduledPayoutPreview";
import { SCHEDULED_STORAGE_KEY } from "@/lib/payout-scheduled/storage";
import ScheduledOrganizerStatement from "@/views/admin/payout-scheduled/ScheduledOrganizerStatement";
import { scheduledPayoutSeed } from "@/data/scheduledPayoutDemoData";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";

beforeAll(()=>{globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as never;});
beforeEach(()=>localStorage.clear()); afterEach(cleanup);
const action=(label:RegExp)=>{fireEvent.click(screen.getByRole("button",{name:label}));fireEvent.click(screen.getByRole("button",{name:"Confirm action"}));};
describe("Option C interactive preview",()=>{
  it("collects a remaining minimum fee from the organizer and closes without a fake payout",()=>{
    render(<ScheduledPayoutPreview initialEventId="c-fee-shortage" persist={false}/>);
    action(/Submit for approval/i);fireEvent.click(screen.getByRole("button",{name:"Finance Approver"}));action(/^Approve payout$/i);
    fireEvent.click(screen.getByRole("button",{name:"Finance Operator"}));action(/Complete without transfer/i);
    action(/Simulate event ended and items cleared/i);
    fireEvent.change(screen.getByLabelText("Repayment amount (THB)"),{target:{value:"2500"}});
    action(/Record organizer fee payment/i);
    fireEvent.change(screen.getByLabelText("Next payout month"),{target:{value:"2026-12"}});action(/Generate next cycle/i);action(/Simulate cycle cutoff/i);
    action(/Submit for approval/i);fireEvent.click(screen.getByRole("button",{name:"Finance Approver"}));action(/^Approve payout$/i);
    fireEvent.click(screen.getByRole("button",{name:"Finance Operator"}));action(/Complete without transfer/i);action(/Close event account/i);
    expect(screen.getByText("Event account closed")).toBeInTheDocument();
  });
  it("opens a recovered historical cycle after completing a later cycle",()=>{
    const state=structuredClone(scheduledPayoutSeed);
    let event=state.events.find(e=>e.id==="c-refund-recovery")!;
    const op=(a:Parameters<typeof reduceScheduledEvent>[1],actor:"operator"|"approver"="operator")=>{event=reduceScheduledEvent(event,a,{actor,actorId:actor,now:"2026-12-07T03:00:00Z"});};
    op({type:"add-transaction",transaction:{id:"paid-back",kind:"repayment",amountSatang:5000000,settledAt:"2026-11-08T05:00:00Z"}});
    op({type:"generate-cycle",cycleId:"dec-2026",payoutMonth:"2026-12"});op({type:"cutoff",cycleId:"dec-2026"});op({type:"submit",cycleId:"dec-2026"});op({type:"approve",cycleId:"dec-2026"},"approver");op({type:"complete-zero",cycleId:"dec-2026"});
    state.events=state.events.map(e=>e.id===event.id?event:e);
    render(<ScheduledPayoutPreview initialState={state} initialEventId={event.id} initialCycleId="nov-2026" persist={false}/>);
    expect(screen.getByRole("heading",{name:/Cycle calculation · nov-2026/})).toBeInTheDocument();
  });
  it("shows a recoverable unknown cycle even without an event ID",()=>{
    render(<ScheduledPayoutPreview initialCycleId="orphan-cycle" persist={false}/>);
    expect(screen.getByText(/Payout record not found:.*orphan-cycle/)).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Back to payout list"})).toBeInTheDocument();
  });
  it("includes the next scheduled payout in an organizer statement",()=>{
    const event=scheduledPayoutSeed.events.find(e=>e.id==="c-growth")!;
    render(<ScheduledOrganizerStatement event={event} cycle={event.cycles[0]}/>);
    expect(screen.getByText("Next scheduled payout").nextElementSibling).toHaveTextContent("7 Nov 2026");
  });
  it("keeps a paid statement's source rows frozen when a backdated refund is recorded later",()=>{
    const event=structuredClone(scheduledPayoutSeed.events.find(e=>e.id==="c-zero-close")!);
    event.transactions.push({id:"backdated",kind:"refund",amountSatang:5000000,settledAt:"2026-09-10T03:00:00Z"});
    render(<ScheduledOrganizerStatement event={event} cycle={event.cycles[0]}/>);
    expect(screen.getByText("Refunds this period").nextElementSibling).toHaveTextContent(/0\.00/);
    expect(screen.getByText("Refunds this period").nextElementSibling).not.toHaveTextContent(/50,000/);
  });
  it("advances the demo clock to pay a future cycle and can select the 22nd schedule",()=>{
    render(<ScheduledPayoutPreview initialEventId="c-zero-close" persist={false}/>);
    fireEvent.click(screen.getByText(/Demo controls · financial and bank events/i));
    action(/Simulate ฿10,000 new receipts/i);
    fireEvent.change(screen.getByLabelText("Next payout month"),{target:{value:"2026-12"}});
    action(/Generate next cycle/i); action(/Simulate cycle cutoff/i);
    action(/Submit for approval/i);fireEvent.click(screen.getByRole("button",{name:"Finance Approver"}));action(/^Approve payout$/i);
    fireEvent.click(screen.getByRole("button",{name:"Finance Operator"}));
    fireEvent.click(screen.getByRole("button",{name:"Simulate payout date"}));
    fireEvent.change(screen.getByLabelText("Bank reference"),{target:{value:"DEMO-DEC"}});
    fireEvent.change(screen.getByLabelText("Transfer evidence"),{target:{files:[new File(["demo"],"dec.pdf")]}});
    action(/Record confirmed transfer/i);
    expect(screen.getByText("DEMO-DEC")).toBeInTheDocument();
  });
  it("walks a payout through independent approval and immutable organizer receipt",()=>{
    render(<ScheduledPayoutPreview initialEventId="c-normal" />);
    expect(screen.getByRole("heading",{name:/Scheduled full payouts/i})).toBeInTheDocument();
    action(/Submit for approval/i); fireEvent.click(screen.getByRole("button",{name:"Finance Approver"}));
    action(/^Approve payout$/i); fireEvent.click(screen.getByRole("button",{name:"Finance Operator"}));
    expect(screen.getByRole("button",{name:"Record confirmed transfer"})).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Bank reference"),{target:{value:"DEMO-TEST-001"}});
    fireEvent.change(screen.getByLabelText("Transfer evidence"),{target:{files:[new File(["demo"],"proof.pdf",{type:"application/pdf"})]}});
    action(/Record confirmed transfer/i);
    expect(screen.getByRole("heading",{name:"Organizer payout statement"})).toBeInTheDocument();
    expect(screen.getByText("DEMO-TEST-001")).toBeInTheDocument();
    expect(localStorage.getItem(SCHEDULED_STORAGE_KEY)).toContain('"status":"paid"');
  });
  it("completes a fee-only cycle with outstanding fees and no bank slip",()=>{
    render(<ScheduledPayoutPreview initialEventId="c-fee-shortage" persist={false} />);
    action(/Submit for approval/i);fireEvent.click(screen.getByRole("button",{name:"Finance Approver"}));action(/^Approve payout$/i);
    fireEvent.click(screen.getByRole("button",{name:"Finance Operator"}));action(/Complete without transfer/i);
    expect(screen.getByText("Fee-only cycle completed")).toBeInTheDocument();
    expect(screen.queryByLabelText("Bank reference")).not.toBeInTheDocument();
    expect(screen.getByRole("heading",{name:"Organizer payout statement"})).toBeInTheDocument();
  });
  it("closes an already reconciled event without creating a final transfer",()=>{
    render(<ScheduledPayoutPreview initialEventId="c-zero-close" persist={false} />);
    action(/Close event account/i);
    expect(screen.getByText("Event account closed")).toBeInTheDocument();
    expect(screen.queryByRole("button",{name:"Record confirmed transfer"})).not.toBeInTheDocument();
  });
  it("shows partial recovery and allows closure after the exact remainder",()=>{
    render(<ScheduledPayoutPreview initialEventId="c-refund-recovery" persist={false} />);
    fireEvent.change(screen.getByLabelText("Repayment amount (THB)"),{target:{value:"20000"}});action(/Record organizer repayment/i);
    expect(screen.getByRole("button",{name:"Close event account"})).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Repayment amount (THB)"),{target:{value:"30000"}});action(/Record organizer repayment/i);
    action(/Close event account/i);expect(screen.getByText("Event account closed")).toBeInTheDocument();
  });
  it("recovers malformed storage visibly without altering A/B storage",()=>{
    localStorage.setItem("mytrails-payout-workflow-demo-v6","untouched");localStorage.setItem(SCHEDULED_STORAGE_KEY,"broken");
    render(<ScheduledPayoutPreview />);expect(screen.getByRole("alert")).toHaveTextContent(/saved demo could not be read/i);
    fireEvent.click(screen.getByRole("button",{name:"Reset C demo"}));
    expect(localStorage.getItem("mytrails-payout-workflow-demo-v6")).toBe("untouched");
  });
  it("offers a return path for unknown cycle bookmarks",()=>{
    render(<ScheduledPayoutPreview initialEventId="c-normal" initialCycleId="missing-cycle" persist={false}/>);
    expect(screen.getByText(/missing-cycle/)).toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Back to payout list"}));
    expect(screen.getByText("Community Run · first payout")).toBeInTheDocument();
  });
});
