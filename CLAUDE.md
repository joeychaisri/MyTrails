# MyTrails — CLAUDE.md

Trail running event platform for Thailand. Two distinct sides: **Organizer** (event management portal) and **Runner** (public-facing discovery & registration).

## Working Style — IMPORTANT (read first)

**Joey is the UX/designer for this project.** Treat this codebase like a **Figma prototype**, not a production app: data is **mock** (seeded into an in-browser store — see "Data & the shared store"), existing to demonstrate flows, layout, and look-and-feel. There's no backend; "payment/payout" are simulated. Don't worry about real backend correctness or data integrity unless explicitly asked — the priority is **UX, layout, and design fidelity**.

### Design System discipline (take this VERY seriously)

- Whenever Joey asks for **any** new design or UI change, follow the **existing Design System strictly** — colors, spacing, typography, `--mt-*` tokens, shadcn primitives, and existing component patterns. Match what already exists; **do not improvise, invent new styles, or introduce new colors/values.**
- **If you are unsure about ANYTHING** — a color, a token, spacing, which component to reuse, or any Design System decision — **STOP and ask Joey BEFORE implementing.** Never guess. Asking first is always preferred over building something off-system.

## Commands

```bash
npm run dev      # local dev server → https://localhost:8080 (NOT proxied to the domain anymore)
npm run build    # production build → dist/  ← THIS is what mytrails.theingress.co serves
# deploy = VITE_DATA_SOURCE=supabase npm run build  ← LIVE SITE RUNS SUPABASE since 2026-07-12 (plain build = mock mode)
npm run test     # vitest unit tests
npm run typecheck # type check only (tsc -p tsconfig.app.json --noEmit — plain `npx tsc --noEmit` checks NOTHING because root tsconfig has files:[])
npm run storybook        # dev hand-off catalog (Storybook) → http://localhost:6006
npm run storybook:deploy # static build → storybook-dist/ for the live catalog at /journey/
```

Caddy serves `mytrails.theingress.co` from `dist/` (static SPA, `try_files → /index.html`).

⚠️ **`npm run build` overwrites `dist/` in place — that's the live production site, not a scratch artifact.** Never run a plain build just to eyeball a change in a browser (it also silently drops to mock mode, wiping the "supabase" data source the live site needs). For local verification, build to a throwaway folder instead: `npx vite build --outDir /tmp/some-dir` (add `VITE_DATA_SOURCE=supabase` only if you specifically need to test against real data), serve that folder separately, and only run the real `VITE_DATA_SOURCE=supabase npm run build` into `dist/` when you actually intend to deploy.

## Developer Hand-off Catalog (Storybook)

