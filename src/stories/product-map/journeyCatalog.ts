export type ProductRole = "runner" | "organizer" | "admin";
export type UxStatus = "locked" | "tentative" | "draft" | "unclassified";
export type BuildStatus = "done" | "partial" | "planned";
export type VerificationStatus = "verified" | "needs-retest" | "untested";
export type GapKind = "dead-end" | "missing-state" | "missing-outcome";
export type GapPriority = "core" | "supporting";
export type GapStatus = "open" | "in-progress";

export interface JourneyScreen {
  name: string;
  purpose: string;
  route?: string;
  storyId: string;
  buildStatus: BuildStatus;
}

export interface JourneyGap {
  id: string;
  title: string;
  detail: string;
  kind: GapKind;
  priority: GapPriority;
  status: GapStatus;
  route?: string;
}

export interface ProductJourney {
  id: number;
  /** Display code when it differs from the numeric id (organizer flows O1–O7). */
  label?: string;
  role: ProductRole;
  name: string;
  goal: string;
  entry: string;
  outcome: string;
  uxStatus: UxStatus;
  verification: VerificationStatus;
  verifiedDate?: string;
  updatedDate: string;
  note: string;
  gaps: JourneyGap[];
  screens: JourneyScreen[];
}

const screen = (
  name: string,
  purpose: string,
  storyId: string,
  route?: string,
  buildStatus: BuildStatus = "done",
): JourneyScreen => ({ name, purpose, storyId, route, buildStatus });

const gap = (
  id: string,
  title: string,
  detail: string,
  kind: GapKind,
  priority: GapPriority = "core",
  route?: string,
  status: GapStatus = "open",
): JourneyGap => ({ id, title, detail, kind, priority, status, route });

/**
 * Product-map source of truth.
 *
 * UX and verification statuses are copied from BuildStatus.mdx. Do not promote a
 * status here without Joey's sign-off. Build status means a pinned Storybook
 * state exists; it does not mean the UX is final.
 */
