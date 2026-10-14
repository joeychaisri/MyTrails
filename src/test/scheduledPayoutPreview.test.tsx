import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ScheduledPayoutPreview from "@/views/admin/payout-scheduled/ScheduledPayoutPreview";
import { SCHEDULED_STORAGE_KEY } from "@/lib/payout-scheduled/storage";

beforeAll(()=>{globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}} as never;});
beforeEach(()=>localStorage.clear()); afterEach(cleanup);
const action=(label:RegExp)=>{fireEvent.click(screen.getByRole("button",{name:label}));fireEvent.click(screen.getByRole("button",{name:"Confirm action"}));};
describe("Option C interactive preview",()=>{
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
