# Payout Option C Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add a complete Option C demo for monthly full payouts after per-person platform fees, alongside A/B, with fee carry-forward, organizer statements and event closure.

**Architecture:** Build an independent C transaction ledger, calculator and reducer under `src/lib/payout-scheduled/`, with isolated demo fixtures and browser storage. Integrate a focused C view into the existing Admin Financials chooser and route handling; reuse existing UI patterns without extending the 2,600-line A/B preview into another policy engine.

**Tech Stack:** Existing React 18, TypeScript, Vite, shadcn/ui, Tailwind, react-router-dom, Vitest and Testing Library; no new dependencies.

**Spec:** [2026-10-14-payout-option-c-design.md](../specs/2026-10-14-payout-option-c-design.md)

## Authorization and current state

- Joey asked for an implementation plan on 14 Oct 2026 after reviewing the in-chat C design. Implementation and verification completed in this chat; the execution record below tracks delivery.
- Execution method has not been selected. Recommend inline execution for this connected set of changes; only delegate if the user or an applicable workflow explicitly authorizes it.
- Existing working-tree change: `CLAUDE.md` has the Runlah reference from the prior authorized task. Preserve it; do not discard it or accidentally include it in an unrelated commit.
- Runlah evidence lives at `/home/joey/file/clients/odds/2026-10-05-mytrails-competitor-mystery-shop/runlah-registration-payout-2026-10-14.md`. Use the spec's labelled demo assumptions rather than inventing confirmed competitor terms.

## Global Constraints

- Demo only: C reads/writes its own browser localStorage; no Supabase mutations, bank transfers, email or LINE sends.
- Keep A/B/current behavior and existing A/B localStorage data intact.
- Reuse existing `--mt-*` tokens, Tailwind and shadcn/ui components; no new dependencies or invented visual tokens.
- Back-office and organizer statement copy is English, matching the existing Admin demos.
- C stays under `Experiments (not for build)`; UX status remains Draft until Joey signs off.
- Source evidence remains in the existing Runlah note; spec/plan link to it rather than creating another interview record.
- Monetary calculations use integer satang; display as THB and validate finite safe integers.
- User-facing schedule dates use Asia/Bangkok; persisted timestamps use ISO 8601.
- Plain `npm run build` and `npm run storybook:deploy` overwrite live artifacts; verify in separate output directories.

## Review Focus

1. A cutoff-boundary transaction must enter exactly one cycle, with Thai dates independent of the VPS timezone — Task 1 tests.
2. Empty/fee-only cycles and exact-zero final balances must complete without a fake transfer, while fee debt blocks event closure — Tasks 2/3 tests.
3. A late refund, changed bank account or repeated transfer completion must not produce stale or duplicate payouts — Task 2 tests.
4. Existing A/B saved data, `current` actions and bookmarked cycle queries must keep their behavior when C is selected/reset — Task 4 tests.
5. Reloaded, malformed or stale C storage and unknown deep links must recover visibly instead of silently selecting another policy/event — Tasks 2/4 tests.

## File structure

Create:

- `src/lib/payout-scheduled/types.ts` — exact C interfaces/actions/states.
- `src/lib/payout-scheduled/calculation.ts` — fee/cash ledger calculation and money validation.
- `src/lib/payout-scheduled/schedule.ts` — cutoff and pay-date calculation in Asia/Bangkok.
- `src/lib/payout-scheduled/workflow.ts` — state transitions, immutable snapshots, evidence and closing guards.
- `src/lib/payout-scheduled/storage.ts` — schema-versioned browser persistence and recovery.
- `src/data/scheduledPayoutDemoData.ts` — reviewable transaction-ledger scenarios, default policy and constants.
- `src/views/admin/payout-scheduled/ScheduledPayoutPreview.tsx` — state owner, persona and demo controls.
- `src/views/admin/payout-scheduled/ScheduledPayoutDashboard.tsx` — list, filters, schedule and totals.
- `src/views/admin/payout-scheduled/ScheduledPayoutDetail.tsx` — calculation, approval and transfer interaction.
- `src/views/admin/payout-scheduled/ScheduledOrganizerStatement.tsx` — cycle receipt, history and downloadable statement.
- `src/views/admin/payout-scheduled/ScheduledEventClosing.tsx` — residual settlement and recovery/closure view.
- `src/test/scheduledPayoutCalculation.test.ts`, `src/test/scheduledPayoutWorkflow.test.ts`, `src/test/scheduledPayoutPreview.test.tsx` — financial, workflow, storage and UI tests.
- `src/stories/payout-scheduled.stories.tsx` — pinned experimental C states.

