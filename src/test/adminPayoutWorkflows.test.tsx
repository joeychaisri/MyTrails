import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EventsProvider, useEventsStore } from "@/contexts/EventsContext";
import AdminFinancials from "@/views/admin/AdminFinancials";

const onMarkPaid = vi.fn();

const FinancialsFromStore = ({ workflow = "select" }: { workflow?: "select" | "after-event" | "monthly" }) => {
  const { events, organizers, settings } = useEventsStore();
  return <AdminFinancials events={events} organizers={organizers} settings={settings} onMarkPaid={onMarkPaid} initialWorkflow={workflow} />;
};

const renderFinancials = (workflow?: "select" | "after-event" | "monthly") => render(<EventsProvider><FinancialsFromStore workflow={workflow} /></EventsProvider>);

const runConfirmedAction = (name: RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  const matching = screen.getAllByRole("button", { name });
  fireEvent.click(matching[matching.length - 1]);
};

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

describe("interactive payout workflows in Admin Financials", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    onMarkPaid.mockReset();
  });

  it("walks Option A from hold through the organizer receipt", () => {
    renderFinancials("after-event");

    fireEvent.click(screen.getByRole("button", { name: /In refund hold/i }));
    fireEvent.click(screen.getByRole("button", { name: /Samoeng Loop Trail Festival/i }));
    runConfirmedAction(/simulate hold complete/i);
    runConfirmedAction(/approve final payout/i);
    runConfirmedAction(/record transfer/i);

    expect(screen.getByText("Final payout receipt")).toBeInTheDocument();
    expect(screen.getByText("Organizer view")).toBeInTheDocument();
    expect(onMarkPaid).not.toHaveBeenCalled();
  });

  it("walks Option B from a blocked batch through a monthly statement", () => {
    renderFinancials("monthly");

    fireEvent.click(screen.getByRole("button", { name: /Doi Inthanon Mountain Race/i }));
    runConfirmedAction(/resolve demo blockers/i);
    runConfirmedAction(/approve monthly advance/i);
    runConfirmedAction(/record monthly transfer/i);

    expect(screen.getByText("Monthly advance statement")).toBeInTheDocument();
    expect(localStorage.getItem("mytrails-payout-workflow-demo-v2")).toContain("KBNK");
    expect(onMarkPaid).not.toHaveBeenCalled();
  });

  it("starts with the model chooser and enters a complete dashboard", () => {
    renderFinancials();
    expect(screen.getByRole("heading", { name: /Choose an organizer payout model/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Explore Option B/i }));
    expect(screen.getByRole("heading", { name: /Monthly payout command center/i })).toBeInTheDocument();
    expect(screen.getByText(/no production money or data is changed/i)).toBeInTheDocument();
  });
});
