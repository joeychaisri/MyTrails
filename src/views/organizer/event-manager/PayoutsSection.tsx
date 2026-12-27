import { useState } from "react";
import { CalendarClock, CheckCircle2, ChevronDown, CircleDollarSign, Landmark, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Event, Order } from "@/data/mockData";
import { useEventsStore } from "@/contexts/EventsContext";
import { payoutDaysLabel } from "@/lib/platformFee";
import { baht, dayMonth, shortDate } from "./payoutModel";
import type { PayoutView, ViewRound, ViewStatus } from "./payoutView";

// Organizer → Event Manager → Payouts.
// Answers the two questions the old prototype could not: how much is coming, and on which day.
// Money is transferred on the 10th and the 25th (agreed 25 Dec 2026). The cut-off shown here
// is the prototype's assumption; payout account and statements are mock.

const statusChip: Record<ViewStatus, { label: string; className: string }> = {
  transferred: { label: "Transferred", className: "border-success/40 bg-success/10 text-success" },
  processing: { label: "Being transferred", className: "border-primary/40 bg-primary/10 text-primary" },
  failed: { label: "Transfer failed", className: "border-destructive/40 bg-destructive/10 text-destructive" },
  owed: { label: "Repayment needed", className: "border-destructive/40 bg-destructive/10 text-destructive" },
  scheduled: { label: "Scheduled", className: "border-primary/40 bg-primary/10 text-primary" },
  collecting: { label: "Collecting", className: "border-border bg-muted text-muted-foreground" },
};