`mytrails.theingress.co/journey` serves a **Storybook** catalog (migrated from Ladle):
every user journey as a sidebar group of isolated, pinned-state screens — the hand-off
artifact for developers and the PO. The structure is a **13-journey map** in 4 acts
(Runner 1-3, Organizer O1–O7 — regrouped by organizer goal on 29 Oct 2026, catalog
ids 4/12/13/5/6/7/8 with display `label` "O1".."O7" — Admin 9-11, plus
Design System / System / Experiments) — documented on the catalog's own **Journey Map**
docs page (`src/stories/JourneyMap.mdx`). The **Design System** group
(`src/stories/design-system/`) documents the real tokens from `src/index.css` (MDX
pages: Colors / Typography / Surfaces) and the core primitives as CSF3 stories with
`tags: ['autodocs']` + Controls — extend it there, never invent values in stories. Stories live in `src/stories/*.stories.tsx`;
global provider decorator (QueryClient → Tooltip → Auth → **Events** → Language →
MemoryRouter) + sidebar order in `.storybook/preview.tsx` (`decorators` +
`options.storySort` — update BOTH when adding a journey); framework config in
`.storybook/main.ts` (`@storybook/react-vite`, addons: a11y, docs, mcp — **no**
vitest/chromatic addons: the browser-test runner needs Chromium system libs the VPS
doesn't have).

- It is a **separate static build**, not an app route. Caddy serves `storybook-dist/` under
  `/journey/` (`handle_path /journey/*` in the Caddyfile, plus `redir /journey → /journey/`
  so the no-trailing-slash URL doesn't fall through to the SPA and 404); normal app URLs are untouched.
- **After editing stories, rebuild**: `npm run storybook:deploy` (regenerates `storybook-dist/`, gitignored). Caddy serves the `.html`/`.json` entry files with `Cache-Control: no-cache` (they are NOT content-hashed) so a redeploy shows up on refresh — else browsers cache a stale `index.json` and the sidebar/new pages won't appear.
- Screens are pinned via **optional `initial*` props** on stateful views (e.g. RunnerLandingPage
  `initialView`, DashboardView `initialTab`, EventWizard `initialStep`/`initialScenario`); every
  such prop defaults to current behavior, so the app (which renders prop-less) is unchanged.
  Pages that read the URL (EventManagerHub, AdminEventReview, PublicEventPage, wizard edit
  mode) are pinned with `<Routes location="...">` instead — never nest a second Router.
- Stories render-tested in jsdom via portable stories (`src/test/storybook-smoke.test.tsx`);
  portal-only stories (bare dialogs) must assert on `document.body`, not the container.
- **Build Status page** (`src/stories/BuildStatus.mdx`, first in the sidebar) is the
  dev-facing sign-off board: per-journey 🟢 Locked / 🟡 Tentative / 🔴 Draft + last-updated.
  Joey owns the status values — update this page whenever a UI gets confirmed/changed.
- **Product Map** (`src/stories/product-map/`, second in the sidebar) is the screen-level
  inventory: cross-role hand-offs, role sitemaps, routes, pinned stories, UX/build/
  verification status and direct links. Keep `journeyCatalog.ts` in sync whenever a
  route, pinned story or status changes; never promote UX status without Joey's sign-off.
- **Journey Gaps** (`src/stories/product-map/JourneyGaps.mdx`) is the mockup-completeness
  backlog, derived from each journey's `gaps` in `journeyCatalog.ts`. Add a gap whenever
  an action dead-ends or a required state/outcome is missing; remove it only after that
  mockup is reviewable. This is separate from Joey's UX status and flow verification.
  It is intentionally tagged `unlisted`: keep it out of the public sidebar and do not
  link it from public catalog pages; Joey opens `/journey/gaps`, a Caddy redirect to the
  unlisted Storybook docs URL.
- **Payout Workflow Options** (`src/stories/payout-workflow-options.stories.tsx`) is a
  PO decision aid under `Experiments (not for build)`: Option A is one final payout
  after the event and hold period; Option B is monthly advances with a reserve and a
  final post-event true-up. Keep both out of the committed Journey 10 product flow
  until the PO selects a policy. Share the decision overview through the short Caddy
  redirect `/journey/payout-options`.
- **Admin Financials payout preview** lives inside the real Admin shell at
  `/organizer/admin?page=financials`. With no `workflow` query it opens an A/B
  model-selection gateway. The `after-event` and `monthly` views are complete
  interactive mock operations built from `src/data/payoutDemoData.ts`; their state
  persists only in browser localStorage under `mytrails-payout-workflow-demo-v6`
  and can be reset in the UI. `current` is the existing data-backed UI and the
  only view that can record a real payout. A selected view is shareable with
  `&workflow=after-event|monthly|current`; payout records can also be linked with
  `&event=<demo-id>&cycle=jul-2026|aug-2026|sep-2026|final`. Moving from a mock
  workflow into `current` requires a live-data confirmation. Option A also has a
  demo-only Finance Operator / Finance Approver persona switch, locked approval
  snapshots, send-back, approval invalidation, bank-failure retry, and audit states.
  Option B applies the same controls independently to each monthly cutoff and the final
  true-up, including transfer evidence, organizer statements, and overpayment recovery;
  external events such as hold or cycle-cutoff completion remain explicitly separated
  as demo controls.
- **Option C scheduled payout preview** uses `workflow=scheduled&event=<c-event-id>&cycle=<c-cycle-id>`, a separate `src/lib/payout-scheduled/` ledger and `src/views/admin/payout-scheduled/` UI. Browser state is isolated under `mytrails-payout-scheduled-demo-v1`; resets preserve A/B data. Fee is ฿15 per ever-paid registration, minimum 500; fee carry-forward, counting basis, month-end/holiday treatment and refund recovery are labelled demo assumptions from the Runlah interview, not confirmed competitor rules. Cycle receipts use immutable snapshots; post-cutoff refunds can reduce an untransferred payout through a disclosed adjustment. Zero-payout and recovery cycles have explicit completion/closing paths. Storybook pins C states under `Experiments (not for build)/Option C · Scheduled Payouts`.
- MDX docs pages: use **HTML `<table>`**, not GFM markdown tables (Storybook MDX won't render pipe tables).

## Route Structure

| Path | Side | Component |
|------|------|-----------|
| `/` | Runner | `RunnerLandingPage` — platform home, browse events |
| `/events/pong-yaeng-trail-2026` | Runner | `PongYaengTrailPage` — PYT 2026 event landing |
| `/events/:id/preview` | Runner | `PublicEventPage` — generic event preview |
| `/events/:id/register` | Runner | `RegisterFlow` — Direction-2 registration (form → mock payment → `MT-XXXXXX` code) |
| `/registration/lookup` | Runner | `LookupPage` — guest lookup by email + code |
| `/pdpa` | Runner | `PdpaPage` — PDPA consent notice (TH+EN) |
| `/organizer/login` | Organizer | `AuthView` |
| `/organizer/dashboard` | Organizer | `DashboardView` |
| `/organizer/events/new` | Organizer | `EventWizard` |
| `/organizer/events/:id/edit` | Organizer | `EventWizard` |
| `/organizer/events/:id/:section` | Organizer | `EventManagerHub` |
| `/organizer/admin?page=overview|approvals|financials|users|settings` | Admin | `AdminDashboard` deep links to each admin section |
| `/organizer/admin/review/:id` | Admin | `AdminEventReview` — full-page event review before approve / request-changes |
| `/board`, `/board/:id` | Internal | `BoardListView` / `BoardThreadView` — dev↔UX support board (see below) |
| `/login`, `/dashboard` etc. | — | Legacy redirects → `/organizer/*` |

## Support board (`/board`) — internal dev↔UX tool ⭐

Public, **no auth**, English copy — devs raise UI/UX questions as threads and Joey
answers. Replaces scattered Discord chat; linked from the Storybook Build Status page.
Unlike the rest of the app it talks to **real Supabase in every mode** (own tables,
outside `EventsContext`): `support_tickets` + `support_ticket_messages`, anon
read/insert with status-only update. Code in `src/lib/board/` (types + `STATUS_META`,
localStorage identity, `boardApi`), `src/components/board/`, `src/views/board/`.
Statuses: asked_ux → in_progress → waiting_po → answered → closed. There is no edit or
delete — removing a message means going into the DB.

**LINE notifier** — `board-notify.timer` (systemd, every 15 min) runs
`scripts/board-notify.ts` under `node --experimental-strip-types`: it polls
`support_ticket_messages` for rows newer than the checkpoint in
`data/board-notify-state.json` (gitignored), pushes one grouped digest to Joey's LINE,
then advances the checkpoint — **in that order**, so a failed push is retried instead
of lost. Creating a topic also inserts its first message, so polling that one table
catches both new topics and replies. Formatting lives in `src/lib/board/notify.ts`
(pure, unit-tested); the script is only I/O. Creds: `MYTRAILS_SUPABASE_URL` +
`MYTRAILS_SUPABASE_ANON_KEY` from `~/.env.secrets`, LINE token from `~/.hermes/.env`.
Missing state file = first run: it sets the checkpoint to *now* and sends nothing.
Design: `docs/superpowers/specs/2026-08-11-board-line-notify-design.md`.

Gotcha: `notify.ts` and the script import with explicit **`.ts` extensions** and
`import type` — Node's type stripping resolves like Node, not like a bundler. Don't
"tidy" those extensions away or the timer breaks (tests and `tsc` keep passing).

## Src Layout

```
src/
├── hooks/data/             # data-layer seam: useEvents/useEvent/useAdminData return {data,isLoading,error} — now READ from the EventsProvider store (was static mock)
├── contexts/
│   ├── AuthContext.tsx     # role + organizerId (mock login)
│   └── EventsContext.tsx   # ⭐ shared writable store (events/organizers/settings) + eventFinance/eventCommissionAmount + all flow mutations
├── views/
│   ├── organizer/
│   │   AuthView.tsx
│   │   DashboardView.tsx
│   │   EventWizard.tsx      # 5 steps: Event Info → Race Config → Tickets → Publishing → Review & Commission
│   │   EventManagerHub.tsx   # thin orchestrator (~300 lines); sections in event-manager/
│   │   PublicEventPage.tsx
│   │   event-manager/        # OrdersSection, ParticipantsSection, BibSection, PromotionsSection, Overview*Section, orderConstants
│   ├── admin/               # AdminOverview, AdminEventApprovals, AdminEventReview, AdminFinancials, AdminUserManagement, AdminSettings
│   ├── OrderTwoView.tsx      # Direction-2 order-flow reference (ADOPTED — RegisterFlow was built from it; Direction 3 deleted)
│   └── runner/
│       ├── RunnerLandingPage.tsx     # platform home — reads the store via useRunnerEvents()
│       ├── RunnerComponents.tsx      # Button, Logo, I, IconDisc, ProgressBar
│       ├── runnerEvents.ts           # RunnerEvent adapter: store live events → landing/calendar cards
│       ├── register/                 # RegisterFlow + steps, LookupPage, PdpaPage (Journey 3)
│       └── pyt-landing/
│           ├── PongYaengTrailPage.tsx
│           ├── hero-styles.css
│           ├── landing-styles.css
│           └── design-system/colors_and_type.css
├── components/ui/          # shadcn/ui primitives
├── data/mockData.ts        # Event/Category/Ticket + Registration/RunnerInfo types + seed events (org1) + makeCategory factory
├── data/adminMockData.ts   # Tier/AdminOrganizer/PlatformSettings + seed organizers & other-org events
├── lib/                    # refundPolicy, distanceChangePolicy, eventPhase (all unit-tested)
├── lib/payments/           # PaymentProvider seam: stripeMock (test-card semantics: 4242… ok, …0002 declined, …9995 insufficient), promptpayMock (QR payload + slip). Real Stripe later = stripeReal.ts implementing the same interface
└── index.css               # Tailwind + --mt-* design token aliases
```

## Styling

- **Organizer side** — Tailwind CSS + shadcn/ui
- **Runner side** — inline styles + custom CSS (`--mt-*` tokens) to match the Claude Design prototype pixel-for-pixel. Tokens are aliased in `src/index.css`.
- CSS variables (`--mt-brand`, `--mt-fg`, etc.) mirror the existing shadcn `--primary`, `--foreground` etc. — same values, different names.

## i18n (TH/EN)

Runner side has a lightweight bilingual layer (mockup-grade, no external lib): `src/views/runner/i18n.tsx` — `LanguageProvider` + `useLang()` → `{ lang, locale, setLang, t }`, backed by `en`/`th` dictionaries. The "EN | ไทย" toggle lives in the landing TopNav; choice persists to localStorage. Any component calling `useLang()` must render inside `<LanguageProvider>` (the landing page wraps its tree).

**Best practice when adding/editing runner UI:**
- Never hardcode user-facing text — add the key to **both** `en` and `th`, render via `t('section.key')`.
- Interpolate: `t('key', { name })` ↔ `"…{name}…"`. For counts add `key_one`/`key_other` and call `t('key', { count })`.
- Don't translate proper nouns (event titles, provinces) — they come from data.
- Dates/months via `Intl.DateTimeFormat(locale, …)`, not hardcoded strings. Keep the year Gregorian (append the number yourself) so `th-TH` doesn't flip to the Buddhist era.

Scope today: landing page + Calendar. Same pattern extends to other pages, and is swappable for react-i18next later since everything already goes through `t()`.

## Auth (Mock)

| Email | Password | Role |
|-------|----------|------|
| any | any | Organizer |
| `admin@mytrails.com` | any | Admin |

`AuthContext` stores `role` + `organizerId` in `localStorage` (mock). Login is decided by the email only (see table). Any non-admin login maps to the demo organizer **org1** (Trail Events Co.).

## Backend (Supabase) — behind a flag ⭐

`VITE_DATA_SOURCE=mock|supabase` (src/lib/dataSource.ts, default mock for dev/tests/storybook; **the LIVE site is built with supabase since 2026-07-12** — deploy with `VITE_DATA_SOURCE=supabase npm run build`). Supabase project `mytrails` (dtmaoyuodcmnefdutipn,
ap-southeast-1): Postgres schema mirroring the store 1:1, registration flow enforced
server-side via RPCs (create/confirm/verify_slip/lookup — capacity, sale windows,
duplicates, 15-min holds), RLS (anon = live events only; organizer = own tree via
auth.uid(); admin = jwt app_metadata.role), Storage buckets covers/slips.
- Env: `.env.local` (gitignored) has VITE_SUPABASE_URL/_ANON_KEY; service_role +
  demo passwords (admin@mytrails.com, somchai@trailevents.co.th) in `~/.env.secrets`.
- Seed/reset DB: `set -a; source ~/.env.secrets; set +a; npx tsx scripts/seed-supabase.ts`
- Server-side time logic: pg_cron in the DB runs tick_scheduled_events (*/5 min, scheduled→live at publishAt) + tick_payouts (daily). VPS cron 02:40 UTC runs ~/scripts/mytrails-ops.sh (backups, keep 7). Storybook + vitest pinned to mock.
- Adapter internals: src/lib/supabaseAdapter.ts; EventsContext/AuthContext branch on
  dataSource at the edges only. `hydrated` flag on the store distinguishes loading vs
  not-found for deep links (async hydration).

## Data & the shared store ⭐

Data is still mock (this is a prototype), but it now lives in a **single writable store** — `src/contexts/EventsContext.tsx` (`EventsProvider`), backed by `localStorage` (key `mt_store_vN`). All three sides read/write the same store, so an organizer action reflects on the admin side and vice-versa.

- **Reads:** `hooks/data/*` (`useEvents`, `useEvent`, `useAdminData`) now read from the store; components can also call `useEventsStore()` directly for mutations.
- **Seed:** `mockData.ts` (org1 events) + `adminMockData.ts` (other organizers, platform settings incl. the service fee + commission brackets). The store seeds from these on first load.
- **Bump `STORAGE_KEY`** in EventsContext whenever you change the seed shape/values, or browsers keep stale data. There's also a **"Reset demo data"** button in Admin → Settings.
- Business logic in `src/lib/` (refund/distance policies) is unit-tested. Tests live in `src/test/` (store transitions, commission math, flow coverage, review page).

## Event lifecycle & flow (the approval flow)

`EventStatus` (in `mockData.ts`) — **5 states**:

```
draft → pending_review → (admin approves) ─┬→ live         (publishMode: 'asap')
                                           └→ scheduled → live (auto-promote at publishAt)
        pending_review → (reject) → rejected → organizer edits → pending_review
        scheduled/live → (organizer edits) → pending_review   (re-approval required)
```

- **Admin does NOT manually publish.** On approve, the organizer's publish choice decides go-live: ASAP → `live`; scheduled → `scheduled`, then the store auto-promotes to `live` at `publishAt` (checked on load + interval — no real cron).
- **No cancellation flow.** Organizers cannot cancel a published event. Admin's **Force Unpublish** (`live`/`scheduled` → `draft`) is the only takedown.
- **Rejection reason** is shown to the organizer only in the edit wizard (not on the dashboard card); an **Action Needed** dashboard tab surfaces rejected events.

## Runner registration (Journey 3)

`RegisterFlow` (`/events/:id/register`, built from the adopted OrderTwoView direction):
runner form (full RunnerInfo incl. PDPA consent; 18+ enforced for categories ≥50K) →
payment (Card via `stripeMock` — decline keeps the form retryable — or PromptPay QR +
slip upload) → confirmation code `MT-XXXXXX`. Store side (`EventsContext`):
`createRegistration` re-checks capacity + `ticketWindowState` and holds a seat for
15 min (`expireStaleRegistrations` releases it); card confirm increments `sold`
immediately; PromptPay lands in `awaiting_verification` until the organizer's
**Slip verification queue** (Orders section) approves/rejects (`verifySlip`).
Confirmed runners appear in Participants (CSV export available). Guest model — no
runner login; lookup by email + code at `/registration/lookup`.

## Platform charges (2 parts) ⭐

`eventFinance()` / `eventCommissionAmount()` / `eventServiceFee()` / `resolveBracket()` live in `EventsContext.tsx`. **Account Tiers were removed 2026-08-26** — an organizer's account no longer affects what it is charged.

1. **Service fee** — a flat THB amount every event pays regardless of size (`settings.serviceFee`, default ฿1,500). Same for an event with 1 runner as one with 5,000.
2. **Event commission** — by registration count, priced from a **bracket scale** (`settings.commissionBrackets`, CRUD in Admin → Settings). Seed scale: `≥0` → ฿1,000 flat · `≥300` → 8% · `≥1000` → 6%. The bracket the final count lands in prices the **whole event** — it is NOT progressive/tax-style. `deleteBracket` is a no-op on the last bracket (the scale must stay priceable).

Admin can override **both** per event in the review page (`serviceFeeOverride`, `eventCommissionOverride`); unset means follow the platform setting. Total = service fee + event commission, deducted at payout. The **wizard estimates** on planned capacity; the **payout** (Admin → Financials queue) computes on **actual `sold`**. Payout lifecycle: `held` → `payable` → `paid`.

Both settings live in the single `platform_settings` row (`service_fee`, `commission_brackets` jsonb), so every settings edit pushes the whole object.

## PO meeting log

See [บันทึกการคุยกับ PO](docs/po-meetings/README.md) for dated meeting notes, original sources, and follow-up questions.

## Competitor research — registration fees & organizer payouts

- **Runlah interview notes (14 Oct 2026):** `/home/joey/file/clients/odds/2026-10-05-mytrails-competitor-mystery-shop/runlah-registration-payout-2026-10-14.md` — Joey's account of his conversation with Runlah, saved as a separate reference. Read this file before comparing payout policies or answering how Runlah pays organizers.
- Reported terms: ฿15 per person with a **500-person minimum, not a cap**; monthly payout on the agreed 7th or 22nd, with registration-service fees deducted from the first payout. The note preserves the reported cutoff dates and separates unconfirmed details from reported terms.
- Fee carry-forward when the first payout is insufficient is **Joey's assumption, not a confirmed Runlah policy**. Handling later registrations, refunds, calendar exceptions and final settlement also needs follow-up. These notes do not approve changes to MyTrails' fee model or payout workflow.
- **Option C planning (14 Oct 2026):** [design and demo assumptions](docs/superpowers/specs/2026-10-14-payout-option-c-design.md) + [implementation plan](docs/superpowers/plans/2026-10-14-payout-option-c.md). Joey requested a plan to add a separate scheduled-full-payout demo alongside A/B. C is implemented as a browser-only Draft experiment; UX sign-off and a production payout-policy decision remain pending. Read both documents before executing; the plan includes source-evidence limits, fee carry-forward, zero-payout cycles and event closure.

## Adding a New Event Page

1. Create `src/views/runner/<event-slug>/` folder
2. Add `<EventName>Page.tsx` + CSS files (copy pyt-landing as template)
3. Add route in `src/App.tsx`: `<Route path="/events/<slug>" element={<EventNamePage />} />`

## Option C deployment — 14 Oct 2026

The Draft C experiment is published in Admin Financials (`/organizer/admin?page=financials&workflow=scheduled`) and the Storybook decision pack (`/journey/?path=/story/experiments-not-for-build-payout-workflow-options--option-c-scheduled`). The live app remains built with `VITE_DATA_SOURCE=supabase`; C itself only uses its isolated browser demo ledger.

Verification: 214 tests passed, typecheck passed, desktop/mobile walkthrough passed, and live catalog C rendering had no page errors, write requests or horizontal overflow. App/catalog directories were exchanged atomically; prior hashed assets are retained for existing tabs. Rollback artifacts and source-doc backups: `/home/joey/backups/mytrails-option-c-20261014T154242Z` (`deployment.json`, `dist-before/`, `storybook-dist-before/`, `source-before/`). No database migration or real payout was performed.

## Client-facing Option C walkthrough — 20 Oct 2026

`https://joey.theingress.co/mytrails-payout/` is a separate static Thai walkthrough for prospective organizer clients. Source, screenshot-capture script, and deployment notes are in `/home/joey/mytrails-payout-tour/README.md`; Caddy serves only its versioned `public` release. The 10-step tour uses synthetic pinned Storybook screenshots. It distinguishes existing organizer prototype screens from the browser-only Option C finance experiment and labels Runlah interview terms versus unconfirmed demo assumptions. It does not activate payouts or change this app, Supabase, Storybook, or the payout policy. Keep those labels intact when editing the tour.

## Monthly payouts — default Admin Financials (29 Oct 2026)

Joey's client chose the scheduled-payout model (formerly "Option C") as the main model. `/organizer/admin?page=financials` now opens **Payouts** (`src/views/admin/payouts/`): Payout Queue (holding-account card per payout run, bulk approve, bank file, record transfers), Payout Cycle detail (`&view=/event/<id>/<cycle>`), Exceptions, Statements (Thai ⓘ row help), Event Closing, plus a Status guide sheet. Navigation lives in the `view` query param; the sidebar shows the four sub-pages under Financials.

- **Admin scope only, mock data:** the payout ledger is browser-only (`localStorage` key `mytrails-payouts-v1`, seed `payouts/seed.ts`, fixed demo date 7 Nov 2026) and does not read or write Supabase. Organizer/Runner sides and the fee model elsewhere (service fee + commission brackets in Wizard/Settings) are unchanged for now.
- **Policy shown:** fixed payout day 7th (cutoff month-end) or 22nd (cutoff 15th), no weekend/holiday shift; ฿15 per paid runner, minimum 500, unpaid fee carries forward; gateway fee 3.65% (illustrative) shown as the organizer's cost; one admin approves and records (`reduceScheduledEvent(..., { singleAdmin: true })`).
- **Previous models** (A/B chooser, Option C draft, current data-backed payouts) stay reachable via `?page=financials&workflow=legacy` or the "Previous payout models" button.
- Standalone client demo of the same screens: `~/mytrails-option-c-demo` → https://joey.theingress.co/mytrails-option-c/ (rehearsal script `/rehearsal.html`).
- Deploy 29 Oct 2026: dist backup `~/backups/mytrails-payouts-20261029T104450Z/dist-before`.

## Pong Yaeng Trail page rebuilt on the Design System (live 25 Dec 2026)

Joey replaced the hand-styled Anton page with a Design System version (commit `e31b79e`, same route `/events/pong-yaeng-trail-2026`, same folder `src/views/runner/pyt-landing/`: `PongYaengTrailPage.tsx` + `pyt-landing.css`). The old page was deleted at his request; its code is in git history before that commit.

- **Hero film:** `public/hero-film/pyt-hero.mp4` (16:9) + `pyt-hero-mobile.mp4` (portrait) with `.webp` posters. The `.mp4` files are gitignored (client footage, public repo) — they must exist in `public/hero-film/` before building or the hero falls back to the poster. Copies: `~/mytrails-hero-preview/public/hero-film/`; originals `~/file/personal/2026-12-10-pyt-video/`.
- **DS addition:** one display step for hero headlines, `.mt-display` / `--mt-text-display` (44→96px) in `index.css`, documented in `stories/design-system/Typography.mdx`. Joey's rule: the DS is a frame to build on, not a 100% lock — small, documented extensions are fine.
- `vite.config.ts` reads `VITE_BASE` and the router uses it as basename, so a sub-path preview build is `VITE_BASE=/x/ npx vite build --outDir <dir>`. Mock covers use absolute `/covers/*`, which 404 under a sub-path.
- Deploy 25 Dec 2026: built to a staging dir then swapped into `dist/`; rollback copy `~/backups/mytrails-pyt-ds-20261225T072555Z/dist-before`. The temporary preview `/mytrails-pyt-ds/` now redirects to the live page.
- Dates moved to 16–17 Oct 2027 on 25 Dec 2026 (commit `f7a6a4b`). Still open: "Edition 12" and the `-2026` URL slug are unchanged; copy is hardcoded TH/EN, not in `i18n.tsx`.
- Home page hero is the same film (commit `b624b00`, `src/views/runner/HeroFilm.tsx`).

## Runner versions and brand assets (25 Dec 2026)

- **Only one Runner web remains: this app (mytrails.theingress.co).** "Version 2" (OpenBot's Runner Preview, `/srv/mytrails-runner-preview`, `mytrails-runner-preview.service` on :9473) had its Caddy import commented out — link is 404, files and service kept; re-enable by uncommenting `import /etc/caddy/mytrails-runner-preview.caddy` (backup `~/backups/Caddyfile.before-close-runner-preview-*`). "Version 3" (Lab) was deleted; code under tag `archive/runner-lab-2026-12-08`.
- **Brand assets** replaced the Lovable favicon and share image: `public/favicon.svg` (source of truth: orange tile `#E55F06` = `--primary`, white mountain mark), `favicon.ico` (16/32/48), `apple-touch-icon.png`, `icon-192/512.png`, `icon-maskable-512.png`, `manifest.json`, `og-image.png` (1200×630). Storybook uses the same favicon via `.storybook/manager-head.html`. Page `<title>`/description were left as they were.

## Per-runner fees and 10th/25th payouts — branch `feat/money-flow-per-head` (25 Dec 2026)

From the meeting with P'Nam (the PO) on 25 Dec 2026. Prototype only, mock mode; not merged, not deployed.

- **Fee model** (`src/lib/platformFee.ts`, `settings.fee`): system fee per paid runner by MARGINAL tiers — runners 1–300 ฿25, runner 301+ ฿20 — plus 5% payment processing, both **paid by the runner** on top of the ticket; the organizer receives the ticket price in full. Numbers are drafts, editable in Admin → Settings. Not confirmed by the meeting: marginal vs whole-event ฿20, whether 5% stacks with the per-head fee, a ฿10,000 minimum that was mentioned.
- **Payout rounds** (`src/lib/payoutRounds.ts`): transfers on the 10th and 25th (agreed). Cut-off is an assumption: days 1–15 → 25th, 16–month-end → 10th of next month; no weekend shift. A refund comes out of the first payout not yet transferred; a shortfall carries forward, then the organizer owes it.
- **Organizer**: Wizard step 5 fee card; Event Manager → **Payouts** (`event-manager/PayoutsSection.tsx`); refund approval and distance change in Orders (`event-manager/MoneyActions.tsx`) — cases persist in localStorage `mytrails-money-cases-v2` (`src/lib/moneyCases.ts`); Participants edit no longer changes distance; Payment Settings shows the schedule; notifications use `payout_transferred` / `payout_scheduled` / `refund_update` / `distance_update`. Sample orders are dated Jan 2025, so these screens read "today" as 1 Feb 2025 (`payoutModel.ts`).
- **Admin**: Settings (tiers, processing %, who pays, payout days); Event review estimate with a per-event tier override (`feeTiersOverride`); Financials queue by run (`views/admin/payouts`, storage key `mytrails-payouts-v2`, demo today 25 Jan 2027) and a new **Organizer Repayments** page. `payout-scheduled` lib now accepts pay days 10/25 next to the legacy 7/22.
- **Left open on purpose**: service fees (system, 5%) on a distance-change payment, bulk refund for a cancelled event, what happens when an organizer does not repay.
- **One event is linked across both sides** (26 Dec 2026): organizer event `1` (Doi Inthanon Trail Challenge) and admin ledger event `org1-doi-inthanon` share one ledger (`src/views/admin/payouts/ledgerStore.ts`, storage key `mytrails-payouts-v3`; ids in `src/lib/linkedEvent.ts`). The organizer's Payouts page for that event is built from the ledger (`event-manager/payoutView.ts` → `fromLedger`); every other organizer event still follows the sample calendar (`fromDates`). Sample "today" is 25 Jan 2027 on both sides. Organizer-approved refunds go to admin **Runner Refunds** (`/refunds`); an approved, unpaid refund blocks approving that event's payout; bank changes, paid distance upgrades, transfers, bank rejections and repayments all show on the other side. `payoutPreview()` in `src/lib/payout-scheduled/calculation.ts` is the single formula for "what this round would pay" — the submit step, the admin preview and the organizer view must all use it, never re-derive it. Everything lives in one browser's localStorage, so switch `mt_role` in the same browser to see both sides.
- **Runner contact-only rule (Joey, 27 Dec 2026, replaces the runner links from the 25 Dec meeting)**: runners cannot ask for a refund or change distance on the website. They contact us; `/refund-policy` says how (channels live in `src/lib/supportContact.ts`, approved by Joey 27 Dec 2026: per event, PYT and CM6). Refund = organizer approves and enters the runner's bank account → status `approved` → admin Runner Refunds → `refunded`. Distance difference = the dialog previews the email we send, the organizer presses "Record payment received". Refund rate = `eventRefund()` in `src/lib/refundPolicy.ts` (Joey: use the existing organizer logic): the original 100% less ฿250 / 70% / 50% / none tiers, counted back from each event's race day by the date the runner contacted us, without taking the 5% again because the runner already paid it on top. Distance change = `eventDistanceChange()` in `src/lib/distanceChangePolicy.ts`, same periods: free / ฿250 / ฿250 without returning the difference / ฿500 and no more expensive distance. The runner pays difference + fee by email; money due back goes through Runner Refunds and out of the payout (`src/lib/runnerPayments.ts` lists every payment to a runner). Fees go to the organizer (assumption). Joey keeps OUR policy even where pyt.run differs. Orders paid outside MyTrails: the organizer settles directly. Do not reintroduce runner links or a runner pay page without Joey asking.
- **Fees at checkout**: `createRegistration` fixes `registration.fees` (tier by position in the event, processing %, payer). `registration.amount` stays the ticket price; `paidByRunner()` is the total. Payout ledger sales carry `feesSatang` so admin shows what was really charged.
- **Pong Yaeng Trail is a store event** (`PYT_EVENT_ID`, org1): its landing page hands the typed details to `/events/:id/register` through router state. It shows only its own registrations, never the shared sample orders. It does not exist in Supabase yet, so on the live site the form needs that row before this is merged.
- **Test cases**: `docs/qa/money-flow/` — 236 browser cases over all three sides plus phone width (27 Dec 2026: 222 pass, 14 observations, 0 failures); feature inventory and status in `docs/qa/test-plan/` (edit `gen.py`, not the HTML). Run the scripts one at a time. Joey wants every journey tested as broken-out cases per role, including cross-role walks, before reporting; screens that do not exist yet are listed, not built, until he asks.
- Legacy pieces kept for "Previous payout models": `serviceFee`, `commissionBrackets`, `eventFinance`. The Supabase `platform_settings` row has no column for `settings.fee`; in supabase mode it falls back to the default policy.