Modify:

- `src/views/admin/AdminFinancials.tsx` — chooser, mode switch and C view dispatch.
- `src/views/AdminDashboard.tsx` — `workflow=scheduled`, separate raw C cycle query and URL updates.
- `src/stories/payout-workflow/PayoutWorkflowOptions.tsx` — three-policy comparison, C link and clear fee differences.
- `src/stories/payout-workflow-options.stories.tsx` — Option C overview export.
- `.storybook/preview.tsx` — experimental sidebar order when needed; preserve provider chain.
- `src/test/adminJourneys.test.tsx`, `src/test/adminPayoutWorkflows.test.tsx`, `src/test/storybook-smoke.test.tsx` — route/chooser and A/B regression coverage.
- `CLAUDE.md`, `src/stories/BuildStatus.mdx` — experimental C documentation and Draft sign-off status.
- `src/stories/product-map/journeyCatalog.ts` only if a documented route/story mapping changes; do not promote statuses or erase existing organizer gaps.

## Task 1: Financial calculator and schedule

**Interfaces:** Create the following contracts in `types.ts`; remaining reducer/state contracts belong to Task 2.

```ts
export type MoneySatang = number;
export type PayDay = 7 | 22;
export interface ScheduledTransaction {
  id: string;
  kind: "sale" | "refund" | "repayment";
  amountSatang: MoneySatang;
  settledAt: string;
  registrationId?: string;
}
export interface ScheduledPolicy {
  payDay: PayDay;
  feePerParticipantSatang: MoneySatang;
  minimumParticipants: number;
  countBasis: "ever-paid";
}
export interface CommittedCycle {
  id: string;
  cutoffAt: string;
  feeDeductedSatang: MoneySatang;
  transferredSatang: MoneySatang;
}
export interface ScheduledCalculation {
  paidParticipants: number;
  salesSatang: MoneySatang;
  refundsSatang: MoneySatang;
  repaymentsSatang: MoneySatang;
  feeDueSatang: MoneySatang;
  feeCollectedSatang: MoneySatang;
  cashBalanceSatang: MoneySatang;
  feeToDeductSatang: MoneySatang;
  feeOutstandingSatang: MoneySatang;
  payoutSatang: MoneySatang;
  recoveryDueSatang: MoneySatang;
}
export interface CalculateScheduledInput {
  policy: ScheduledPolicy;
  cutoffAt: string;
  transactions: ScheduledTransaction[];
  committedCycles: CommittedCycle[];
}
export interface ScheduledWindow {
  cutoffAt: string;
  payoutDate: string;
}
// calculation.ts exports calculateScheduled(input: CalculateScheduledInput): ScheduledCalculation
// schedule.ts exports scheduledWindow(payoutMonth: string, payDay: PayDay): ScheduledWindow
// payoutMonth uses YYYY-MM; payoutDate uses YYYY-MM-DD, displayed as a Thai calendar date.
```

- [x] Write meaningful failing fee/ledger tests using the exported calculator. Minimum table:

```ts
it.each([[10, 750000], [500, 750000], [600, 900000], [1000, 1500000]])(
  "prices %i paid registrations at %i satang", (count, fee) => {
    const result = calculateScheduled({
      policy: { payDay: 7, feePerParticipantSatang: 1500, minimumParticipants: 500, countBasis: "ever-paid" },
      cutoffAt: "2026-09-30T16:59:59.999Z",
      transactions: Array.from({ length: count }, (_, i) => ({
        id: `sale-${i}`, registrationId: `runner-${i}`, kind: "sale" as const,
        amountSatang: 100000, settledAt: "2026-09-01T03:00:00Z",
      })),
      committedCycles: [],
    });
    expect(result.feeDueSatang).toBe(fee);
  }
);
```