export const journeys: ProductJourney[] = [
  {
    id: 1,
    role: "runner",
    name: "Discover Events",
    goal: "Find a trail event by view or region.",
    entry: "Public platform home",
    outcome: "Runner chooses an event to explore",
    uxStatus: "draft",
    verification: "untested",
    updatedDate: "25 Dec 2026",
    note: "Runner experience is waiting for a full redesign after Admin work. Concept update: the home hero is now a full-screen film.",
    gaps: [
      gap("j1-empty-results", "Empty and no-results discovery", "Show what happens when no live events exist or a search/filter returns no matches.", "missing-state", "core", "/"),
      gap("j1-thai-state", "Thai discovery state", "Pin and review the Thai-language home, filters and calendar instead of relying only on the interactive toggle.", "missing-state", "supporting", "/"),
    ],
    screens: [
      screen("Event grid", "Browse the default event grid", "runner-1-·-discover-events--default", "/"),
      screen("Event list", "Compare events in a compact list", "runner-1-·-discover-events--list-view", "/"),
      screen("Calendar", "Browse events by date", "runner-1-·-discover-events--calendar-view", "/"),
      screen("North filter", "See a populated region-filter state", "runner-1-·-discover-events--filtered-north", "/"),
    ],
  },
  {
    id: 2,
    role: "runner",
    name: "Explore an Event",
    goal: "Understand an event and choose a race category.",
    entry: "Event selected from discovery",
    outcome: "Runner continues to registration",
    uxStatus: "draft",
    verification: "untested",
    updatedDate: "25 Dec 2026",
    note: "The Pong Yaeng Trail page was rebuilt on the Design System with a full-screen film hero (concept, not final); the generic template is unchanged.",
    gaps: [
      gap("j2-registration-unavailable", "Registration unavailable", "Define the event page when registration is not open, sold out or already closed.", "missing-state", "core", "/events/1/preview"),
      gap("j2-event-not-found", "Event not found", "Add recovery for a deleted event or stale public-event link.", "missing-state", "supporting"),
    ],
    screens: [
      screen(
        "PYT event landing",
        "Explore the Pong Yaeng Trail event page (Design System build, film hero)",
        "runner-2-·-explore-an-event--pyt-landing",
        "/events/pong-yaeng-trail-2026",
      ),
      screen(
        "PYT event landing · mobile",
        "Check the film hero and sections at phone width",
        "runner-2-·-explore-an-event--pyt-landing-mobile",
        "/events/pong-yaeng-trail-2026",
      ),
      screen(
        "PYT event landing · film unavailable",
        "See the poster fallback when the hero film cannot load",
        "runner-2-·-explore-an-event--pyt-landing-poster-fallback",
        "/events/pong-yaeng-trail-2026",
      ),
      screen(
        "Generic event preview",
        "Preview an event created by an organizer",
        "runner-2-·-explore-an-event--generic-event-preview",
        "/events/1/preview",
      ),
    ],
  },
  {
    id: 3,
    role: "runner",
    name: "Register & Pay",
    goal: "Register as a guest and receive a confirmation code.",
    entry: "Live event with an open ticket window",
    outcome: "Order and participant data reach the organizer",
    uxStatus: "draft",
    verification: "untested",
    updatedDate: "14 Jul 2026",
    note: "Card and PromptPay are simulated; the registration record is real on the deployed Supabase demo. 27 Dec 2026 (branch feat/money-flow-per-head): service fees and the total are shown before paying, the Pong Yaeng page registers through this flow, and /refund-policy tells runners to contact us for refunds and distance changes.",
    gaps: [
      gap("j3-registration-blocked", "Registration blocked states", "Cover sold out, ticket-window closed and duplicate-registration messages.", "missing-state", "core", "/events/1/register"),
      gap("j3-card-failure", "Card failure and retry", "Show declined and insufficient-funds feedback with a clear retry path.", "missing-state", "core", "/events/1/register"),
      gap("j3-hold-expired", "Seat hold expired", "Expose the expired 15-minute hold and restart action as a reviewable state.", "missing-state", "core", "/events/1/register"),
      gap("j3-promptpay-handoff", "PromptPay awaiting verification", "Show QR, uploaded slip, confirmation copy and the resulting awaiting-verification status.", "missing-outcome", "core", "/events/1/register"),
      gap("j3-lookup-results", "Registration lookup results", "Cover found, not-found and key status variants instead of only the empty lookup form.", "missing-state", "core", "/registration/lookup"),
    ],
    screens: [
      screen("Runner form", "Enter runner, emergency and PDPA details", "runner-3-·-register-pay--runner-form", "/events/1/register"),
      screen("Payment methods", "Choose card or PromptPay", "runner-3-·-register-pay--payment-methods", "/events/1/register"),
      screen("Confirmation", "Receive the MT-XXXXXX registration code", "runner-3-·-register-pay--confirmation", "/events/1/register"),
      screen("PDPA notice", "Read the bilingual consent notice", "runner-3-·-register-pay--pdpa-notice", "/pdpa"),
      screen("Registration lookup", "Look up a guest registration by email and code", "runner-3-·-register-pay--lookup", "/registration/lookup"),
    ],
  },
  {
    id: 4,
    label: "O1",
    role: "organizer",
    name: "Sign In",
    goal: "Get into the organizer portal.",
    entry: "Organizer login",
    outcome: "Organizer lands on the dashboard",
    uxStatus: "locked",
    verification: "needs-retest",
    verifiedDate: "15 Jul 2026",
    updatedDate: "29 Oct 2026",
    note: "Was the login part of Journey 4. 29 Oct: the Sign Up tab was removed (accounts are provisioned by the platform admin) and replaced by an onboarding note — approved by Joey in the UX proposal.",
    gaps: [
      gap("j4-login-error", "Login error", "Show invalid-credential feedback and a retry state.", "missing-state", "core", "/organizer/login"),
      gap("j4-forgot-password", "Forgot-password journey", "The visible Forgot password link currently has no mock flow or completion state.", "dead-end", "core", "/organizer/login"),
    ],
    screens: [
      screen("Login", "Authenticate as an organizer", "organizer-o1-·-sign-in--login-default", "/organizer/login"),
      screen("Login loading", "See the submitting state", "organizer-o1-·-sign-in--login-loading", "/organizer/login"),
    ],
  },
  {
    id: 12,
    label: "O2",
    role: "organizer",
    name: "Account & Payout",
    goal: "Keep the organizer profile, sign-in details and payout bank account current.",
    entry: "Avatar menu (dashboard or wizard header)",
    outcome: "Profile, email/password and payout account are saved",
    uxStatus: "draft",
    verification: "verified",
    verifiedDate: "15 Jul 2026",
    updatedDate: "29 Oct 2026",
    note: "Combines the account surfaces of Journey 4 (Locked) with the payout account of Journey 8 (Draft); shown at the lower status until Joey signs off the combined flow. Profile and payout-account persistence were verified against Supabase.",
    gaps: [
      gap("j12-account-change-results", "Account-change outcomes", "Show success and failure feedback after changing email or password.", "missing-outcome", "supporting", "/organizer/dashboard"),
    ],
    screens: [
      screen("Profile", "Review and edit organizer profile data", "organizer-o2-·-account-payout--profile-modal", "/organizer/dashboard"),
      screen("Security", "Choose an account-security action", "organizer-o2-·-account-payout--security-menu", "/organizer/dashboard"),
      screen("Change email", "Enter the new email and current password", "organizer-o2-·-account-payout--change-email", "/organizer/dashboard"),
      screen("Change email · verify code", "Enter the 6-digit code sent to the new address", "organizer-o2-·-account-payout--change-email-verify", "/organizer/dashboard"),
      screen("Change email · updated", "Confirm the new account email", "organizer-o2-·-account-payout--change-email-done", "/organizer/dashboard"),
      screen("Change password", "Update the account password", "organizer-o2-·-account-payout--change-password", "/organizer/dashboard"),
      screen("Payout account", "Configure the bank account that receives payouts", "organizer-o2-·-account-payout--payout-account", "/organizer/dashboard"),
    ],
  },
  {
    id: 13,
    label: "O3",
    role: "organizer",
    name: "Home & Notifications",
    goal: "See the event portfolio at a glance and act on what changed.",
    entry: "Dashboard after login",
    outcome: "Organizer opens the event or task that needs attention",
    uxStatus: "draft",
    verification: "needs-retest",
    verifiedDate: "15 Jul 2026",
    updatedDate: "29 Oct 2026",
    note: "Dashboard (from Journey 4, Locked) plus status tabs, bell and outbox (from Journeys 5/6, Draft); shown at the lower status. 29 Oct: notifications open where the organizer acts (submitted → In Review tab, changes requested → wizard, scheduled → Race Operations, registration → Participants, slip/payout → Orders) and cards of live/scheduled events open the Event Manager.",
    gaps: [],
    screens: [
      screen("Dashboard", "Review the event portfolio on the default All tab", "organizer-o3-·-home-notifications--dashboard-first-look", "/organizer/dashboard"),
      screen("Period filter", "Change the period behind the summary cards", "organizer-o3-·-home-notifications--dashboard-period-filter", "/organizer/dashboard"),
      screen("Live", "See published events", "organizer-o3-·-home-notifications--live-tab", "/organizer/dashboard"),
      screen("Action needed", "Find rejected events that need changes", "organizer-o3-·-home-notifications--action-needed", "/organizer/dashboard"),
      screen("In review", "Track pending and scheduled events", "organizer-o3-·-home-notifications--in-review", "/organizer/dashboard"),
      screen("Drafts", "Resume events that have not been submitted", "organizer-o3-·-home-notifications--drafts-tab", "/organizer/dashboard"),
      screen("Notification center", "Open the event or task behind each notification", "organizer-o3-·-home-notifications--notification-center", "/organizer/dashboard"),
      screen("Email outbox", "Preview system-generated organizer emails", "organizer-o3-·-home-notifications--email-outbox", "/organizer/outbox"),
    ],
  },
  {
    id: 5,
    label: "O4",
    role: "organizer",
    name: "Create & Submit Event",
    goal: "Create an event and submit it for platform review.",
    entry: "Dashboard create-event action, or a draft card",
    outcome: "Event enters pending review",
    uxStatus: "tentative",
    verification: "needs-retest",
    verifiedDate: "15 Jul 2026",
    updatedDate: "29 Oct 2026",
    note: "Platform-fee wording changed after the last UX verification and needs a fresh sign-off. 29 Oct: Upload GPX now shows the attached file with Replace / Remove.",
    gaps: [
      gap("j5-cover-upload", "Cover-photo upload", "The upload surface is visible but has no selected, preview, replace or remove state.", "dead-end", "core", "/organizer/events/new"),
      gap("j5-validation", "Wizard validation and recovery", "Define required-field, invalid schedule and ticket-configuration errors before submission.", "missing-state", "core", "/organizer/events/new"),
      gap("j5-submit-failure", "Submission failure and retry", "The success dialog exists, but no failed-submit or retry outcome is represented.", "missing-outcome", "supporting", "/organizer/events/new"),
    ],
    screens: [
      screen("Step 1 · Event info", "Set identity, venue and dates", "organizer-o4-·-create-submit-event--step-1-event-info", "/organizer/events/new"),
      screen("Step 2 · Race config", "Configure categories and capacity", "organizer-o4-·-create-submit-event--step-2-race-config", "/organizer/events/new"),
      screen("Step 2 · GPX attached", "Attach, replace or remove a race's GPX route", "organizer-o4-·-create-submit-event--step-2-gpx-attached", "/organizer/events/new"),
      screen("Step 3 · Tickets", "Configure ticket types and sale windows", "organizer-o4-·-create-submit-event--step-3-tickets", "/organizer/events/new"),
      screen("Step 4 · Publish ASAP", "Choose immediate publication after approval", "organizer-o4-·-create-submit-event--step-4-publishing-asap", "/organizer/events/new"),
      screen("Step 4 · Schedule", "Choose scheduled publication", "organizer-o4-·-create-submit-event--step-4-publishing-scheduled", "/organizer/events/new"),
      screen("Step 5 · Review", "Review event data and platform-fee estimate", "organizer-o4-·-create-submit-event--step-5-review", "/organizer/events/new"),
    ],
  },
  {
    id: 6,
    label: "O5",
    role: "organizer",
    name: "After Submission",
    goal: "Fix, edit, preview or remove an event after it was submitted.",
    entry: "Event card on the dashboard (or a changes-requested notification)",
    outcome: "Event is live, scheduled, or corrected and resubmitted",
    uxStatus: "draft",
    verification: "verified",
    verifiedDate: "15 Jul 2026",
    updatedDate: "29 Oct 2026",
    note: "The flow works end to end but still awaits product sign-off. 29 Oct: resubmitting returns the event to pending review with the same 'Event Submitted!' confirmation; editing a live event shows the re-approval warning; delete and preview are now part of this journey.",
    gaps: [],
    screens: [
      screen("Rejected event edit", "Read the rejection reason and resubmit", "organizer-o5-·-after-submission--rejected-edit", "/organizer/events/5/edit"),
      screen("Edit live event", "See that saving sends the event back for re-approval", "organizer-o5-·-after-submission--edit-approved-event", "/organizer/events/1/edit"),
      screen("Delete event", "Confirm deleting an event nobody has bought yet", "organizer-o5-·-after-submission--delete-event-confirm", "/organizer/dashboard"),
      screen("Preview page", "Open the public page from the card menu", "organizer-o5-·-after-submission--organizer-preview", "/events/1/preview"),
    ],
  },
  {
    id: 7,
    label: "O6",
    role: "organizer",
    name: "Event Manager",
    goal: "Operate a live event and communicate with runners.",
    entry: "Live or scheduled event card on the dashboard (or ⋯ → Manage Event)",
    outcome: "Race operations and runner records stay current",
    uxStatus: "draft",
    verification: "needs-retest",
    verifiedDate: "15 Jul 2026",
    updatedDate: "29 Oct 2026",
    note: "All sections load and work, but the overall experience is not signed off. 29 Oct: Manage Event now opens Race Operations (was blank) and the obsolete Race Operations menu was removed — flow changed after its last verification. Later on 29 Oct (approved UX proposal): cards of live/scheduled events open here, the Settings section became an Edit event button in the header, Broadcast confirms and reports sends, and Download Template downloads a prefilled roster CSV.",
    gaps: [
      gap("j7-operation-save-feedback", "Operational save feedback", "Participant edits, BIB changes and promotion actions need consistent saved/failed outcomes.", "missing-outcome", "supporting", "/organizer/events/1/participants"),
    ],
    screens: [
      screen("Race operations", "Review KPIs and event activity", "organizer-o6-·-event-manager--race-operations", "/organizer/events/1/overview3"),
      screen("Race ops · custom range", "Pick a custom period for the revenue chart", "organizer-o6-·-event-manager--race-ops-custom-range", "/organizer/events/1/overview3"),
      screen("Race ops · nationalities", "See every runner nationality", "organizer-o6-·-event-manager--race-ops-nationalities", "/organizer/events/1/overview3"),
      screen("Participants", "Search, edit and export confirmed runners", "organizer-o6-·-event-manager--participants", "/organizer/events/1/participants"),
      screen("BIB assignment", "Assign and import BIB numbers", "organizer-o6-·-event-manager--bib", "/organizer/events/1/bib"),
      screen("Promotions", "Create and manage discount codes", "organizer-o6-·-event-manager--promotions", "/organizer/events/1/promotions"),
      screen("Promotions · create", "Create a discount code", "organizer-o6-·-event-manager--promotions-create", "/organizer/events/1/promotions"),
      screen("Promotions · bulk", "Generate many codes at once", "organizer-o6-·-event-manager--promotions-bulk", "/organizer/events/1/promotions"),
      screen("Promotions · edit", "Edit an existing code", "organizer-o6-·-event-manager--promotions-edit", "/organizer/events/1/promotions"),
      screen("Promotions · usage", "See who used a code", "organizer-o6-·-event-manager--promotions-usage", "/organizer/events/1/promotions"),
      screen("Promotions · delete", "Confirm deleting a code", "organizer-o6-·-event-manager--promotions-delete", "/organizer/events/1/promotions"),
      screen("Broadcast", "Send segmented email or SMS messages", "organizer-o6-·-event-manager--broadcast", "/organizer/events/1/broadcast"),
      screen("Broadcast · confirm", "Confirm recipients and subject before sending", "organizer-o6-·-event-manager--broadcast-confirm", "/organizer/events/1/broadcast"),
      screen("Broadcast · sent", "See how many runners the message went to", "organizer-o6-·-event-manager--broadcast-sent", "/organizer/events/1/broadcast"),
    ],
  },
  {
    id: 8,
    label: "O7",
    role: "organizer",
    name: "Orders & Money",
    goal: "Reconcile registrations and receive the event payout.",
    entry: "Event Manager → Orders (Finance)",
    outcome: "Orders are verified and payout reaches the organizer",
    uxStatus: "draft",
    verification: "needs-retest",
    verifiedDate: "15 Jul 2026",
    updatedDate: "25 Dec 2026",
    note: "25 Dec 2026 (branch feat/money-flow-per-head): Payouts page for the 10th/25th rounds, refund approval, and distance change were added from the meeting with the PO. 27 Dec 2026: runners no longer confirm or pay through links — they contact us; refunds go to the bank account the organizer enters, and the difference is requested by email. UX still awaits sign-off; the payout account moved to O2. 29 Oct: each Orders status tab is pinned. Order (Direction 2) stays available as an alternative for the client to choose; it is pinned under Experiments. Order (Direction 2) labels are now English with the same status wording as Orders (Finance).",
    gaps: [
      gap("j8-slip-verdict", "Slip-verification outcomes", "Show approve, reject and empty-queue results after the organizer reviews a PromptPay slip.", "missing-outcome", "core", "/organizer/events/1/orders"),
      gap("j8-event-cancel-refund", "Refund everyone when an event is cancelled", "Add the bulk refund path for a cancelled event.", "missing-state", "supporting", "/organizer/events/1/orders"),
    ],
    screens: [
      screen("Orders / Finance", "Review event revenue, refunds and order activity", "organizer-o7-·-orders-money--orders-finance", "/organizer/events/1/orders"),
      screen("Slip queue", "Approve or reject uploaded PromptPay slips", "organizer-o7-·-orders-money--slip-queue", "/organizer/events/1/orders"),
      screen("Orders · Completed", "Orders whose receipt, TRC or credit note is issued", "organizer-o7-·-orders-money--orders-completed", "/organizer/events/1/orders"),
      screen("Orders · Pending", "Orders still waiting on a document, slip, cash or refund", "organizer-o7-·-orders-money--orders-pending", "/organizer/events/1/orders"),
      screen("Orders · Issues", "Orders flagged with an issue or a TRC to edit", "organizer-o7-·-orders-money--orders-issues", "/organizer/events/1/orders"),
      screen("Orders · Refunds", "Refunded, refund-pending and refund-issue orders", "organizer-o7-·-orders-money--orders-refunds", "/organizer/events/1/orders"),
      screen("Payouts", "See the next payout, what was transferred and each round's sales and refunds", "organizer-o7-·-orders-money--payouts", "/organizer/events/1/payouts"),
      screen("Refund approval", "Approve a refund, choose the amount and enter the runner's bank account", "organizer-o7-·-orders-money--refund-approval", "/organizer/events/1/orders"),
      screen("Change distance", "Move a runner to another distance and email how to pay the difference", "organizer-o7-·-orders-money--distance-change", "/organizer/events/1/orders"),
      screen("Orders · Special", "Sponsor, VIP and will-not-start orders", "organizer-o7-·-orders-money--orders-special", "/organizer/events/1/orders"),
    ],
  },
  {
    id: 9,
    role: "admin",
    name: "Moderate Events",
    goal: "Review submitted events and decide whether they may publish.",
    entry: "Admin approval queue",
    outcome: "Event is approved, scheduled, rejected, or unpublished",
    uxStatus: "tentative",
    verification: "needs-retest",
    verifiedDate: "14 Jul 2026",
    updatedDate: "20 Sep 2026",
    note: "Moderation states are pinned; fee overrides, confirmation copy and deep links need Joey's re-check.",
    gaps: [
      gap("j9-approve-result", "Approval confirmation and result", "Show the decision summary and whether the event becomes live now or scheduled.", "missing-outcome", "core", "/organizer/admin/review/2"),
      gap("j9-empty-queue", "Empty approval queue", "Show the admin's next step when no events are waiting for review.", "missing-state", "supporting", "/organizer/admin?page=approvals"),
      gap("j9-fee-override-validation", "Fee-override validation", "Define invalid override input and reset-to-platform-default feedback.", "missing-state", "supporting", "/organizer/admin/review/2"),
    ],
    screens: [
      screen("Approvals queue", "Prioritize submitted events", "admin-9-·-moderate-events--approvals-queue", "/organizer/admin?page=approvals"),
      screen("Scheduled events", "Monitor approved events waiting to publish", "admin-9-·-moderate-events--scheduled-events", "/organizer/admin?page=approvals"),
      screen("Live events", "Monitor published events and emergency takedowns", "admin-9-·-moderate-events--live-events", "/organizer/admin?page=approvals"),
      screen("Force unpublish", "Confirm an emergency event takedown", "admin-9-·-moderate-events--force-unpublish-confirmation", "/organizer/admin?page=approvals"),
      screen("Pending review", "Inspect an event, override fees and approve or reject", "admin-9-·-moderate-events--review-pending", "/organizer/admin/review/2"),
      screen("Request changes", "Record a rejection reason for the organizer", "admin-9-·-moderate-events--reject-confirmation", "/organizer/admin/review/2"),
      screen("Previously rejected", "Review an event with its earlier rejection reason", "admin-9-·-moderate-events--review-previously-rejected", "/organizer/admin/review/5"),
      screen("Event not found", "Recover from a stale or invalid review link", "admin-9-·-moderate-events--event-not-found", "/organizer/admin/review/does-not-exist"),
    ],
  },
  {
    id: 10,
    role: "admin",
    name: "Platform Finance",
    goal: "Pay organizers on the 10th and 25th and follow up refunds made after a transfer.",
    entry: "Admin Financials tab",
    outcome: "Each payout round is approved, transferred and recorded",
    uxStatus: "draft",
    verification: "needs-retest",
    verifiedDate: "15 Jul 2026",
    updatedDate: "25 Dec 2026",
    note: "25 Dec 2026 (branch feat/money-flow-per-head): the default Financials pages pay every event on the 10th and 25th, show service fees as paid by runners, and add Organizer Repayments. The first five screens are the earlier single-payout view kept under Previous payout models. The finance UI still awaits sign-off.",
    gaps: [],
    screens: [
      screen("Payout queue", "Review held, payable and paid payouts", "admin-10-·-platform-finance--payout-queue", "/organizer/admin?page=financials&workflow=current"),
      screen("Transfer confirmation", "Confirm an irreversible organizer payout", "admin-10-·-platform-finance--transfer-confirmation", "/organizer/admin?page=financials&workflow=current"),
      screen("Paid history", "Audit completed organizer payouts", "admin-10-·-platform-finance--paid-history", "/organizer/admin?page=financials&workflow=current"),
      screen("Refund ledger", "Review events with refunded registration money", "admin-10-·-platform-finance--refund-ledger", "/organizer/admin?page=financials&workflow=current"),
      screen("Payout rounds · queue", "Approve and transfer the 10th / 25th run for every event", "admin-10-·-platform-finance--round-queue", "/organizer/admin?page=financials"),
      screen("Payout rounds · one event", "Check how one event's round is calculated", "admin-10-·-platform-finance--round-detail", "/organizer/admin?page=financials&view=%2Fevent%2Fpong-yaeng%2F2027-01-25"),
      screen("Organizer repayments", "See which organizers must send money back after refunds", "admin-10-·-platform-finance--organizer-repayments", "/organizer/admin?page=financials&view=%2Frepayments"),
      screen("Empty queue", "Understand the no-payouts-due state", "admin-10-·-platform-finance--empty-queue", "/organizer/admin?page=financials&workflow=current"),
    ],
  },
  {
    id: 11,
    role: "admin",
    name: "Platform Administration",
    goal: "Operate the marketplace and tune platform fees.",
    entry: "Admin portal",
    outcome: "Platform accounts and commercial settings stay current",
    uxStatus: "tentative",
    verification: "needs-retest",
    verifiedDate: "14 Jul 2026",
    updatedDate: "20 Sep 2026",
    note: "Account and settings states are pinned; the post-tier fee model and confirmations need a fresh UX check.",
    gaps: [
      gap("j11-create-result", "Organizer creation result", "Connect account creation to a clear success and temporary-credential handoff state.", "missing-outcome", "core", "/organizer/admin?page=users"),
      gap("j11-reactivate", "Reactivate organizer", "Expose the suspended-user recovery path and reactivation confirmation as its own state.", "missing-state", "core", "/organizer/admin?page=users"),
      gap("j11-settings-validation", "Settings validation", "Show invalid fee/bracket input, overlapping thresholds and deletion constraints.", "missing-state", "supporting", "/organizer/admin?page=settings"),
    ],
    screens: [
      screen("Platform overview", "Monitor platform-level activity", "admin-11-·-platform-administration--overview", "/organizer/admin?page=overview"),
      screen("User management", "Review organizer accounts", "admin-11-·-platform-administration--user-management", "/organizer/admin?page=users"),
      screen("Create organizer", "Provision a new organizer account", "admin-11-·-platform-administration--create-organizer", "/organizer/admin?page=users"),
      screen("Temporary password", "Hand off a generated credential securely", "admin-11-·-platform-administration--password-reset-result", "/organizer/admin?page=users"),
      screen("Suspend organizer", "Confirm an organizer access change", "admin-11-·-platform-administration--suspend-confirmation", "/organizer/admin?page=users"),
      screen("Platform settings", "Edit service fee and commission brackets", "admin-11-·-platform-administration--settings", "/organizer/admin?page=settings"),
      screen("Reset demo data", "Confirm replacing browser-side demo changes", "admin-11-·-platform-administration--reset-demo-confirmation", "/organizer/admin?page=settings"),
    ],
  },
];

