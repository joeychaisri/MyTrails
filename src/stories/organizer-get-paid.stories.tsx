import type { StoryFn as Story } from "@storybook/react-vite";
import { useEffect, useRef } from "react";
import { Routes, Route } from "react-router-dom";
import EventManagerHub from "@/views/organizer/EventManagerHub";
import { useEventsStore } from "@/contexts/EventsContext";
import { RunnerInfo } from "@/data/mockData";

// O7 · Organizer — Orders & Money (was Journey 8 · Get Paid)
// The per-event Orders/Finance section where revenue and the 2 platform charges
// (service fee + event commission) become visible, its status tabs and the
// PromptPay slip queue. The payout bank account lives in O2 (Account & Payout);
// the payout queue itself is admin-side — see Journey 10 (Platform Finance).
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
