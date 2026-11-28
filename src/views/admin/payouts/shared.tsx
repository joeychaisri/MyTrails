import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { eventCalculation } from "@/lib/payout-scheduled/calculation";
import { completedCycle } from "@/lib/payout-scheduled/workflow";
import type { ScheduledCycle, ScheduledCycleStatus, ScheduledEvent } from "@/lib/payout-scheduled/types";

// Card/PromptPay gateway cost (Omise/Stripe) — an actual organizer expense, deducted before money lands.
// Ledger amounts are net of this fee; gross is reconstructed for display.
export const GATEWAY_RATE = 0.0365;
// Registration prices are whole baht, so gross rounds to the nearest baht.
export const grossOf = (net: number) => Math.round(net / (1 - GATEWAY_RATE) / 100) * 100;

export const money = (satang: number) =>
  new Intl.NumberFormat("en-TH", { style: "currency", currency: "THB", maximumFractionDigits: 2 }).format(satang / 100);
export const date = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" })
    .format(new Date(value.length === 10 ? value + "T12:00:00Z" : value));
export const dateTime = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
export const weekday = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", weekday: "short" }).format(new Date(value + "T12:00:00Z"));

type Meta = { label: string; tone: string; meaning: string; action: string; group: "before" | "flow" | "problem" | "after" };
export const statusMeta: Record<ScheduledCycleStatus | "setup" | "closed", Meta> = {
  setup: { group: "before", label: "Schedule not set", tone: "border-border bg-muted text-muted-foreground", meaning: "New event — payout day (7th or 22nd) not chosen yet.", action: "Choose the payout day (the organizer normally picks it when creating the event)." },
  open: { group: "before", label: "Collecting", tone: "border-border bg-muted text-muted-foreground", meaning: "Cycle is open and before cutoff. Amounts still change with new registrations and refunds.", action: "Nothing — wait for the cutoff." },
  review: { group: "flow", label: "Awaiting review", tone: "border-foreground/20 bg-background text-foreground", meaning: "Cutoff passed. Amounts are final and wait for the admin's check.", action: "Check the amount and account, then Approve payout." },
  approval: { group: "flow", label: "Awaiting approval", tone: "border-warning/50 bg-warning/10 text-warning", meaning: "Amount locked, waiting for approval.", action: "Approve payout." },
  ready: { group: "flow", label: "Ready to transfer", tone: "border-primary/40 bg-primary/10 text-primary", meaning: "Approved. The amount is locked and waits for the bank transfer.", action: "Transfer in the bank app, then Record transfer." },
  paid: { group: "flow", label: "Paid", tone: "border-success/40 bg-success/10 text-success", meaning: "Transferred and recorded with the bank reference. Cycle complete.", action: "Nothing — the organizer statement is ready." },
  "fee-only": { group: "flow", label: "Fee collected · no transfer", tone: "border-success/40 bg-success/10 text-success", meaning: "Money collected only covered (part of) the platform fee, so nothing is left to transfer. Any unpaid fee carries forward.", action: "Nothing — cycle complete without a transfer." },
  "no-payout": { group: "flow", label: "Completed · no transfer", tone: "border-success/40 bg-success/10 text-success", meaning: "No money to transfer and no fee to deduct in this cycle.", action: "Nothing — cycle complete." },
  returned: { group: "problem", label: "Re-approval needed", tone: "border-warning/50 bg-warning/10 text-warning", meaning: "It was approved, then something changed (bank account or refunds), so the locked amount was cancelled.", action: "Verify the new account if needed, then Approve again." },
  failed: { group: "problem", label: "Transfer failed", tone: "border-destructive/40 bg-destructive/10 text-destructive", meaning: "The bank rejected the transfer, e.g. the account name does not match.", action: "Fix it with the organizer, then Retry transfer." },
  recovery: { group: "problem", label: "Organizer owes balance", tone: "border-destructive/40 bg-destructive/10 text-destructive", meaning: "Refunds after an earlier payout exceed the money held (e.g. a cancelled event).", action: "Record the organizer's repayment in Event Closing." },
  closed: { group: "after", label: "Account closed", tone: "border-border bg-muted text-muted-foreground", meaning: "Event finished, fully paid, nothing outstanding. No further changes.", action: "Nothing." },
};

