import type { StoryFn as Story } from "@storybook/react-vite";
import { Routes, Route } from "react-router-dom";
import { screen } from "storybook/test";
import { Toaster } from "@/components/ui/toaster";
import EventManagerHub from "@/views/organizer/EventManagerHub";

// O6 · Organizer — Event Manager (was Journey 7 · Run the Event)
// Day-to-day operations on a live event, storied at each EventManagerHub section
// route. The hub reads :id and :section off the URL, so every export uses
// <Routes location> (the global provider already supplies the Router — nesting a
// second one throws) pinned to a real mock event id ("1" = Doi Inthanon).
// Orders/Finance lives in O7 (Orders & Money). The header's Edit event button
// opens the wizard from any section. Dialog states are pinned with play steps.
export default {
  title: "Organizer/O6 · Event Manager",
};

const hubAt = (section: string) => (
  <Routes location={`/organizer/events/1/${section}`}>
    <Route path="/organizer/events/:id/:section" element={<EventManagerHub />} />
  </Routes>
);

export const RaceOperations: Story = () => hubAt("overview3");
RaceOperations.storyName = "Race Operations (overview3)";

export const Participants: Story = () => hubAt("participants");
Participants.storyName = "Participants";

export const Bib: Story = () => hubAt("bib");
Bib.storyName = "BIB Assignment";

export const Promotions: Story = () => hubAt("promotions");
Promotions.storyName = "Promotions";

export const Broadcast: Story = () => hubAt("broadcast");
Broadcast.storyName = "Broadcast";

// Broadcast asks for confirmation (audience + subject) before sending, then
// reports what was sent. The send buttons stay disabled until there's a message.
const fillBroadcast = async ({ canvas, userEvent }: Parameters<NonNullable<Story["play"]>>[0]) => {
  await userEvent.type(await canvas.findByPlaceholderText("Important Race Day Information"), "Race kit pick-up moved to Saturday");
  await userEvent.type(await canvas.findByPlaceholderText("Write your message here..."), "Race kit pick-up is now Saturday 9:00-17:00 at the start area.");
  await userEvent.click(await canvas.findByRole("button", { name: /Send Email/i }));
};

export const BroadcastConfirm: Story = () => hubAt("broadcast");
BroadcastConfirm.storyName = "Broadcast - confirm recipients";
BroadcastConfirm.play = fillBroadcast;

// The app mounts <Toaster /> at the root; the story adds its own so the
// "Email sent" result is visible.
export const BroadcastSent: Story = () => (
  <>
    {hubAt("broadcast")}
    <Toaster />
  </>
);
BroadcastSent.storyName = "Broadcast - sent";
BroadcastSent.play = async (ctx) => {
  await fillBroadcast(ctx);
  await ctx.userEvent.click(await screen.findByRole("button", { name: /Send now/i }));
};

// Race Operations detail states: a custom date range for the revenue chart and
// the full nationalities breakdown ("View all").
export const RaceOpsCustomRange: Story = () => hubAt("overview3");
RaceOpsCustomRange.storyName = "Race Operations - custom date range";
RaceOpsCustomRange.play = async ({ canvas, userEvent }) => {
  await userEvent.click(await canvas.findByRole("tab", { name: /Custom/i }));
};

export const RaceOpsNationalities: Story = () => hubAt("overview3");
RaceOpsNationalities.storyName = "Race Operations - all nationalities";
RaceOpsNationalities.play = async ({ canvas, userEvent }) => {
  await userEvent.click(await canvas.findByRole("button", { name: /View all/i }));
};

// Promotions dialogs. Row actions (edit, usage, activate, delete) sit in each
// code's ⋯ menu; the play steps open the first code's menu.
const openFirstPromoMenu = async (canvas: Parameters<NonNullable<Story["play"]>>[0]["canvas"], userEvent: Parameters<NonNullable<Story["play"]>>[0]["userEvent"]) => {
  const rowMenu = (await canvas.findAllByRole("button")).find((b) => b.closest("tbody") && b.getAttribute("aria-haspopup") === "menu");
  if (rowMenu) await userEvent.click(rowMenu);
};

export const PromotionsCreate: Story = () => hubAt("promotions");
PromotionsCreate.storyName = "Promotions - create code";
PromotionsCreate.play = async ({ canvas, userEvent }) => {
  await userEvent.click(await canvas.findByRole("button", { name: /Create Code/i }));
};

export const PromotionsBulk: Story = () => hubAt("promotions");
PromotionsBulk.storyName = "Promotions - bulk generate";
PromotionsBulk.play = async ({ canvas, userEvent }) => {
  await userEvent.click(await canvas.findByRole("button", { name: /Bulk Generate/i }));
};

export const PromotionsEdit: Story = () => hubAt("promotions");
PromotionsEdit.storyName = "Promotions - edit code";
PromotionsEdit.play = async ({ canvas, userEvent }) => {
  await openFirstPromoMenu(canvas, userEvent);
  await userEvent.click(await screen.findByRole("menuitem", { name: /Edit/i }));
};

export const PromotionsUsage: Story = () => hubAt("promotions");
PromotionsUsage.storyName = "Promotions - usage detail";
PromotionsUsage.play = async ({ canvas, userEvent }) => {
  await openFirstPromoMenu(canvas, userEvent);
  await userEvent.click(await screen.findByRole("menuitem", { name: /View Usage/i }));
};

export const PromotionsDelete: Story = () => hubAt("promotions");
PromotionsDelete.storyName = "Promotions - delete confirmation";
PromotionsDelete.play = async ({ canvas, userEvent }) => {
  await openFirstPromoMenu(canvas, userEvent);
  await userEvent.click(await screen.findByRole("menuitem", { name: /Delete/i }));
};