export const roleMeta: Record<
  ProductRole,
  { label: string; description: string; order: number }
> = {
  runner: {
    label: "Runner",
    description: "Discover, evaluate and register for a race without an account.",
    order: 1,
  },
  organizer: {
    label: "Organizer",
    description: "Create, publish and operate an event, then reconcile and get paid.",
    order: 2,
  },
  admin: {
    label: "Admin",
    description: "Moderate events, release payouts and operate the platform.",
    order: 3,
  },
};

export const uxStatusMeta: Record<UxStatus, { label: string; short: string }> = {
  locked: { label: "Locked", short: "UX confirmed; build against it." },
  tentative: { label: "Tentative", short: "Direction is likely; details may move." },
  draft: { label: "Draft", short: "Do not treat as final; ask Joey first." },
  unclassified: { label: "Unclassified", short: "No UX decision has been recorded." },
};

export const buildStatusMeta: Record<BuildStatus, { label: string; short: string }> = {
  done: { label: "Built", short: "A pinned Storybook state exists." },
  partial: { label: "Partial", short: "Some important states are still missing." },
  planned: { label: "Not started", short: "No buildable screen exists yet." },
};

export const verificationMeta: Record<VerificationStatus, { label: string; short: string }> = {
  verified: { label: "Flow verified", short: "The end-to-end UX flow was exercised." },
  "needs-retest": { label: "Needs retest", short: "The flow changed after its last verification." },
  untested: { label: "Not tested", short: "No end-to-end UX verification is recorded." },
};

export const allScreens = journeys.flatMap((journey) =>
  journey.screens.map((item) => ({ ...item, journey })),
);

export const allGaps = journeys.flatMap((journey) =>
  journey.gaps.map((item) => ({ ...item, journey })),
);

export const incompleteJourneys = journeys.filter((journey) => journey.gaps.length > 0);
export const completeJourneys = journeys.filter((journey) => journey.gaps.length === 0);
