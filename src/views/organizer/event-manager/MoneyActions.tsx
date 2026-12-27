import { useMemo, useState } from "react";
import { ArrowRight, ArrowRightLeft, Copy, Link2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { DistanceChangeCase, DistanceChangeStatus, Event, Order, RefundCase, RefundCaseStatus } from "@/data/mockData";
import { useEventsStore } from "@/contexts/EventsContext";
import { runnerCharge } from "@/lib/platformFee";
import { nextPayoutAfter, roundFor, saleAlreadyTransferred } from "@/lib/payoutRounds";
import { CATEGORY_PRICES } from "@/lib/distanceChangePolicy";
import { baht, dayMonth, orderDate, shortDate } from "./payoutModel";

/**
 * The two money actions an organizer runs on an order (25 Dec 2026 meeting):
 *   Refund          — approve, choose the amount, send the runner a personal link.
 *   Change distance — kept apart from editing runner details; the runner pays any
 *                     difference through a personal link before the distance switches.
 * Both are prototype flows: links are fake, and "runner confirmed / paid" is simulated
 * from the Money requests panel.
 */

const linkFor = (kind: "refund" | "upgrade", orderId: string) =>
  `mytrails.run/${kind === "refund" ? "r" : "p"}/${orderId.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
const stamp = (today: string) => `${today}T09:00:00`;

/* ───────────────────────────── Refund ───────────────────────────── */

const REFUND_REASONS = [
  { id: "full-period", label: "Within the full-refund period", percent: 100 },
  { id: "standard", label: "Standard policy", percent: 70 },
  { id: "special", label: "Special case (medical, pregnancy)", percent: 100 },
  { id: "other", label: "Other", percent: 70 },
] as const;

/** Where an order's ticket money is right now, and which payout a refund will come out of. */
export interface MoneyInfo { afterPayout: boolean; paidRound?: string; deductRound: string }
export const moneyInfoFromDates = (order: Order, today: string, payoutDays: [number, number]): MoneyInfo => ({
  afterPayout: saleAlreadyTransferred(orderDate(order), today, payoutDays),
  paidRound: roundFor(orderDate(order), payoutDays).payoutDate,
  deductRound: nextPayoutAfter(today, payoutDays),
});

export function RefundDialog({ order, today, info, onClose, onSubmit }: {
  order: Order | null; today: string; info: MoneyInfo; onClose: () => void; onSubmit: (order: Order, refund: RefundCase) => void;
}) {
  const { settings } = useEventsStore();
  const [reason, setReason] = useState<(typeof REFUND_REASONS)[number]["id"]>("standard");
  const [choice, setChoice] = useState<"100" | "70" | "custom">("70");
  const [custom, setCustom] = useState("50");
  const [note, setNote] = useState("");
  if (!order) return null;

  const percent = choice === "custom" ? Math.min(100, Math.max(0, parseFloat(custom) || 0)) : Number(choice);
  const amount = Math.round((order.amount * percent) / 100);
  const fees = runnerCharge(order.amount, 1, settings.fee).nonRefundable;
  const { afterPayout, deductRound, paidRound } = info;
  const pickReason = (id: typeof reason) => {
    setReason(id);
    const preset = REFUND_REASONS.find((r) => r.id === id)!.percent;
    setChoice(preset === 100 ? "100" : "70");
  };
  const submit = () => onSubmit(order, {
    status: "link_sent", percent, amount, approvedAt: stamp(today), afterPayout, deductFromRound: deductRound,
    link: linkFor("refund", order.id),
    reason: REFUND_REASONS.find((r) => r.id === reason)!.label + (note.trim() ? ` — ${note.trim()}` : ""),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Refund {order.id}</DialogTitle>
          <DialogDescription>{order.buyerName} · {order.category} · paid {shortDate(order.timestamp)}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <div className="space-y-2">
            <Label htmlFor="refund-reason">Reason</Label>
            <Select value={reason} onValueChange={(v) => pickReason(v as typeof reason)}>
              <SelectTrigger id="refund-reason" className="bg-background"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-popover">
                {REFUND_REASONS.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Refund amount</Label>
            <RadioGroup value={choice} onValueChange={(v) => setChoice(v as typeof choice)} className="grid gap-2 sm:grid-cols-3">
              {([["100", "100%", "Full ticket price"], ["70", "70%", "Standard policy"], ["custom", "Custom", "Set a percentage"]] as const).map(([value, title, hint]) => (
                <label key={value} htmlFor={`refund-${value}`} className={cn("flex cursor-pointer items-start gap-2 rounded-lg border p-3", choice === value ? "border-primary bg-primary/5" : "border-border")}>
                  <RadioGroupItem id={`refund-${value}`} value={value} className="mt-0.5" />
                  <span><span className="block font-medium">{title}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
                </label>
              ))}
            </RadioGroup>
            {choice === "custom" && (
              <div className="flex items-center gap-2">
                <Input type="number" min={0} max={100} value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom refund percentage" className="max-w-[120px]" />
                <span className="text-muted-foreground">% of the ticket price</span>
              </div>
            )}
          </div>

          <dl className="space-y-2 rounded-lg bg-muted/50 p-4">
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Ticket price · {order.category}</dt><dd className="font-medium tabular-nums">{baht(order.amount)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Refund {percent}%</dt><dd className="font-medium tabular-nums">{baht(amount)}</dd></div>
            {settings.fee.payer === "runner" && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Service fees the runner paid ({baht(fees)})</dt><dd className="text-muted-foreground">Not refunded</dd></div>}
            <div className="flex justify-between gap-4 border-t border-border pt-2"><dt className="font-medium">Runner gets back</dt><dd className="text-lg font-semibold tabular-nums">{baht(amount)}</dd></div>
          </dl>

          <div className={cn("rounded-lg border p-3", afterPayout ? "border-warning/50 bg-warning/10" : "border-border")}>
            <p className="font-medium">{afterPayout ? "This order's money has already been transferred to you" : "This order's money is still held by MyTrails"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {afterPayout
                ? `It went out in the ${paidRound ? dayMonth(paidRound) : "last"} payout. ${baht(amount)} will be deducted from your ${dayMonth(deductRound)} payout. If that payout is smaller than the refund, you send the difference back.`
                : `${baht(amount)} comes out of your ${dayMonth(deductRound)} payout before it is transferred.`}
            </p>
          </div>

          <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">How the runner receives the money — not decided yet</p>
            <p className="mt-1">Back to the original card, or to a bank account the runner enters. Left open until the refund has been tried as a runner on ThaiRun.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="refund-note">Note for your team (optional)</Label>
            <Textarea id="refund-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. doctor's certificate received by email" className="bg-background" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={amount <= 0}><Link2 className="mr-2 h-4 w-4" />Approve and send link to runner</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────────────────────── Change distance ───────────────────────── */

export interface DistanceOption { name: string; price: number; spotsLeft?: number }

/** Distances the runner can move to: the event's own categories first, then the sample price list. */
export function distanceOptions(event: Event | undefined, orders: Order[]): DistanceOption[] {
  const fromEvent = (event?.categories ?? []).filter((c) => c.name && c.tickets.length).map((c) => {
    const open = c.tickets.find((t) => t.sold < t.quantity) ?? c.tickets[0];
    return { name: c.name, price: open.price, spotsLeft: c.tickets.reduce((s, t) => s + Math.max(0, t.quantity - t.sold), 0) };
  });
  const names = new Set(fromEvent.map((o) => o.name));
  // Sample orders use these three distances; keep them selectable even when the event's own categories differ.
  const fromOrders = [...new Set(orders.map((o) => o.category))].filter((n) => !names.has(n) && CATEGORY_PRICES[n] !== undefined)
    .map((n) => ({ name: n, price: CATEGORY_PRICES[n] }));
  return [...fromEvent, ...fromOrders];
}

export function DistanceChangeDialog({ order, today, options, onClose, onSubmit }: {
  order: Order | null; today: string; options: DistanceOption[]; onClose: () => void; onSubmit: (order: Order, change: DistanceChangeCase) => void;
}) {
  const choices = useMemo(() => options.filter((o) => o.name !== order?.category), [options, order?.category]);
  const [to, setTo] = useState<string>(choices[0]?.name ?? "");
  if (!order) return null;
  const target = choices.find((o) => o.name === to);
  const difference = target ? target.price - order.amount : 0;
  const full = target?.spotsLeft === 0;
  const expires = (() => { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 3); return d.toISOString().slice(0, 10); })();
  const submit = () => target && onSubmit(order, {
    status: difference > 0 ? "awaiting_payment" : "completed",
    from: order.category, to: target.name, fromPrice: order.amount, toPrice: target.price, difference, createdAt: stamp(today),
    ...(difference > 0 ? { link: linkFor("upgrade", order.id), expiresAt: expires } : {}),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change distance · {order.id}</DialogTitle>
          <DialogDescription>{order.buyerName} · currently {order.category}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <div className="space-y-2">
            <Label htmlFor="new-distance">New distance</Label>
            <Select value={to} onValueChange={setTo}>
              <SelectTrigger id="new-distance" className="bg-background"><SelectValue placeholder="Choose a distance" /></SelectTrigger>
              <SelectContent className="bg-popover">
                {choices.map((o) => (
                  <SelectItem key={o.name} value={o.name} disabled={o.spotsLeft === 0}>
                    {o.name} · {baht(o.price)}{o.spotsLeft === undefined ? "" : o.spotsLeft === 0 ? " · full" : ` · ${o.spotsLeft.toLocaleString()} spots left`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {target && (
            <dl className="space-y-2 rounded-lg bg-muted/50 p-4">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">From {order.category}</dt><dd className="font-medium tabular-nums">{baht(order.amount)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">To {target.name}</dt><dd className="font-medium tabular-nums">{baht(target.price)}</dd></div>
              <div className="flex justify-between gap-4 border-t border-border pt-2">
                <dt className="font-medium">{difference > 0 ? "Runner pays the difference" : difference < 0 ? "New distance costs less" : "Same price"}</dt>
                <dd className="text-lg font-semibold tabular-nums">{difference > 0 ? baht(difference) : difference < 0 ? `−${baht(-difference)}` : baht(0)}</dd>
              </div>
            </dl>
          )}

          {target && difference > 0 && (
            <div className="rounded-lg border border-border p-3">
              <p className="font-medium">The distance changes after the runner pays</p>
              <p className="mt-1 text-xs text-muted-foreground">A personal payment link is created for {baht(difference)}. Until it is paid the runner stays on {order.category}. The link expires on {shortDate(expires)}.</p>
            </div>
          )}
          {target && difference <= 0 && (
            <div className="rounded-lg border border-border p-3">
              <p className="font-medium">The distance changes right away</p>
              <p className="mt-1 text-xs text-muted-foreground">No payment is needed.{difference < 0 ? ` Returning the ${baht(-difference)} difference to the runner is not decided yet, so nothing is refunded here.` : ""}</p>
            </div>
          )}
          {full && <p className="text-xs text-destructive">This distance is full.</p>}

          <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
            Not decided yet: whether service fees are charged again on the difference. This prototype charges none. The BIB number is reassigned in BIB Assignment after the change.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!target || full}>
            {difference > 0 ? <><Link2 className="mr-2 h-4 w-4" />Create payment link</> : <><ArrowRightLeft className="mr-2 h-4 w-4" />Change distance</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─────────────────────── Open requests panel ─────────────────────── */

const refundChip: Record<RefundCaseStatus, [string, string]> = {
  link_sent: ["Link sent · waiting for runner", "bg-warning/10 text-warning"],
  runner_confirmed: ["Runner confirmed · refund in progress", "bg-primary/10 text-primary"],
  refunded: ["Refunded", "bg-success/10 text-success"],
  cancelled: ["Cancelled", "bg-muted text-muted-foreground"],
};
const distanceChip: Record<DistanceChangeStatus, [string, string]> = {
  awaiting_payment: ["Waiting for payment", "bg-warning/10 text-warning"],
  paid: ["Paid", "bg-primary/10 text-primary"],
  completed: ["Distance changed", "bg-success/10 text-success"],
  expired: ["Link expired", "bg-muted text-muted-foreground"],
  cancelled: ["Cancelled", "bg-muted text-muted-foreground"],
};

function Chip({ label, tone }: { label: string; tone: string }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tone)}>{label}</span>;
}

export function MoneyCasesPanel({ orders, onRefundStatus, onDistanceStatus, financePaysInAdmin = false }: {
  orders: Order[];
  /** Linked event: the refund is paid from the admin payout queue, not simulated here. */
  financePaysInAdmin?: boolean;
  onRefundStatus: (order: Order, status: RefundCaseStatus) => void;
  onDistanceStatus: (order: Order, status: DistanceChangeStatus) => void;
}) {
  const { toast } = useToast();
  const refunds = orders.filter((o) => o.refund);
  const changes = orders.filter((o) => o.distanceChange);
  if (!refunds.length && !changes.length) return null;
  const copy = (link: string) => { navigator.clipboard?.writeText(`https://${link}`).catch(() => {}); toast({ title: "Link copied", description: link }); };
  const LinkRow = ({ link }: { link: string }) => (
    <button type="button" onClick={() => copy(link)} className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 font-mono text-xs hover:bg-muted/70">
      {link}<Copy className="h-3 w-3" />
    </button>
  );

  return (
    <div className="rounded-xl border border-border bg-card shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <h4 className="font-semibold">Refunds and distance changes</h4>
        <p className="text-xs text-muted-foreground">Demo buttons stand in for what the runner and finance do</p>
      </div>
      <ul className="divide-y divide-border">
        {refunds.map((o) => {
          const r = o.refund!, [label, tone] = refundChip[r.status];
          return (
            <li key={`r-${o.id}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
              <div className="min-w-0 space-y-1.5">
                <p className="flex flex-wrap items-center gap-2 font-medium"><RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />Refund · {o.id} · {o.buyerName}<Chip label={label} tone={tone} /></p>
                <p className="text-muted-foreground">{baht(r.amount)} ({r.percent}% of {baht(o.amount)}) · {r.reason}</p>
                <p className="text-xs text-muted-foreground">{r.afterPayout ? "Money already transferred to you" : "Money still held by MyTrails"}{r.deductFromRound ? ` · deducted from the ${dayMonth(r.deductFromRound)} payout` : ""}</p>
                {r.status === "link_sent" && <LinkRow link={r.link} />}
              </div>
              <div className="flex flex-wrap gap-2">
                {r.status === "link_sent" && <><Button size="sm" variant="outline" onClick={() => onRefundStatus(o, "runner_confirmed")}>Demo: runner confirms</Button><Button size="sm" variant="ghost" onClick={() => onRefundStatus(o, "cancelled")}>Cancel</Button></>}
                {r.status === "runner_confirmed" && (financePaysInAdmin
                  ? <p className="max-w-[220px] text-right text-xs text-muted-foreground">Waiting for MyTrails finance. It is in the admin queue under Runner Refunds.</p>
                  : <Button size="sm" variant="outline" onClick={() => onRefundStatus(o, "refunded")}>Demo: finance pays the runner</Button>)}
              </div>
            </li>
          );
        })}
        {changes.map((o) => {
          const d = o.distanceChange!, [label, tone] = distanceChip[d.status];
          return (
            <li key={`d-${o.id}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
              <div className="min-w-0 space-y-1.5">
                <p className="flex flex-wrap items-center gap-2 font-medium"><ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground" />Distance · {o.id} · {o.buyerName}<Chip label={label} tone={tone} /></p>
                <p className="flex flex-wrap items-center gap-1.5 text-muted-foreground">{d.from}<ArrowRight className="h-3.5 w-3.5" />{d.to} · {d.difference > 0 ? `runner pays ${baht(d.difference)}` : d.difference < 0 ? `${baht(-d.difference)} cheaper, nothing refunded` : "same price"}</p>
                {d.status === "awaiting_payment" && d.link && <><LinkRow link={d.link} /><p className="text-xs text-muted-foreground">Runner stays on {d.from} until paid · link expires {d.expiresAt ? shortDate(d.expiresAt) : ""}</p></>}
                {d.status === "completed" && <p className="text-xs text-muted-foreground">Reassign the BIB number in BIB Assignment.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {d.status === "awaiting_payment" && <><Button size="sm" variant="outline" onClick={() => onDistanceStatus(o, "completed")}>Demo: runner pays</Button><Button size="sm" variant="ghost" onClick={() => onDistanceStatus(o, "expired")}>Demo: link expires</Button></>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