export const stageMeta = {
  estimate: { label: "Estimate", tone: "border-border bg-muted text-muted-foreground", meaning: "Before cutoff — numbers still change with new registrations or refunds." },
  final: { label: "Final · to review", tone: "border-warning/50 bg-warning/10 text-warning", meaning: "Cutoff passed — numbers are fixed. Some payouts still wait for approval." },
  locked: { label: "Locked", tone: "border-primary/40 bg-primary/10 text-primary", meaning: "Every payout in this run is approved, waiting for the transfer to be recorded." },
  done: { label: "Done", tone: "border-success/40 bg-success/10 text-success", meaning: "Every payout in this run is transferred and recorded." },
} as const;

export function eventStatus(event: ScheduledEvent, cycle = event.cycles.at(-1)): keyof typeof statusMeta {
  if (event.closed && cycle === event.cycles.at(-1)) return "closed";
  return cycle?.status ?? "setup";
}

export function Pill({ label, tone, tip, className }: { label: string; tone: string; tip: string; className?: string }) {
  return <TooltipProvider delayDuration={150}><Tooltip><TooltipTrigger asChild><span tabIndex={0} className={cn("inline-flex cursor-help items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold", tone, className)}>{label}</span></TooltipTrigger>
    <TooltipContent className="max-w-xs text-xs"><p>{tip}</p></TooltipContent></Tooltip></TooltipProvider>;
}
export function StatusBadge({ status, className }: { status: keyof typeof statusMeta; className?: string }) {
  const meta = statusMeta[status];
  return <Pill label={meta.label} tone={meta.tone} tip={`${meta.meaning} → ${meta.action}`} className={className} />;
}

export function cycleCalc(event: ScheduledEvent, cycle?: ScheduledCycle) {
  return cycle?.snapshot?.calculation ?? eventCalculation(event, cycle?.window.cutoffAt);
}

export interface ExceptionItem {
  key: string; event: ScheduledEvent; cycle?: ScheduledCycle; kind: "failed" | "returned" | "bank" | "unmatched" | "recovery" | "fee";
  title: string; detail: string; severity: "high" | "medium" | "info";
}

export function exceptionsFor(events: ScheduledEvent[]): ExceptionItem[] {
  const items: ExceptionItem[] = [];
  for (const e of events) {
    if (e.closed) continue;
    const c = e.cycles.at(-1);
    if (c?.status === "failed") items.push({ key: `${e.id}-failed`, event: e, cycle: c, kind: "failed", severity: "high", title: "Bank transfer failed", detail: c.returnReason ?? "The receiving bank rejected the transfer." });
    if (!e.bankVerified) items.push({ key: `${e.id}-bank`, event: e, cycle: c, kind: "bank", severity: "high", title: "Receiving account changed — verification required", detail: `New account ${e.bankAccount} (version ${e.bankVersion}). Any earlier approval is void until the account is verified and the payout is approved again.` });
    else if (c?.status === "returned") items.push({ key: `${e.id}-returned`, event: e, cycle: c, kind: "returned", severity: "medium", title: "Approval returned — prepare again", detail: c.returnReason ?? "The approved snapshot is no longer valid." });
    if (e.pendingFinancialItems) items.push({ key: `${e.id}-unmatched`, event: e, cycle: c, kind: "unmatched", severity: "medium", title: "Unmatched bank credit", detail: "฿1,300 credited by Omise on 30 Oct 2026 has no matching registration. The payout cannot be prepared until it is matched or held." });
    if (c?.status === "recovery") items.push({ key: `${e.id}-recovery`, event: e, cycle: c, kind: "recovery", severity: "high", title: "Negative balance — organizer repayment required", detail: `Refunds after the last payout exceed the money held. Organizer owes ${money(eventCalculation(e).recoveryDueSatang)}.` });
    const calc = c ? cycleCalc(e, c) : undefined;
    if (calc && calc.feeOutstandingSatang > 0 && c && !completedCycle(c)) items.push({ key: `${e.id}-fee`, event: e, cycle: c, kind: "fee", severity: "info", title: "Platform fee carried forward", detail: `Collected money covers only part of the minimum fee. ${money(calc.feeOutstandingSatang)} carries to the next cycle.` });
  }
  return items;
}
