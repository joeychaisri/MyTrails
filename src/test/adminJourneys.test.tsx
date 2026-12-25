import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { EventsProvider, useEventsStore } from "@/contexts/EventsContext";
import AdminDashboard from "@/views/AdminDashboard";
import AdminEventApprovals from "@/views/admin/AdminEventApprovals";
import AdminFinancials from "@/views/admin/AdminFinancials";
import AdminSettings from "@/views/admin/AdminSettings";
import AdminUserManagement from "@/views/admin/AdminUserManagement";
import { mockAdminOrganizers } from "@/data/adminMockData";

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location-search">{location.search}</output>;
};

const StoreApprovals = ({ onForceUnpublish }: { onForceUnpublish: (id: string) => void }) => {
  const { events } = useEventsStore();
  return (
    <AdminEventApprovals
      events={events}
      onForceUnpublish={onForceUnpublish}
      initialTab="live"
      initialUnpublishEventId="1"
    />
  );
};

const StoreFinancials = ({ onMarkPaid }: { onMarkPaid: (id: string) => void }) => {
  const { events, organizers, settings } = useEventsStore();
  return (
    <AdminFinancials
      events={events}
      organizers={organizers}
      settings={settings}
      onMarkPaid={onMarkPaid}
      initialWorkflow="current"
      initialConfirmEventId="1"
    />
  );
};

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

