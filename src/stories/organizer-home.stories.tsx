import type { StoryFn as Story } from "@storybook/react-vite";
import DashboardView from "@/views/organizer/DashboardView";
import OutboxPage from "@/views/organizer/OutboxPage";

// O3 · Organizer — Home & Notifications (was spread over Journeys 4/5/6).
// The dashboard after login: summary cards with a period filter, the status
// tabs (All · Live · Action Needed · In Review · Drafts), the bell and the
// email outbox. Each notification opens where the organizer acts on it:
// submitted → In Review tab · changes requested → wizard · scheduled → Race
// Operations · registration → Participants · slip/payout → Orders.
// Seed events: "2" pending, "4" scheduled, "5" rejected, "1"/"6" live.
export default {
  title: "Organizer/O3 · Home & Notifications",
};

export const DashboardFirstLook: Story = () => <DashboardView />;
DashboardFirstLook.storyName = "Dashboard - All tab (default)";

export const DashboardPeriodFilter: Story = () => <DashboardView />;
DashboardPeriodFilter.storyName = "Dashboard - period filter";
DashboardPeriodFilter.play = async ({ canvas, userEvent }) => {
  await userEvent.click(await canvas.findByRole("button", { name: /Last 7 Days/i }));
};

export const LiveTab: Story = () => <DashboardView initialTab="live" />;
LiveTab.storyName = "Dashboard - Live";

export const ActionNeeded: Story = () => <DashboardView initialTab="action" />;
ActionNeeded.storyName = "Dashboard - Action Needed (rejected)";

export const InReview: Story = () => <DashboardView initialTab="review" />;
InReview.storyName = "Dashboard - In Review (pending + scheduled)";

export const DraftsTab: Story = () => <DashboardView initialTab="drafts" />;
DraftsTab.storyName = "Dashboard - Drafts (resume later)";

export const NotificationCenter: Story = () => <DashboardView initialNotificationsOpen />;
NotificationCenter.storyName = "Notification center (open)";

// OutboxPage falls back to the demo organizer (org1) when the auth context has
// no organizerId — same behavior as the dashboard — so it renders directly.
export const EmailOutbox: Story = () => <OutboxPage />;
EmailOutbox.storyName = "Email outbox";
