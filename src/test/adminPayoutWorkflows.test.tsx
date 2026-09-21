import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EventsProvider, useEventsStore } from "@/contexts/EventsContext";
import AdminFinancials from "@/views/admin/AdminFinancials";

const onMarkPaid = vi.fn();

const FinancialsFromStore = () => {
  const { events, organizers, settings } = useEventsStore();
  return <AdminFinancials events={events} organizers={organizers} settings={settings} onMarkPaid={onMarkPaid} />;
};

const renderFinancials = () => render(<EventsProvider><FinancialsFromStore /></EventsProvider>);

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

describe("interactive payout workflows in Admin Financials", () => {
  afterEach(() => {
    cleanup();
    onMarkPaid.mockReset();
  });

  it("walks Option A from hold through the organizer receipt", () => {
    renderFinancials();

    fireEvent.click(screen.getByRole("button", { name: /simulate hold complete/i }));
    fireEvent.click(screen.getByRole("button", { name: /review transfer/i }));
    fireEvent.click(screen.getByRole("button", { name: /confirm final payout/i }));

    expect(screen.getByText("Final payout recorded")).toBeInTheDocument();
    expect(screen.getByText(/Paid to SCB/i)).toBeInTheDocument();
    expect(onMarkPaid).not.toHaveBeenCalled();
  });

  it("walks Option B through a monthly advance and final true-up", () => {
    renderFinancials();

    fireEvent.click(screen.getByRole("tab", { name: /Option B · Monthly/i }));
    fireEvent.click(screen.getByRole("button", { name: /close august cycle/i }));
    fireEvent.click(screen.getByRole("button", { name: /review advance/i }));
    fireEvent.click(screen.getByRole("button", { name: /confirm monthly advance/i }));

    expect(screen.getByText("Monthly advance recorded")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /simulate event end/i }));
    expect(screen.getByText("Final payment due")).toBeInTheDocument();
    expect(onMarkPaid).not.toHaveBeenCalled();
  });

  it("labels the page as isolated from production data", () => {
    renderFinancials();
    expect(screen.getByText(/no real money moves and nothing is saved/i)).toBeInTheDocument();
    expect(screen.getByText(/No Supabase reads or writes/i)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Current UI/i })).toBeInTheDocument();
  });
});