describe("Admin handoff journeys", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it("opens Option C and keeps its cycle bookmark separate from Option B", () => {
    render(<MemoryRouter initialEntries={["/organizer/admin?page=financials&workflow=legacy"]}><EventsProvider><AdminDashboard /><LocationProbe /></EventsProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Explore Option C/i }));
    expect(screen.getByTestId("location-search")).toHaveTextContent("workflow=scheduled");
    fireEvent.click(screen.getByRole("button", { name: /Growing Run/i }));
    expect(screen.getByTestId("location-search")).toHaveTextContent("cycle=nov-2026");
    fireEvent.click(screen.getByRole("button", { name: /View monthly policy/i }));
    expect(screen.getByRole("heading", { name: /Monthly payout operations/i })).toBeInTheDocument();
    expect(screen.getByTestId("location-search")).not.toHaveTextContent("c-growth");
    expect(screen.getByTestId("location-search")).not.toHaveTextContent("nov-2026");
  });

  it("restores an Option C raw cycle deep link", () => {
    render(<MemoryRouter initialEntries={["/organizer/admin?page=financials&workflow=scheduled&event=c-growth&cycle=nov-2026"]}><EventsProvider><AdminDashboard /></EventsProvider></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /Growing Run/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Cycle calculation · nov-2026/i })).toBeInTheDocument();
  });

  it("deep-links to an Admin section and keeps sidebar navigation in the URL", () => {
    render(
      <MemoryRouter initialEntries={["/organizer/admin?page=financials&workflow=legacy"]}>
        <EventsProvider>
          <AdminDashboard />
          <LocationProbe />
        </EventsProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Financials" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Choose an organizer payout model/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Explore Option B/i }));
    expect(screen.getByTestId("location-search")).toHaveTextContent("workflow=monthly");
    expect(screen.getByRole("heading", { name: /Monthly payout operations/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Event Approvals" }));
    expect(screen.getByTestId("location-search")).toHaveTextContent("page=approvals");
    expect(screen.getByRole("heading", { name: "Event Approvals" })).toBeInTheDocument();
  });

  it("deep-links to a specific monthly payout record", () => {
    render(
      <MemoryRouter initialEntries={["/organizer/admin?page=financials&workflow=monthly&event=doi-inthanon&cycle=sep-2026"]}>
        <EventsProvider><AdminDashboard /></EventsProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: /Doi Inthanon Mountain Race/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Sep 2026/).length).toBeGreaterThan(0);
  });

  it("opens twice-monthly payouts by default and approves + records a payout as one admin", () => {
    localStorage.removeItem("mytrails-payouts-v2");
    render(<MemoryRouter initialEntries={["/organizer/admin?page=financials"]}><EventsProvider><AdminDashboard /><LocationProbe /></EventsProvider></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Payout Queue" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exceptions 4" })).toBeInTheDocument();
    expect(screen.queryByText(/Option C/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("row", { name: /Doi Inthanon Trail 2027/i }));
    expect(screen.getByTestId("location-search")).toHaveTextContent("view=%2Fevent%2Fdoi-inthanon");
    fireEvent.click(screen.getByRole("button", { name: /^Approve payout/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    fireEvent.click(screen.getByRole("button", { name: "Record confirmed transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(screen.getByText(/Paid THB 930,000.00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous payout models" }));
    expect(screen.getByTestId("location-search")).toHaveTextContent("workflow=legacy");
    expect(screen.getByRole("heading", { name: /Choose an organizer payout model/i })).toBeInTheDocument();
  }, 20_000);

  it("keeps the queue, bulk approvals and details on the selected payout cycle", () => {
    render(<MemoryRouter initialEntries={["/organizer/admin?page=financials"]}><EventsProvider><AdminDashboard /><LocationProbe /></EventsProvider></MemoryRouter>);
    const growthRow = () => screen.getByRole("row", { name: /Pong Yaeng Trail 2027/i });
    expect(growthRow()).toHaveTextContent("Awaiting review");

    fireEvent.click(screen.getByRole("button", { name: /10 Jan 2027/ }));
    expect(screen.queryByRole("button", { name: /^Approve [1-9]/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bank file" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Completed" }));
    expect(growthRow()).toHaveTextContent("Pay 10 Jan 2027");
    expect(within(growthRow()).getByText("Paid")).toBeInTheDocument();
    fireEvent.click(growthRow());
    expect(screen.getByTestId("location-search")).toHaveTextContent("view=%2Fevent%2Fpong-yaeng%2F2027-01-10");
    expect(screen.getByText("KB-0110-0087", { exact: false })).toBeInTheDocument();
  }, 20_000);

  it("keeps 25 Jan transfers out of the 10 Jan bank batch after bulk approval", () => {
    render(<MemoryRouter initialEntries={["/organizer/admin?page=financials"]}><EventsProvider><AdminDashboard /></EventsProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /^Approve [1-9]/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(screen.getByRole("row", { name: /Pong Yaeng Trail 2027/ })).toHaveTextContent("Ready to transfer");

    fireEvent.click(screen.getByRole("button", { name: /10 Jan 2027/ }));
    expect(screen.queryByRole("button", { name: "Bank file" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record transfers" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /25 Jan 2027/ }));
    expect(screen.getByRole("button", { name: "Bank file" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Record transfers" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(within(screen.getByRole("row", { name: /Pong Yaeng Trail 2027/ })).getByText("Paid")).toBeInTheDocument();
  }, 20_000);

  it("pins and confirms the force-unpublish state", () => {
    const onForceUnpublish = vi.fn();
    render(
      <MemoryRouter>
        <EventsProvider>
          <StoreApprovals onForceUnpublish={onForceUnpublish} />
        </EventsProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Force Unpublish" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm Unpublish" }));
    expect(onForceUnpublish).toHaveBeenCalledWith("1");
  });

  it("pins and confirms an organizer payout transfer", () => {
    const onMarkPaid = vi.fn();
    render(
      <EventsProvider>
        <StoreFinancials onMarkPaid={onMarkPaid} />
      </EventsProvider>
    );

    expect(screen.getByRole("heading", { name: "Mark payout as transferred?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm Transfer" }));
    expect(onMarkPaid).toHaveBeenCalledWith("1");
  });

  it("shows the prototype temporary-password handoff", () => {
    render(
      <AdminUserManagement
        organizers={mockAdminOrganizers}
        onCreateOrganizer={vi.fn()}
        onSuspendOrganizer={vi.fn()}
        initialResetOrganizerId="org1"
      />
    );

    expect(screen.getByRole("heading", { name: "Temporary password generated" })).toBeInTheDocument();
    expect(screen.getByDisplayValue("somchai@trailevents.co.th")).toBeInTheDocument();
    expect(screen.getByText(/does not change Supabase Auth yet/i)).toBeInTheDocument();
  });

  it("confirms account access changes before applying them", () => {
    const onSuspendOrganizer = vi.fn();
    render(
      <AdminUserManagement
        organizers={mockAdminOrganizers}
        onCreateOrganizer={vi.fn()}
        onSuspendOrganizer={onSuspendOrganizer}
        initialStatusOrganizerId="org1"
      />
    );

    expect(screen.getByRole("heading", { name: "Suspend organizer?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm Suspension" }));
    expect(onSuspendOrganizer).toHaveBeenCalledWith("org1");
  });

  it("confirms before replacing demo data", () => {
    render(
      <EventsProvider>
        <AdminSettings initialResetOpen />
      </EventsProvider>
    );

    expect(screen.getByRole("heading", { name: "Reset demo data?" })).toBeInTheDocument();
    expect(screen.getByText(/replaces all browser-side demo changes/i)).toBeInTheDocument();
  });
});
