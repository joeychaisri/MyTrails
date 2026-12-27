import type { StoryFn as Story } from "@storybook/react-vite";
import { useEffect, useRef } from "react";
import { Routes, Route } from "react-router-dom";
import { screen } from "storybook/test";
import EventManagerHub from "@/views/organizer/EventManagerHub";
import { useEventsStore } from "@/contexts/EventsContext";
import { RunnerInfo } from "@/data/mockData";

// O7 · Organizer — Orders & Money (was Journey 8 · Get Paid)
// The per-event Orders/Finance section, its status tabs and the PromptPay slip queue,
// plus the money flows from the 25 Dec 2026 meeting: the Payouts page (transfers on the
// 10th and 25th; runners pay the service fees, so nothing is deducted), refund approval
// (choose the amount and the runner's bank account) and distance change with a payment email.
// The payout bank account lives in O2 (Account & Payout); the admin side of the payout
// rounds is Journey 10 (Platform Finance).
// Order (Direction 2) is kept as an alternative for the client to choose and is
// pinned under Experiments.
export default {
  title: "Organizer/O7 · Orders & Money",
};

export const OrdersFinance: Story = () => (
  <Routes location="/organizer/events/1/orders">
    <Route path="/organizer/events/:id/:section" element={<EventManagerHub />} />
  </Routes>
);
OrdersFinance.storyName = "Orders / Finance (event revenue)";

// Journey 3 hand-off from the organizer's seat: a PromptPay runner has
// submitted a slip, so Orders shows the "Slip verification" queue with
// Approve / Reject (verifySlip). The store seeds no registrations, so the
// harness creates one awaiting_verification registration on mount (ref-guarded;
// a remount hits the duplicate check and seeds nothing — the queue persists).
const slipRunner: RunnerInfo = {
  firstName: "Kanya",
  lastName: "Phromma",
  dob: "1995-11-02",
  gender: "female",
  nationality: "Thai",
  idNumber: "1103700987654",
  phone: "086-555-1122",
  email: "kanya.p@example.com",
  emergencyName: "Preecha Phromma",
  emergencyPhone: "081-777-3344",
  bloodGroup: "B",
  shirtSize: "S",
  pdpaConsentAt: "2026-07-01T10:00:00.000Z",
};

// 1-pixel gray PNG — enough for the slip thumbnail without bloating the story.
const tinySlipDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mOsqan5DwAFCAJS0Qk1vAAAAABJRU5ErkJggg==";

const SlipQueueHarness = () => {
  const { createRegistration, confirmRegistration } = useEventsStore();
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    const result = createRegistration({ eventId: "1", categoryId: "1b", ticketId: "t5", runner: slipRunner });
    if (result.ok) confirmRegistration(result.registration.id, "promptpay", tinySlipDataUrl);
  }, [createRegistration, confirmRegistration]);
  return (
    <Routes location="/organizer/events/1/orders">
      <Route path="/organizer/events/:id/:section" element={<EventManagerHub />} />
    </Routes>
  );
};

export const SlipQueue: Story = () => <SlipQueueHarness />;
SlipQueue.storyName = "Slip verification queue";

// Orders / Finance status tabs (All is the default above). Each play step
// selects one tab so its filtered list is reviewable.
const ordersTab = (tab: string): Story => {
  const S: Story = () => (
    <Routes location="/organizer/events/1/orders">
      <Route path="/organizer/events/:id/:section" element={<EventManagerHub />} />
    </Routes>
  );
  S.storyName = `Orders / Finance - ${tab} tab`;
  S.play = async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("tab", { name: new RegExp(`^${tab}`) }));
  };
  return S;
};
export const OrdersCompleted = ordersTab("Completed");
export const OrdersPending = ordersTab("Pending");
export const OrdersIssues = ordersTab("Issues");
export const OrdersRefunds = ordersTab("Refunds");
export const OrdersSpecial = ordersTab("Special");

// Payout rounds as the organizer sees them: next payout, what was transferred, and the
// sales and refunds inside each round. Sample orders are dated Jan 2025, so "today" is 1 Feb 2025.
export const Payouts: Story = () => (
  <Routes location="/organizer/events/1/payouts">
    <Route path="/organizer/events/:id/:section" element={<EventManagerHub />} />
  </Routes>
);
Payouts.storyName = "Payouts - rounds on the 10th and 25th";

// Money dialogs open from an order: row → order detail → Refund / Change distance.
const moneyDialog = (name: string, button: RegExp): Story => {
  const S: Story = () => (
    <Routes location="/organizer/events/1/orders">
      <Route path="/organizer/events/:id/:section" element={<EventManagerHub />} />
    </Routes>
  );
  S.storyName = name;
  S.play = async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("row", { name: /ORD-001/ }));
    await userEvent.click(await screen.findByRole("button", { name: button }));
  };
  return S;
};
export const RefundApproval = moneyDialog("Refund - approve, choose amount and bank account", /^Refund$/);
export const DistanceChange = moneyDialog("Change distance - price difference and payment email", /^Change distance$/);