- [x] Add assertions for the spec's two-cycle 300→600 example: first payout 29,250,000 satang; second fee deduction 150,000 and payout 29,850,000; the already committed fee never repeats.
- [x] Add fee-shortage tests: receipts 500,000 satang deduct 500,000, payout zero and debt 250,000; after committing that fee-only cycle and receiving 1,000,000 more, deduct 250,000 and pay 750,000.
- [x] Add no-receipts, negative-balance, partial/full repayment, repeated registration ID and duplicate transaction-ID tests. Reject conflicting duplicate IDs rather than summing twice; reject missing sale registration IDs, negative/noninteger/nonfinite/unsafe money and invalid timestamps. Validate aggregate sums too.
- [x] Add schedule tests:

```ts
expect(scheduledWindow("2026-10", 7)).toEqual({ cutoffAt: "2026-09-30T16:59:59.999Z", payoutDate: "2026-10-07" });
expect(scheduledWindow("2026-10", 22)).toEqual({ cutoffAt: "2026-10-15T16:59:59.999Z", payoutDate: "2026-10-22" });
expect(scheduledWindow("2026-03", 7).cutoffAt).toBe("2026-02-28T16:59:59.999Z");
expect(scheduledWindow("2028-03", 7).cutoffAt).toBe("2028-02-29T16:59:59.999Z");
```

- [x] Test sale inclusion at cutoff and exclusion one millisecond later; reject malformed payout months. Build the schedule with explicit UTC construction for Bangkok midnight/23:59:59.999 instead of host-local `new Date(year, month, day)`.
- [x] Run `npm run test -- src/test/scheduledPayoutCalculation.test.ts` and confirm the tests initially fail for missing implementation.
- [x] Implement the spec's calculator. Core arithmetic, after validating/filtering/deduplicating inputs:

```ts
const feeDueSatang = Math.max(paidParticipants, policy.minimumParticipants) * policy.feePerParticipantSatang;
const cashBalanceSatang = salesSatang - refundsSatang + repaymentsSatang - feeCollectedSatang - transferredSatang;
const feeToDeductSatang = Math.min(Math.max(cashBalanceSatang, 0), feeDueSatang - feeCollectedSatang);
const feeOutstandingSatang = feeDueSatang - feeCollectedSatang - feeToDeductSatang;
const payoutSatang = Math.max(cashBalanceSatang - feeToDeductSatang, 0);
const recoveryDueSatang = Math.max(-cashBalanceSatang, 0);
```

- [x] Re-run the focused test and `npm run typecheck`. Commit only Task 1 files with `feat: calculate scheduled payouts and fee carry-forward`.

## Task 2: State machine, fixtures and isolated persistence

**Consumes:** Task 1 interfaces/calculators. **Produces:** C-only demo state, reducer, fixtures and storage APIs.

Add these public contracts to `types.ts`:

```ts
export type ScheduledActor = "operator" | "approver";
export type ScheduledCycleStatus = "open" | "review" | "approval" | "returned" | "ready" | "failed" | "paid" | "fee-only" | "no-payout" | "recovery";
export interface ScheduledSnapshot {
  calculation: ScheduledCalculation;
  sourceTransactionIds: string[];
  bankVersion: number;
  bankAccount: string;
  preparedBy: string;
  preparedAt: string;
}
export interface ScheduledCycle {
  id: string;
  window: ScheduledWindow;
  status: ScheduledCycleStatus;
  snapshot?: ScheduledSnapshot;
  approvedBy?: string;
  returnReason?: string;
  transfer?: { reference: string; confirmedAt: string; evidenceName: string };
  committed?: CommittedCycle;
}
export interface ScheduledEvent {
  id: string;
  name: string;
  organizer: string;
  policy: ScheduledPolicy;
  bankAccount: string;
  bankVersion: number;
  bankVerified: boolean;
  registrationClosed: boolean;
  eventEnded: boolean;
  pendingFinancialItems: number;
  transactions: ScheduledTransaction[];
  cycles: ScheduledCycle[];
  closed: boolean;
  activity: Array<{ at: string; actor: string; message: string }>;
}
export interface ScheduledDemoState {
  version: 1;
  events: ScheduledEvent[];
}
export interface ScheduledCloseEligibility {
  canClose: boolean;
  reasons: string[];
}
export type ScheduledAction =
  | { type: "set-schedule"; payDay: PayDay }
  | { type: "generate-cycle"; cycleId: string; payoutMonth: string }
  | { type: "cutoff"; cycleId: string }
  | { type: "submit"; cycleId: string }
  | { type: "approve"; cycleId: string }
  | { type: "return"; cycleId: string; reason: string }
  | { type: "complete-zero"; cycleId: string }
  | { type: "confirm-transfer"; cycleId: string; reference: string; confirmedAt: string; evidenceName: string }
  | { type: "bank-failed"; cycleId: string; reason: string }
  | { type: "retry"; cycleId: string }
  | { type: "change-bank"; account: string }
  | { type: "verify-bank" }
  | { type: "add-transaction"; transaction: ScheduledTransaction }
  | { type: "set-closing-state"; registrationClosed: boolean; eventEnded: boolean; pendingFinancialItems: number }
  | { type: "close-event" };
// workflow.ts exports reduceScheduledEvent(event: ScheduledEvent, action: ScheduledAction,
//   context: { actor: ScheduledActor; actorId: string; now: string }): ScheduledEvent
// workflow.ts exports scheduledCloseEligibility(event: ScheduledEvent): ScheduledCloseEligibility
// storage.ts exports loadScheduledDemo(): { state: ScheduledDemoState; recovered: boolean }
// storage.ts exports saveScheduledDemo(state: ScheduledDemoState): void
// data/scheduledPayoutDemoData.ts exports scheduledPayoutSeed: ScheduledDemoState
// storage.ts exports SCHEDULED_STORAGE_KEY = "mytrails-payout-scheduled-demo-v1"
```

- [x] Write reducer tests for Operator→submit→Approver→approve→Operator→confirmed transfer. Assert immutable preparation amount/bank, distinct actors, transfer evidence required, financial commitment only after confirmation and duplicate confirmation no-op.
- [x] Add tests for return reason, account change invalidation, retry without double fee deduction, chronological cycles and schedule lock after first generated cycle. A settled post-cutoff refund that makes a ready payout unaffordable returns it to review; a post-cutoff sale does not enlarge it.
- [x] Add zero-cycle tests: independent approval then `complete-zero`; positive fee deduction commits as `fee-only`, otherwise `no-payout`. Neither requires a transfer reference. Fee debt is still outstanding after completing a fee-only cycle.
- [x] Add closing tests: positive residual requires payout; negative residual requires recovery; fees remaining/pending financial items/nonterminal cycles prevent closure; all-zero reconciled ledger can close without transfer; partial repayment remains open.
- [x] Add storage tests for absent JSON, malformed JSON, unsupported version, invalid financial fields and recovery notice. Saving/resetting C must never write/remove `mytrails-payout-workflow-demo-v6`.
- [x] Run `npm run test -- src/test/scheduledPayoutWorkflow.test.ts` to record the expected initial failures.
- [x] Implement reducer guards as a switch over `ScheduledAction`, deriving financial effects from the ledger. Reject unauthorized/invalid transitions with explicit `Error` messages; leave the original event unchanged on failure. Preserve original snapshots for audit when returning/retrying, and use a new snapshot on resubmission. Append actor/time/reason to activity for each successful transition.
- [x] Seed six named scenarios: `c-normal`, `c-fee-shortage`, `c-growth`, `c-refund-recovery`, `c-bank-failure`, `c-zero-close`. Use stable transaction/cycle IDs, clearly fake accounts and a deterministic demo timestamp; no copied real customer data.
- [x] Implement storage with this contract and version validation:

```ts
export const SCHEDULED_STORAGE_KEY = "mytrails-payout-scheduled-demo-v1";
export const saveScheduledDemo = (state: ScheduledDemoState): void => {
  localStorage.setItem(SCHEDULED_STORAGE_KEY, JSON.stringify(state));
};
```