function RoundCard({ round, open, onToggle, isNext }: { round: ViewRound; open: boolean; onToggle: () => void; isNext: boolean }) {
  const chip = statusChip[round.status];
  const done = round.status === "transferred";
  return (
    <div className={cn("rounded-xl border bg-card shadow-card", isNext ? "border-primary/50" : "border-border")}>
      <button type="button" onClick={onToggle} aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="w-28 shrink-0">
          <p className="text-xs text-muted-foreground">{done ? "Paid on" : "Pays on"}</p>
          <p className="text-lg font-bold leading-tight">{dayMonth(round.payoutDate)}</p>
        </div>
        <div className="order-last min-w-0 basis-full sm:order-none sm:flex-1 sm:basis-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold", chip.className)}>{chip.label}</span>
            {isNext && <Badge variant="outline" className="border-primary text-primary">Next payout</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Sales {dayMonth(round.periodStart)} – {dayMonth(round.periodEnd)} · {round.salesCount} registration{round.salesCount === 1 ? "" : "s"}
            {round.refunds.length > 0 && ` · ${round.refunds.length} refund${round.refunds.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-xs text-muted-foreground">{done ? "Transferred" : round.status === "collecting" ? "So far" : "To be transferred"}</p>
          <p className="text-xl font-bold tabular-nums">{baht(round.amount)}</p>
        </div>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-border px-4 py-3 text-sm">
          <dl className="space-y-2">
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Ticket sales in this period</dt><dd className="font-medium tabular-nums">{baht(round.salesTotal)}</dd></div>
            {round.refunds.map((r) => (
              <div key={r.id} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{r.label}</dt>
                <dd className={cn("font-medium tabular-nums", r.amount > 0 && "text-destructive")}>{r.amount > 0 ? "−" : "+"}{baht(Math.abs(r.amount))}</dd>
              </div>
            ))}
            {round.carriedIn > 0 && (
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Refunds carried from the previous round</dt><dd className="font-medium tabular-nums text-destructive">−{baht(round.carriedIn)}</dd></div>
            )}
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Service fees</dt>{round.fees > 0 ? <dd className="font-medium tabular-nums text-destructive">−{baht(round.fees)}</dd> : <dd className="text-muted-foreground">Paid by runners · ฿0 deducted</dd>}</div>
            <div className="flex justify-between gap-4 border-t border-border pt-2"><dt className="font-medium">{done ? "Transferred to your account" : "Will be transferred"}</dt><dd className="font-semibold tabular-nums">{baht(round.amount)}</dd></div>
            {round.carriedOut > 0 && <p className="rounded-lg bg-warning/10 p-2 text-xs">Refunds are {baht(round.carriedOut)} more than this round's sales. The difference moves to the next round.</p>}
          </dl>
          {round.note && <p className="mt-3 rounded-lg bg-muted p-2 text-xs">{round.note}</p>}
          {round.status === "processing" && <p className="mt-3 text-xs text-muted-foreground">MyTrails is checking and transferring this round. You will be notified when it is sent.</p>}
          {done && round.reference && <p className="mt-3 text-xs text-muted-foreground">Bank reference {round.reference} · statement sent by email</p>}
        </div>
      )}
    </div>
  );
}

const PayoutsSection = ({ event, orders, view, onOpenOrders }: { event: Event; orders: Order[]; view: PayoutView; onOpenOrders: () => void }) => {
  const { settings, organizers } = useEventsStore();
  const policy = settings.fee;
  const { rounds, next, owed, totalTransferred, today } = view;
  const [openRound, setOpenRound] = useState<string | undefined>(next?.payoutDate);
  const account = view.account ?? organizers.find((o) => o.id === event.organizerId)?.payoutAccount;
  const pendingRefunds = orders.filter((o) => o.refund && ["link_sent", "runner_confirmed"].includes(o.refund.status));
  const upcoming = rounds.filter((r) => r.status !== "transferred");
  const past = rounds.filter((r) => r.status === "transferred").reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Payouts</h3>
          <p className="text-sm text-muted-foreground">Your ticket money is transferred on the {payoutDaysLabel(policy)} of every month.</p>
        </div>
        <p className="rounded-lg border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground">Sample data · today {shortDate(today)}{view.live ? " · linked to the admin payout queue" : ""}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-5">
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="h-4 w-4 text-primary" />Next payout</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{next ? baht(next.amount) : baht(0)}</p>
          <p className="mt-1 text-sm">{next ? `on ${shortDate(next.payoutDate)}` : "No payout scheduled"}</p>
          {next && <p className="mt-1 text-xs text-muted-foreground">{next.status === "collecting" ? `Still changing until ${dayMonth(next.periodEnd)}` : next.status === "failed" ? "The bank returned this transfer — MyTrails is fixing it" : next.status === "processing" ? "Cut-off has passed — MyTrails is transferring it" : "Amount is final — cut-off has passed"}</p>}
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-card">
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" />Transferred so far</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{baht(totalTransferred)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{past.length} payout{past.length === 1 ? "" : "s"} completed</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-card">
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Landmark className="h-4 w-4" />Receiving account</p>
          <p className="mt-2 text-lg font-semibold">{account ?? "Not set"}</p>
          <p className={cn("mt-1 text-xs", view.accountPending ? "font-medium text-warning" : "text-muted-foreground")}>{view.accountPending ? "New account — payouts pause until MyTrails verifies it" : "Change it in Dashboard → Payment Settings"}</p>
        </div>
      </div>

      {owed > 0 && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <p className="font-semibold text-destructive">You need to send {baht(owed)} back to MyTrails</p>
          <p className="mt-1 text-muted-foreground">Approved refunds are larger than the ticket money still waiting to be paid out. MyTrails refunds the runner once your transfer arrives.</p>
        </div>
      )}

      {pendingRefunds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/50 bg-warning/10 p-4 text-sm">
          <p className="flex items-center gap-2"><RotateCcw className="h-4 w-4" />{pendingRefunds.length} refund{pendingRefunds.length === 1 ? " is" : "s are"} in progress and already counted in the rounds below.</p>
          <Button size="sm" variant="outline" onClick={onOpenOrders}>Open refunds</Button>
        </div>
      )}

      <section className="space-y-3">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Upcoming</h4>
        {upcoming.length ? upcoming.map((r) => (
          <RoundCard key={r.payoutDate} round={r} isNext={r.payoutDate === next?.payoutDate} open={openRound === r.payoutDate} onToggle={() => setOpenRound(openRound === r.payoutDate ? undefined : r.payoutDate)} />
        )) : <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Nothing waiting to be paid out.</p>}
      </section>

      <section className="space-y-3">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Transferred</h4>
        {past.length ? past.map((r) => (
          <RoundCard key={r.payoutDate} round={r} isNext={false} open={openRound === r.payoutDate} onToggle={() => setOpenRound(openRound === r.payoutDate ? undefined : r.payoutDate)} />
        )) : <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">No payout has been transferred yet. The first one goes out on the first payout date after your first paid registration.</p>}
      </section>

      <div className="rounded-xl border border-border bg-card p-5 text-sm shadow-card">
        <p className="flex items-center gap-2 font-semibold"><CircleDollarSign className="h-4 w-4 text-primary" />How payouts work</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Registrations paid on days 1–15 are transferred on the {Math.max(...policy.payoutDays)}th; from the 16th to month-end, on the {Math.min(...policy.payoutDays)}th of the next month.</li>
          <li>{policy.payer === "organizer" ? "You pay the service fees: they come out of each round before it is transferred. Rounds already transferred are not changed." : "Runners pay the service fees at checkout, so you receive the full ticket price."}</li>
          <li>{view.live ? "An approved refund comes out of the round still collecting sales. If that round cannot cover it, it comes out of the round waiting to be transferred." : "An approved refund comes out of the next payout that has not been transferred yet."}</li>
        </ul>
      </div>
    </div>
  );
};

export default PayoutsSection;
