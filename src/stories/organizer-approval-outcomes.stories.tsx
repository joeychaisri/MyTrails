import type { StoryFn as Story } from "@storybook/react-vite";
import { Routes, Route } from "react-router-dom";
import { screen } from "storybook/test";
import DashboardView from "@/views/organizer/DashboardView";
import EventWizard from "@/views/organizer/EventWizard";
import PublicEventPage from "@/views/organizer/PublicEventPage";

// O5 · Organizer — After Submission (was Journey 6 · Approval Outcomes).
//   draft → pending_review → live (ASAP) / scheduled (auto-promotes at publishAt)
//                          → rejected → fix in wizard → resubmit → pending_review
// Resubmitting shows the same "Event Submitted!" confirmation as a first
// submission. Editing a live/scheduled event drops it back to pending_review,
// and the wizard warns about that up front. The card ⋯ menu also offers
// Preview Page and, for events nobody has bought, Delete.
export default {
  title: "Organizer/O5 · After Submission",
};

export const RejectedEdit: Story = () => (
  <Routes location="/organizer/events/5/edit">
    <Route path="/organizer/events/:id/edit" element={<EventWizard />} />
  </Routes>
);
RejectedEdit.storyName = "Edit rejected event (reason banner + resubmit)";

export const EditApprovedEvent: Story = () => (
  <Routes location="/organizer/events/1/edit">
    <Route path="/organizer/events/:id/edit" element={<EventWizard />} />
  </Routes>
);
EditApprovedEvent.storyName = "Edit live event (re-approval warning)";

export const DeleteEventConfirm: Story = () => <DashboardView initialTab="drafts" />;
DeleteEventConfirm.storyName = "Delete event - confirmation";
DeleteEventConfirm.play = async ({ canvas, userEvent }) => {
  const menus = await canvas.findAllByRole("button", { name: "" });
  const cardMenu = menus.find((b) => b.closest(".group"));
  if (cardMenu) await userEvent.click(cardMenu);
  await userEvent.click(await screen.findByRole("menuitem", { name: /Delete/i }));
};

export const OrganizerPreview: Story = () => (
  <Routes location="/events/1/preview">
    <Route path="/events/:id/preview" element={<PublicEventPage />} />
  </Routes>
);
OrganizerPreview.storyName = "Preview page (from card menu)";