`loadScheduledDemo` parses and validates C state, returns a deep clone of `scheduledPayoutSeed` with `recovered: true` for bad saved data, and reports a visible reset notice through the preview. If writes fail, surface a persistence error and do not claim the action was saved.

- [x] Run both financial/workflow files plus `npm run typecheck`. Commit Task 2 files with `feat: model scheduled payout approval and closing states`.

## Task 3: Interactive C workspace and organizer statements

**Consumes:** C reducer, fixtures, calculator and persistence. **Produces:** self-contained `ScheduledPayoutPreview` with no production-data callbacks.

```ts
export interface ScheduledPayoutPreviewProps {
  initialEventId?: string;
  initialCycleId?: string;
  initialActor?: ScheduledActor;
  initialState?: ScheduledDemoState;
  persist?: boolean;
  onEventChange?: (eventId: string | null, cycleId?: string) => void;
}
// Other C components receive a ScheduledEvent, selected cycle ID and dispatch callback.
// Detail/closing dispatch uses the exact ScheduledAction union from Task 2.
```

- [x] Write `scheduledPayoutPreview.test.tsx` interaction tests directly against the preview, independent of the existing EventsProvider. Example entry assertion:

```tsx
render(<ScheduledPayoutPreview initialEventId="c-normal" persist={false} />);
expect(screen.getByRole("heading", { name: /scheduled full payouts/i })).toBeInTheDocument();
expect(screen.getByText(/inspired by runlah/i)).toBeInTheDocument();
```

- [x] Test the complete positive payout walkthrough, missing proof disabled state, actor switch, fee-only statement, recovery partial repayment and zero-balance closure. Assertions target user-visible amounts/status/outcomes, not DOM layout.
- [x] Run `npm run test -- src/test/scheduledPayoutPreview.test.tsx` and confirm initial missing-component failures.
- [x] Implement the workspace with existing `Card`, `Badge`, `Button`, `Tabs`, `Dialog`, `Input`, `Select` and table/mobile-card patterns. Use explicit labels: “Fee outstanding”, “Fee deducted this cycle”, “Scheduled payout”, “Cycle completed — no transfer”, “Event account closed”.
- [x] Implement assumption/source panel, schedule selection and locked schedule explanation. Show cycle period, cutoff/pay dates, settled totals, cumulative fee basis, deductions and carry-forward. No reserve slider or advance-cap meter belongs in C.
- [x] Implement separate operator/approver actions, confirmation dialogs, error feedback and labelled demo controls. Positive transfers require reference/confirmed time/evidence; zero-cycle completion uses its own confirmation instead of a dummy transfer form.
- [x] Build statements from committed cycle snapshot/transfer records, not current mutable event totals. Include original amount/account even after later refunds. Provide an in-browser CSV/text download; selecting a file keeps only the filename for demo evidence, with no upload/network call.
- [x] Implement explicit event closing/recovery panels from `scheduledCloseEligibility`; list concrete blockers and next actions. Unknown deep-linked event/cycle shows a return-to-list action and retains the requested ID in its explanatory copy.
- [x] Re-run all three C test files and `npm run typecheck`. Commit with `feat: add scheduled payout workspace and organizer statements`.

## Task 4: Chooser, URL routing and A/B isolation

**Consumes:** `ScheduledPayoutPreviewProps`. **Produces:** three-option Financials with working C deep links.

- [x] Add failing tests to `adminJourneys.test.tsx` for opening C from the chooser, reloading a C event/cycle link, switching from C to B and clearing stale C query params, and recoverable unknown C IDs. Use the established `MemoryRouter` + `EventsProvider` + `LocationProbe` wrapper.
- [x] Add a regression to `adminPayoutWorkflows.test.tsx`: exercise/reset C and confirm an existing serialized A/B storage value is identical afterward; spy on `onMarkPaid` and assert zero calls from all C actions. Preserve the existing confirmation when entering `current`.
- [x] Extend the accepted query workflow without changing the A/B mode union:

```ts
// AdminFinancials.tsx
export type AdminPayoutWorkflow = PayoutWorkflowMode | "scheduled" | "current" | "select";
// AdminDashboard.tsx: accepted query predicate
const isPayoutWorkflow = (workflow: string | null): workflow is AdminPayoutWorkflow =>
  workflow === "after-event" || workflow === "monthly" || workflow === "scheduled" || workflow === "current";
```

- [x] Add `initialScheduledCycleId?: string` and `onScheduledEventChange?: (eventId: string | null, cycleId?: string) => void` to `AdminFinancialsProps`. Pass the raw `searchParams.get("cycle")` to C; keep the existing `MonthlyView` mapping and callback for B. C callback writes its cycle ID directly. Existing policy switching already clears `event`/`cycle`; retain that behavior.
- [x] Add a C choice using existing typography/icon/tokens, change the desktop chooser to `lg:grid-cols-3`, and update A/B-only chooser text to explain A/B/C fee and payout differences. Wire explicit dispatch:

```tsx
{workflow === "scheduled" ? (
  <ScheduledPayoutPreview
    initialEventId={initialPayoutEventId}
    initialCycleId={initialScheduledCycleId}
    onEventChange={onScheduledEventChange}
  />
) : workflow === "current" ? (
  <LiveFinancials events={events} organizers={organizers} settings={settings}
    onMarkPaid={onMarkPaid} initialTab={initialTab}
    initialConfirmEventId={initialConfirmEventId} />
) : (
  <PayoutWorkflowPreview key={workflow} mode={workflow}
    initialEventId={initialPayoutEventId} initialCycle={initialPayoutCycle}
    onEventChange={onPayoutEventChange} />
)}
```

`LiveFinancials` is the existing data-backed component in this file. Preserve its existing props and behavior without extracting or rewriting it merely for C.

- [x] Run `npm run test -- src/test/adminJourneys.test.tsx src/test/adminPayoutWorkflows.test.tsx src/test/scheduledPayoutPreview.test.tsx` and `npm run typecheck`. Commit with `feat: integrate payout option C into admin financials`.

## Task 5: PO comparison, pinned stories and project references

**Consumes:** C view/fixtures. **Produces:** reviewable C experiments and accurate A/B/C comparison without claiming UX sign-off.

- [x] Add `OptionCScheduled` to `payout-workflow-options.stories.tsx`, rendering `ScheduledPayoutPreview` with `persist={false}` and a fresh deep clone of the seed. Add C links and comparison rows to `PayoutWorkflowOptions.tsx`: fee basis, cutoff/pay dates, reserve, cap and final reconciliation. Existing A/B narrative must identify itself as an earlier recommendation, not imply Joey has approved A as default or ruled out C.
- [x] Create `payout-scheduled.stories.tsx` with named pinned stories `CycleReview`, `AwaitingApproval`, `ReadyToTransfer`, `FeeOnlyCompleted`, `AdditionalParticipants`, `TransferFailed`, `RecoveryPartial`, `OrganizerStatement`, `ZeroBalanceClosure`. Each story is deterministic and uses `persist={false}`; no state contamination through storage between stories.
- [x] Extend existing portable-story tests with these C stories. Explicit assertion:

```tsx
const stories = composeStories(scheduledStories);
for (const Story of Object.values(stories)) {
  const { unmount } = render(<Story />);
  expect(document.body.textContent).not.toBe("");
  unmount();
}
```

Use the existing global decorators. Ensure the C smoke run cannot touch A/B persistence or live callbacks.

- [x] Update experimental sidebar ordering if required. Update `CLAUDE.md` with the C route, storage key, source note and demo assumptions. Add a Draft experimental entry in `BuildStatus.mdx`; do not promote Journey 8/10 or remove their existing gaps. Keep product-map route/story references aligned if edited.
- [x] Run `npm run test -- src/test/storybook-smoke.test.tsx src/test/adminJourneys.test.tsx` and `npm run typecheck`. Commit with `docs: add option C review stories and payout comparison`.

## Task 6: Whole-change verification and review handoff

