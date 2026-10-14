import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { EventsProvider, useEventsStore } from "@/contexts/EventsContext";
import { payoutDemoEvents, payoutIssues } from "@/data/payoutDemoData";
import AdminFinancials from "@/views/admin/AdminFinancials";

const onMarkPaid = vi.fn();

const FinancialsFromStore = ({ workflow = "select" }: { workflow?: "select" | "after-event" | "monthly" | "scheduled" }) => {
  const { events, organizers, settings } = useEventsStore();
  return <AdminFinancials events={events} organizers={organizers} settings={settings} onMarkPaid={onMarkPaid} initialWorkflow={workflow} />;
};

const renderFinancials = (workflow?: "select" | "after-event" | "monthly" | "scheduled") => render(<EventsProvider><FinancialsFromStore workflow={workflow} /></EventsProvider>);

const runConfirmedAction = (name: RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  const matching = screen.getAllByRole("button", { name });
  fireEvent.click(matching[matching.length - 1]);
};

const attachTransferProof = () => {
  const input = document.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error("Transfer proof input not found");
  fireEvent.change(input, { target: { files: [new File(["proof"], "transfer-proof.pdf", { type: "application/pdf" })] } });
};

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

describe("interactive payout workflows in Admin Financials", { timeout: 15_000 }, () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    onMarkPaid.mockReset();
  });

  it("keeps C closing actions separate from production payout mutations", () => {
    renderFinancials("scheduled");
    fireEvent.click(screen.getByRole("button", { name: /Finished Run · zero-balance closing/i }));
    fireEvent.click(screen.getByRole("button", { name: "Close event account" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm action" }));
    expect(screen.getByText("Event account closed")).toBeInTheDocument();
    expect(onMarkPaid).not.toHaveBeenCalled();
  });

  it("walks Option A from hold through the organizer receipt", () => {
    renderFinancials("after-event");

    fireEvent.click(screen.getByRole("button", { name: /In hold/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Samoeng Loop Trail Festival/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /simulate hold complete/i }));
    runConfirmedAction(/submit for approval/i);
    fireEvent.click(screen.getByRole("button", { name: /Finance Approver/i }));
    runConfirmedAction(/approve final payout/i);
    fireEvent.click(screen.getByRole("button", { name: /Finance Operator/i }));
    attachTransferProof();
    runConfirmedAction(/record transfer/i);

    expect(screen.getByText("Final payout receipt")).toBeInTheDocument();
    expect(screen.getByText("Organizer view")).toBeInTheDocument();
    expect(screen.getByText("Notification delivered")).toBeInTheDocument();
    expect(onMarkPaid).not.toHaveBeenCalled();
  });

  it("walks Option B from a blocked batch through a monthly statement", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getAllByRole("button", { name: /Doi Inthanon Mountain Race/i })[0]);
    runConfirmedAction(/resolve cycle blockers/i);
    runConfirmedAction(/submit monthly advance/i);
    fireEvent.click(screen.getByRole("button", { name: /Finance Approver/i }));
    runConfirmedAction(/approve monthly advance/i);
    fireEvent.click(screen.getByRole("button", { name: /Finance Operator/i }));
    attachTransferProof();
    runConfirmedAction(/record monthly transfer/i);

    expect(screen.getByText("Monthly advance statement")).toBeInTheDocument();
    expect(localStorage.getItem("mytrails-payout-workflow-demo-v6")).toContain("KBNK");
    expect(onMarkPaid).not.toHaveBeenCalled();
  });

  it("starts with the model chooser and enters a complete dashboard", () => {
    renderFinancials();
    expect(screen.getByRole("heading", { name: /Choose an organizer payout model/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Explore Option B/i }));
    expect(screen.getByRole("heading", { name: /Monthly payout operations/i })).toBeInTheDocument();
    expect(screen.getByText(/production records are not changed/i)).toBeInTheDocument();
  });

  it("opens Option A as a multi-event workspace with status owned by each event", () => {
    renderFinancials("after-event");

    expect(screen.getByRole("heading", { name: "Final settlements" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Samoeng Loop Trail Festival/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /All events/i }));
    const records = screen.getByRole("list", { name: /Event settlement records/i });
    expect(within(records).getAllByRole("listitem")).toHaveLength(11);

    const blockedRecord = screen.getByRole("heading", { name: /Doi Inthanon Mountain Race/i }).closest("article");
    expect(blockedRecord).not.toBeNull();
    expect(within(blockedRecord!).getByText("Event ended")).toBeInTheDocument();
    expect(within(blockedRecord!).getByText("Blocked")).toBeInTheDocument();

    const heldRecord = screen.getByRole("heading", { name: /Samoeng Loop Trail Festival/i }).closest("article");
    expect(heldRecord).not.toBeNull();
    expect(within(heldRecord!).getByText("Event ended")).toBeInTheDocument();
    expect(within(heldRecord!).getByText("Refund hold")).toBeInTheDocument();
  });

  it("keeps Option A dates and exceptions specific to pay-after-event", () => {
    renderFinancials("after-event");

    fireEvent.click(screen.getByRole("button", { name: /All events/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Chiang Dao Skyline Ultra/i })[0]);
    expect(screen.getByText(/Due 3 Nov 2026/i)).toBeInTheDocument();
    expect(screen.queryByText(/Due 5 Oct 2026/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Back to settlements/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Krabi Coast Ultra/i })[0]);

    expect(screen.getByText(/Confirm attendee refunds, disputes, and the remaining organizer balance/i)).toBeInTheDocument();
    expect(screen.queryByText(/advance recovery/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/monthly advances/i)).not.toBeInTheDocument();
  });

  it("hands a locked settlement to an independent approver and supports send-back", () => {
    renderFinancials("after-event");

    fireEvent.click(screen.getByRole("button", { name: /Finance Approver/i }));
    expect(screen.getByRole("heading", { name: /Payout approval inbox/i })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Doi Tung Sky Race/i })[0]);
    expect(screen.getAllByText(/SET-DT-2026-01/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /^Send back$/i }));
    fireEvent.change(screen.getByPlaceholderText(/missing evidence or required correction/i), { target: { value: "Attach the gateway settlement export." } });
    fireEvent.click(screen.getByRole("button", { name: /Send back to operator/i }));

    expect(screen.getAllByText("Sent back").length).toBeGreaterThan(0);
    expect(screen.getByText("Attach the gateway settlement export.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve final payout/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Finance Operator/i }));
    runConfirmedAction(/Revise settlement/i);
    runConfirmedAction(/Submit for approval/i);
    expect(screen.getAllByText("Awaiting approval").length).toBeGreaterThan(0);
  });

  it("invalidates approval when payout account data changes", () => {
    renderFinancials("after-event");

    fireEvent.click(screen.getByRole("button", { name: /Ready \(/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Khao Yai Night Trail/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Simulate account change/i }));

    expect(screen.getAllByText("Blocked").length).toBeGreaterThan(0);
    expect(screen.getByText(/Verify the new beneficiary account/i)).toBeInTheDocument();
    expect(screen.getByText(/approval must be invalidated/i)).toBeInTheDocument();
  });

  it("repairs and retries a failed bank transfer before issuing the receipt", () => {
    renderFinancials("after-event");

    fireEvent.click(screen.getAllByRole("button", { name: /Pai Canyon Challenge/i })[0]);
    expect(screen.getAllByText("Transfer failed").length).toBeGreaterThan(0);
    runConfirmedAction(/Confirm account & retry/i);
    attachTransferProof();
    runConfirmedAction(/Record transfer/i);

    expect(screen.getByText("Final payout receipt")).toBeInTheDocument();
    expect(screen.getByText("Notification delivered")).toBeInTheDocument();
  });

  it("drills into the source records behind each settlement amount", () => {
    renderFinancials("after-event");

    fireEvent.click(screen.getAllByRole("button", { name: /Huai Nam Dang Trail Challenge/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Gross registration sales/i }));

    expect(screen.getByRole("heading", { name: /Gross registration sales/i })).toBeInTheDocument();
    expect(screen.getByText("Registration and payment ledger")).toBeInTheDocument();
    expect(screen.getByText("Gateway settlement export")).toBeInTheDocument();
  });

  it("keeps monthly advance recovery out of Option A and preserves it independently", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("tab", { name: /Final settlement/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Krabi Coast Ultra/i })[0]);

    expect(screen.getByText(/Monthly advances exceed/i)).toBeInTheDocument();
    expect(screen.queryByText(/remaining organizer balance/i)).not.toBeInTheDocument();

    const krabi = payoutDemoEvents.find((event) => event.id === "krabi-coast");
    expect(krabi).toBeDefined();
    expect(payoutIssues(krabi!, "after-event").map((issue) => issue.title)).toEqual(["Cancelled event refund reconciliation"]);
    expect(payoutIssues(krabi!, "monthly").map((issue) => issue.title)).toEqual(["Cancelled event requires advance recovery"]);
  });

  it("calculates final true-up without adding reserve twice", () => {
    renderFinancials("monthly");
    fireEvent.click(screen.getByRole("tab", { name: /Final settlement/i }));
    expect(screen.getAllByText(/Recover ฿75,300/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: /Samoeng Loop Trail Festival/i })[0]);
    expect(screen.getAllByText("฿248,958").length).toBeGreaterThan(0);
    expect(screen.getByText(/Reserve is already reflected/i)).toBeInTheDocument();
  });

  it("switches monthly cycles and keeps paid periods locked for audit", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("tab", { name: /Jul 2026/i }));
    fireEvent.click(screen.getByRole("button", { name: /Paid \/ settled/i }));

    expect(screen.getByText("Jul 2026 payout records")).toBeInTheDocument();
    expect(screen.getByText(/Jul 2026 cycle is locked/i)).toBeInTheDocument();
    expect(screen.getAllByText("Advance paid").length).toBeGreaterThan(0);
  });

  it("walks a negative final balance through the full recovery lifecycle", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("tab", { name: /Final settlement/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Krabi Coast Ultra/i })[0]);
    runConfirmedAction(/create recovery case/i);
    runConfirmedAction(/record first repayment/i);
    runConfirmedAction(/mark balance recovered/i);

    expect(screen.getByText("Recovery settlement statement")).toBeInTheDocument();
    expect(screen.getAllByText("Recovered").length).toBeGreaterThan(0);
  });

  it("requires a separate approval step for a positive final true-up", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("tab", { name: /Final settlement/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Samoeng Loop Trail Festival/i })[0]);
    runConfirmedAction(/submit final true-up/i);
    expect(screen.getByText("True-up awaiting approval")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Finance Approver/i }));
    runConfirmedAction(/approve final true-up/i);
    fireEvent.click(screen.getByRole("button", { name: /Finance Operator/i }));
    attachTransferProof();
    runConfirmedAction(/record final true-up transfer/i);

    expect(screen.getByText("Final settlement statement")).toBeInTheDocument();
  });

  it("warns before leaving the mock journey for the live financial workspace", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("button", { name: /Current UI/i }));
    expect(screen.getByRole("heading", { name: /Open live Financials/i })).toBeInTheDocument();
    expect(screen.getByText(/can record a real payout/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Stay in demo/i }));

    expect(screen.getByRole("heading", { name: /Monthly payout operations/i })).toBeInTheDocument();
  });

  it("applies a reserve scenario with a required audit reason", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getAllByRole("button", { name: /Huai Nam Dang Trail Challenge/i })[0]);
    const slider = screen.getByRole("slider", { name: /Reserve percentage/i });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    fireEvent.change(screen.getByPlaceholderText(/Reason for changing reserve policy/i), { target: { value: "Higher late-refund exposure" } });
    fireEvent.click(screen.getByRole("button", { name: /Apply proposed reserve/i }));

    expect(localStorage.getItem("mytrails-payout-workflow-demo-v6")).toContain('"reserveRate":25');
  });

  it("gives the monthly approver a dedicated inbox and locked cycle snapshot", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("button", { name: /Finance Approver/i }));
    expect(screen.getByRole("heading", { name: /Monthly payout approval inbox/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Awaiting approval \(/i })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Doi Tung Sky Race/i })[0]);

    expect(screen.getByText(/Locked cycle snapshot/i)).toBeInTheDocument();
    expect(screen.getAllByText(/ADV-DT-SEP-01/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Approve monthly advance/i })).toBeInTheDocument();
  });

  it("supports send-back and resubmission for a monthly advance", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("button", { name: /Finance Approver/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Doi Tung Sky Race/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /^Send back$/i }));
    fireEvent.change(screen.getByPlaceholderText(/missing evidence or required correction/i), { target: { value: "Recheck the September refund report." } });
    fireEvent.click(screen.getByRole("button", { name: /Send back to operator/i }));

    expect(screen.getAllByText("Sent back").length).toBeGreaterThan(0);
    expect(screen.getByText("Recheck the September refund report.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Finance Operator/i }));
    runConfirmedAction(/revise monthly advance/i);
    runConfirmedAction(/submit monthly advance/i);
    expect(screen.getAllByText("Awaiting approval").length).toBeGreaterThan(0);
  });

  it("moves an open monthly cycle through system cutoff into finance review", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("button", { name: /Cycle open/i }));
    fireEvent.click(screen.getAllByRole("button", { name: /Mae Hong Son Ridge Run/i })[0]);
    expect(screen.getByText(/remains open until system cutoff/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /simulate cycle cutoff/i }));

    expect(screen.getByRole("button", { name: /submit monthly advance/i })).toBeInTheDocument();
    expect(localStorage.getItem("mytrails-payout-workflow-demo-v6")).toContain("Cycle cutoff completed");
    const historyTab = screen.getByRole("tab", { name: /Payout history & audit/i });
    fireEvent.mouseDown(historyTab, { button: 0, ctrlKey: false });
    expect(historyTab).toHaveAttribute("data-state", "active");
    expect(screen.getByText("Cycle cutoff completed")).toBeInTheDocument();
  });

  it("repairs a rejected monthly transfer before recording it", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getAllByRole("button", { name: /Pai Canyon Challenge/i })[0]);
    expect(screen.getAllByText("Transfer failed").length).toBeGreaterThan(0);
    runConfirmedAction(/confirm account & retry/i);
    attachTransferProof();
    runConfirmedAction(/record monthly transfer/i);

    expect(screen.getByText("Monthly advance statement")).toBeInTheDocument();
    expect(screen.getByText("Notification delivered")).toBeInTheDocument();
  });
});
