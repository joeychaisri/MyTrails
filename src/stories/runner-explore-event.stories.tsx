import type { StoryFn as Story } from "@storybook/react-vite";
import { Routes, Route } from "react-router-dom";
import PongYaengTrailPage from "@/views/runner/pyt-landing/PongYaengTrailPage";
import PublicEventPage from "@/views/organizer/PublicEventPage";

// Journey 2 · Runner — Explore an Event
// The two per-event pages a runner can land on:
//  • PYT Landing — the Pong Yaeng Trail event page, built on the Design System with a
//    full-screen film hero (rebuilt 25 Dec 2026; concept, not the final runner design).
//    Pinned three ways: desktop, phone width, and the poster fallback shown when the
//    film cannot load.
//  • Generic Event Preview — the data-driven template every other event renders
//    through. It reads useEvent(:id) off the URL, so it uses <Routes location>
//    (the global provider already supplies the Router) pinned to a real mock
//    event id ("1" = Doi Inthanon). Nesting a second <Router> here would throw.
// Registration itself is Journey 3 (Register & Pay).
export default {
  title: "Runner/2 · Explore an Event",
};

export const PytLanding: Story = () => <PongYaengTrailPage />;
PytLanding.storyName = "PYT Landing";

export const PytLandingMobile: Story = () => <PongYaengTrailPage />;
PytLandingMobile.storyName = "PYT Landing · Mobile";
PytLandingMobile.globals = { viewport: { value: "mobile1", isRotated: false } };

export const PytLandingPosterFallback: Story = () => <PongYaengTrailPage initialVideo={false} />;
PytLandingPosterFallback.storyName = "PYT Landing · Film unavailable";

export const GenericEventPreview: Story = () => (
  <Routes location="/events/1/preview">
    <Route path="/events/:id/preview" element={<PublicEventPage />} />
  </Routes>
);
GenericEventPreview.storyName = "Generic Event Preview";