- [x] Inspect the entire diff, including mathematical fixtures and route types, against every spec scenario. Run `git diff --check`; check only intended files are included and preserve the pre-existing Runlah reference.
- [x] Run the required regression suite once after final changes: `npm run test` and `npm run typecheck`. Record actual results; do not describe pre-existing failures as passing checks.
- [x] Build the app in an isolated folder with `VITE_DATA_SOURCE=mock npx vite build --outDir /tmp/mytrails-option-c-app-check`. Build the catalog with `npm run build-storybook -- --output-dir /tmp/mytrails-option-c-storybook-check`. Neither command targets live `dist/` or `storybook-dist/`.
- [x] Serve the isolated app/catalog on temporary localhost ports. Use the available Playwright/browser runtime to review chooser, every main scenario, statement and closing at 1440×900 and 390×844. Save screenshots under `/home/joey/screenshots/`; inspect console errors, cutoff/fee totals, keyboard labels and mobile overflow.
- [x] Walk C's positive payout, fee shortage, 500→600 threshold, no-payout, bank retry, partial recovery and zero-final closing. Verify A/B still open and their history remains after C reset. Verify `current` still requires its live-data confirmation.
- [x] Review diffs with a fresh reviewer only if delegation is authorized; otherwise perform a complete independent pass locally. Report implementation evidence, remaining policy assumptions and review links. An independent review is not a substitute for the financial/UI checks above.
- [x] Update this plan's checkboxes and record check results. No publication, database changes or notification sends occur as part of this planning turn. Live publication after execution uses the user's instruction and the project's Supabase-mode deploy workflow, with separately staged app/catalog artifacts.

## Completion criteria

- All six named fixtures can reach their specified outcomes, including closing without a final transfer.
- Fee minimum is correct; additional fees and carry-forward are never double counted.
- Zero/failed/unapproved cycles cannot fabricate paid money; committed cycles remain immutable.
- C event/cycle bookmarks survive reload and policy switching preserves A/B/current behavior.
- Source/assumption distinction, Draft status and browser-only persistence are visible and documented.
- Actual required test/typecheck/build/browser results are recorded at execution time; this planning file alone makes no claim that implementation tests pass.

## Execution record — 14 Oct 2026

- Independent review identified five important issues; all were reproduced by failing tests and fixed: late-refund resubmission, historical recovery snapshots, frozen statement source rows, chronological approval/transfer, and strict saved calendar/order validation.
- The next-payout-date and cycle-only unknown-query findings were treated as required spec coverage and fixed in the same pass.
- Added a schedule-setup scenario, an explicit demo clock, and incoming organizer fee payments for closing below-minimum events; these are documented demo controls/assumptions.
- Full regression: `npm run test -- --maxWorkers=1 --no-file-parallelism --testTimeout=30000` — **24 files, 214 tests passed**, exit 0. Earlier overlapping verification runs timed out under host CPU load; the final serialized run completed normally.
- `npm run typecheck` passed. Isolated mock app build, Supabase-mode delivery build, and Storybook builds passed.
- Browser review at 1440×900 and 390×844: chooser, confirmed transfer/statement, 22nd schedule, all C financial scenarios and A/B navigation passed; no page errors or horizontal overflow. Evidence: `/home/joey/screenshots/mytrails-option-c-{chooser,detail,statement,mobile}.png`.
- C remains Draft and browser-only; no database migration, real payout, email or LINE send occurred.
- Ruling: Keep the existing A/B monthly layout unchanged; only the three-model chooser/comparison uses three columns.
- Delivery is a staged update to the existing app/catalog as part of Joey's approved implementation request, preserving Supabase mode and providing rollback artifacts.

## Published result

- App: https://mytrails.theingress.co/organizer/admin?page=financials&workflow=scheduled
- PO catalog: https://mytrails.theingress.co/journey/?path=/story/experiments-not-for-build-payout-workflow-options--option-c-scheduled
- Rollback: `/home/joey/backups/mytrails-option-c-20261014T154242Z`
- Live verification: exact app-shell bytes match the staged Supabase-mode build; catalog has 11 C entries. Browser-rendered live C had no page errors, write requests or horizontal overflow.
- Last change after functional verification only clarified the label “Organizer payments recorded”; delivery builds include that copy change.
