import type { StoryFn as Story } from "@storybook/react-vite";
import DashboardView from "@/views/organizer/DashboardView";
import AccountSecurityModal from "@/components/account/AccountSecurityModal";
import ChangeEmailFlow from "@/components/account/ChangeEmailFlow";
import ChangePasswordForm from "@/components/account/ChangePasswordForm";

// O2 · Organizer — Account & Payout (was Journey 4 account surfaces + Journey 8
// payout account). Everything in the avatar menu: profile, security
// (email/password) and the bank account that receives payouts.
export default {
  title: "Organizer/O2 · Account & Payout",
};

const noop = () => {};

export const ProfileModal: Story = () => <DashboardView initialProfileModalOpen />;
ProfileModal.storyName = "Profile modal open";

export const SecurityMenu: Story = () => (
  <AccountSecurityModal
    open
    onOpenChange={noop}
    email="organizer@trailevents.co.th"
    onEmailChange={noop}
  />
);
SecurityMenu.storyName = "Security menu (modal)";

export const ChangeEmail: Story = () => (
  <div className="mx-auto max-w-md p-6">
    <ChangeEmailFlow currentEmail="organizer@trailevents.co.th" onEmailChanged={noop} />
  </div>
);
ChangeEmail.storyName = "Change email";

// Change email continues past the form: a 6-digit code goes to the new address
// (demo code 123456), then a confirmation. Pinned with initialStep.
export const ChangeEmailVerify: Story = () => (
  <div className="mx-auto max-w-md p-6">
    <ChangeEmailFlow
      currentEmail="organizer@trailevents.co.th"
      onEmailChanged={noop}
      initialStep="otp"
      initialNewEmail="contact@trailevents.co.th"
    />
  </div>
);
ChangeEmailVerify.storyName = "Change email - verify code";

export const ChangeEmailDone: Story = () => (
  <div className="mx-auto max-w-md p-6">
    <ChangeEmailFlow
      currentEmail="organizer@trailevents.co.th"
      onEmailChanged={noop}
      initialStep="done"
      initialNewEmail="contact@trailevents.co.th"
    />
  </div>
);
ChangeEmailDone.storyName = "Change email - updated";

export const ChangePassword: Story = () => (
  <div className="mx-auto max-w-md p-6">
    <ChangePasswordForm />
  </div>
);
ChangePassword.storyName = "Change password";

export const PayoutAccount: Story = () => <DashboardView initialPaymentModalOpen />;
PayoutAccount.storyName = "Payout account (payment modal)";
