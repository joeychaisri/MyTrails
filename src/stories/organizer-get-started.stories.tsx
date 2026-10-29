import type { StoryFn as Story } from "@storybook/react-vite";
import AuthView from "@/views/organizer/AuthView";

// O1 · Organizer — Sign In (was part of Journey 4 · Get Started)
// Organizer accounts are provisioned by the platform admin, so the screen is
// log-in only, with a note on how a new organizer gets onboarded.
export default {
  title: "Organizer/O1 · Sign In",
};

export const LoginDefault: Story = () => <AuthView />;
LoginDefault.storyName = "Login (empty form)";

export const LoginLoading: Story = () => <AuthView initialLoading />;
LoginLoading.storyName = "Login - submitting (loading)";
