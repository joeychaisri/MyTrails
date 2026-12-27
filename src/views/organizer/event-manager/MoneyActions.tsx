import { useMemo, useState } from "react";
import { ArrowRight, ArrowRightLeft, Mail, RotateCcw } from "lucide-react";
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
import { banks } from "@/components/PaymentModal";
import { CATEGORY_PRICES, eventDistanceChange } from "@/lib/distanceChangePolicy";
import { changeNet, completedChanges } from "@/lib/runnerPayments";
import { eventRefund } from "@/lib/refundPolicy";
import { baht, dayMonth, orderDate, paidThroughPlatform, shortDate } from "./payoutModel";

/**
 * The two money actions an organizer runs on an order. Both start outside the website: the
 * runner contacts us (Joey, 27 Dec 2026 — this replaces the runner links from the 25 Dec meeting).
 *   Refund          — approve the amount, enter the runner's bank account, finance pays it.
 *   Change distance — kept apart from editing runner details; priced by the
 *                     distance-change policy. The runner is emailed what to pay and the distance switches
 *                     when that payment is recorded; money due back goes to finance like a refund.
 */

/** Sample account. The real receiving account and who records the payment are still to be confirmed. */
const MYTRAILS_ACCOUNT = "MyTrails, KBank ···0001";
export const bankName = (value: string) => banks.find((b) => b.value === value)?.label ?? value;
const stamp = (today: string) => `${today}T09:00:00`;

type PayTo = RefundCase["payTo"];
const payToProblem = (p: PayTo): string =>
  !p.bank ? "Choose the runner's bank."
    : !/^\d{10,15}$/.test(p.accountNumber.replace(/[\s-]/g, "")) ? "Enter the runner's account number: 10 to 15 digits, dashes allowed."
    : !p.accountName.trim() ? "Enter the account name." : "";
const contactProblem = (contactedOn: string, today: string): string =>
  !contactedOn || contactedOn > today ? "Enter the day the runner contacted you. It cannot be in the future." : "";

function BankFields({ value, onChange }: { value: PayTo; onChange: (payTo: PayTo) => void }) {
  return (
    <fieldset className="space-y-3 rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-medium">Runner's bank account</legend>
      <p className="text-xs text-muted-foreground">Ask the runner for this when they contact you. MyTrails transfers the refund to this account.</p>
      <div className="space-y-2">
        <Label htmlFor="refund-bank">Bank</Label>
        <Select value={value.bank} onValueChange={(bank) => onChange({ ...value, bank })}>
          <SelectTrigger id="refund-bank" className="bg-background"><SelectValue placeholder="Select bank" /></SelectTrigger>
          <SelectContent className="bg-popover">{banks.map((b) => <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="refund-account">Account number</Label><Input id="refund-account" placeholder="xxx-x-xxxxx-x" value={value.accountNumber} onChange={(e) => onChange({ ...value, accountNumber: e.target.value })} /></div>
        <div className="space-y-2"><Label htmlFor="refund-name">Account name</Label><Input id="refund-name" value={value.accountName} onChange={(e) => onChange({ ...value, accountName: e.target.value })} /></div>
      </div>
    </fieldset>
  );
}

function ContactDate({ value, today, onChange, note }: { value: string; today: string; onChange: (date: string) => void; note: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor="contacted-on">Runner contacted you on</Label>
      <Input id="contacted-on" type="date" max={today} value={value} onChange={(e) => onChange(e.target.value)} className="max-w-[200px]" />
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

/* ───────────────────────────── Refund ───────────────────────────── */

const REFUND_REASONS = [
  { id: "standard", label: "Standard policy", choice: "policy" },
  { id: "special", label: "Special case (medical, pregnancy)", choice: "100" },
  { id: "other", label: "Other", choice: "policy" },
] as const;
/** "70% of ฿2,500" — with the fee kept in the 100% period when there is one. */
export const refundBasis = (r: RefundCase, ticket: string, fee: (n: number) => string) =>
  `${r.percent}% of ${ticket}${r.processingFee ? `, less ${fee(r.processingFee)} processing fee` : ""}`;

/** Where an order's ticket money is right now, and which payout a refund will come out of. */
export interface MoneyInfo { afterPayout: boolean; paidRound?: string; deductRound: string }
export const moneyInfoFromDates = (order: Order, today: string, payoutDays: [number, number]): MoneyInfo => ({
  afterPayout: saleAlreadyTransferred(orderDate(order), today, payoutDays),
  paidRound: roundFor(orderDate(order), payoutDays).payoutDate,
  deductRound: nextPayoutAfter(today, payoutDays),
});

export function RefundDialog({ order, eventDate, today, info, onClose, onSubmit }: {
  order: Order | null; eventDate: string; today: string; info: MoneyInfo; onClose: () => void; onSubmit: (order: Order, refund: RefundCase) => void;
}) {
  const { settings } = useEventsStore();
  const [reason, setReason] = useState<(typeof REFUND_REASONS)[number]["id"]>("standard");
  const [choice, setChoice] = useState<"policy" | "100" | "custom">("policy");
  const [custom, setCustom] = useState("50");
  const [contactedOn, setContactedOn] = useState(today);
  const [note, setNote] = useState("");
  const [payTo, setPayTo] = useState({ bank: "", accountNumber: "", accountName: order?.buyerName ?? "" });
  const [error, setError] = useState("");
  if (!order) return null;

  const policy = eventRefund(order.amount, eventDate, contactedOn || today);
  const percent = choice === "policy" ? policy.percent : choice === "100" ? 100 : Math.min(100, Math.max(0, parseFloat(custom) || 0));
  const processingFee = choice === "policy" ? policy.processingFee : 0;
  const amount = choice === "policy" ? policy.amount : Math.round((order.amount * percent) / 100);
  const fees = order.fees ? order.fees.system + order.fees.processing : runnerCharge(order.amount, 1, settings.fee).nonRefundable;
  const runnerPaidFees = (order.fees?.payer ?? settings.fee.payer) === "runner";
  const { afterPayout, deductRound, paidRound } = info;
  const pickReason = (id: typeof reason) => {
    setReason(id);
    setChoice(REFUND_REASONS.find((r) => r.id === id)!.choice);
  };
  const submit = () => {
    const problem = contactProblem(contactedOn, today) || payToProblem(payTo);
    setError(problem);
    if (problem) return;
    onSubmit(order, {
      status: "approved", percent, amount, approvedAt: stamp(today), afterPayout, deductFromRound: deductRound, payTo, contactedOn,
      ...(processingFee ? { processingFee } : {}),
      reason: REFUND_REASONS.find((r) => r.id === reason)!.label + (note.trim() ? ` — ${note.trim()}` : ""),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Refund {order.id}</DialogTitle>
          <DialogDescription>{order.buyerName} · {order.category} · paid {shortDate(order.timestamp)}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <ContactDate value={contactedOn} today={today} onChange={setContactedOn}
            note={policy.until ? `Policy refund is ${policy.percent}% until ${shortDate(policy.until)}.` : "The refund period for this event has ended. Choose Full or Custom to make an exception."} />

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
              {([["policy", `Policy · ${policy.percent}%`, policy.processingFee ? `Less ${baht(policy.processingFee)} processing fee` : "By contact date"], ["100", "Full · 100%", "Whole ticket price"], ["custom", "Custom", "Set a percentage"]] as const).map(([value, title, hint]) => (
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
            {processingFee > 0 && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Processing fee</dt><dd className="font-medium tabular-nums">−{baht(processingFee)}</dd></div>}
            <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Refund {percent}%</dt><dd className="font-medium tabular-nums">{baht(amount)}</dd></div>
            {runnerPaidFees && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Service fees the runner paid ({baht(fees)})</dt><dd className="text-muted-foreground">Not refunded</dd></div>}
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

          <BankFields value={payTo} onChange={setPayTo} />

          <div className="space-y-2">
            <Label htmlFor="refund-note">Note for your team (optional)</Label>
            <Textarea id="refund-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. doctor's certificate received by email" className="bg-background" />
          </div>
          {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={amount <= 0}>Approve refund</Button>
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

export function DistanceChangeDialog({ order, eventDate, today, info, options, onClose, onSubmit }: {
  order: Order | null; eventDate: string; today: string; info: MoneyInfo; options: DistanceOption[]; onClose: () => void; onSubmit: (order: Order, change: DistanceChangeCase) => void;
}) {
  const choices = useMemo(() => options.filter((o) => o.name !== order?.category), [options, order?.category]);
  const [to, setTo] = useState<string>(choices[0]?.name ?? "");
  const [contactedOn, setContactedOn] = useState(today);
  const [payTo, setPayTo] = useState<PayTo>({ bank: "", accountNumber: "", accountName: order?.buyerName ?? "" });
  const [error, setError] = useState("");
  if (!order) return null;
  const target = choices.find((o) => o.name === to);
  const terms = eventDistanceChange(order.amount, target?.price ?? order.amount, eventDate, contactedOn || today);
  const { difference, fee, net } = terms;
  // Cash, VIP and sponsor orders: their money never came through MyTrails, so it cannot collect or return any.
  const outside = !paidThroughPlatform(order);
  const pays = !outside && net > 0, getsBack = !outside && net < 0;
  const full = target?.spotsLeft === 0;
  const blocked = !target || full || !terms.allowed;
  const payBy = (() => { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 3); return d.toISOString().slice(0, 10); })();
  const breakdown = [difference > 0 && `${baht(difference)} price difference`, fee > 0 && `${baht(fee)} administrative fee`].filter(Boolean).join(" + ");
  const submit = () => {
    if (!target) return;
    const problem = contactProblem(contactedOn, today) || (getsBack ? payToProblem(payTo) : "");
    setError(problem);
    if (problem) return;
    const old = order.distanceChange, earlier = completedChanges(old).map(({ earlier: _, ...change }) => change);
    onSubmit(order, {
      status: pays ? "awaiting_payment" : "completed",
      from: order.category, to: target.name, fromPrice: order.amount, toPrice: target.price, difference, createdAt: stamp(today),
      fee: outside ? 0 : fee, net: outside ? 0 : net, contactedOn,
      ...(pays ? { payBy } : {}),
      ...(getsBack ? { refund: { status: "approved", payTo, afterPayout: info.afterPayout, deductFromRound: info.deductRound } } : {}),
      ...(earlier.length ? { earlier } : {}),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change distance · {order.id}</DialogTitle>
          <DialogDescription>{order.buyerName} · currently {order.category}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <ContactDate value={contactedOn} today={today} onChange={setContactedOn}
            note={`${fee ? `Administrative fee ${baht(fee)}` : "No administrative fee"}${terms.until ? ` until ${shortDate(terms.until)}` : ""}. ${terms.returnsDifference ? "A cheaper distance returns the price difference." : "A cheaper distance does not return the price difference."}`} />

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
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Price difference</dt><dd className="font-medium tabular-nums">{difference < 0 ? (terms.returnsDifference ? `−${baht(-difference)}` : `${baht(-difference)} not returned`) : baht(difference)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Administrative fee</dt><dd className="font-medium tabular-nums">{baht(fee)}</dd></div>
              <div className="flex justify-between gap-4 border-t border-border pt-2">
                <dt className="font-medium">{net < 0 ? "Runner gets back" : "Runner pays"}</dt>
                <dd className="text-lg font-semibold tabular-nums">{baht(Math.abs(net))}</dd>
              </div>
            </dl>
          )}

          {target && !terms.allowed && <p role="alert" className="font-medium text-destructive">Moving to a more expensive distance is closed for this event.</p>}
          {full && <p className="text-xs text-destructive">This distance is full.</p>}

          {!blocked && pays && (
            <div className="rounded-lg border border-border p-3">
              <p className="font-medium">The distance changes after the runner pays</p>
              <p className="mt-1 text-xs text-muted-foreground">Until the payment is recorded the runner stays on {order.category}. We send this email:</p>
              <div className="mt-3 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed" data-testid="distance-email">
                <p className="text-muted-foreground">To {order.buyerEmail}</p>
                <p className="mt-1 font-semibold">Pay {baht(net)} to move to {target.name}</p>
                <p className="mt-2">Hi {order.buyerName}, you asked to move from {order.category} to {target.name}. The total is {baht(net)} ({breakdown}{difference < 0 && terms.returnsDifference ? `, less the ${baht(-difference)} price difference` : ""}). Please transfer it to {MYTRAILS_ACCOUNT} by {shortDate(payBy)}, then reply to this email with the slip. Your place stays on {order.category} until we receive it.</p>
              </div>
            </div>
          )}
          {!blocked && getsBack && <>
            <div className={cn("rounded-lg border p-3", info.afterPayout ? "border-warning/50 bg-warning/10" : "border-border")}>
              <p className="font-medium">The distance changes right away</p>
              <p className="mt-1 text-xs text-muted-foreground">MyTrails transfers {baht(-net)} to the runner. It comes out of your {dayMonth(info.deductRound)} payout.</p>
            </div>
            <BankFields value={payTo} onChange={setPayTo} />
          </>}
          {!blocked && !pays && !getsBack && (
            <div className="rounded-lg border border-border p-3">
              <p className="font-medium">The distance changes right away</p>
              <p className="mt-1 text-xs text-muted-foreground">{outside && net !== 0 ? `This order was not paid through MyTrails. ${net > 0 ? `Collect ${baht(net)} from` : `Return ${baht(-net)} to`} the runner yourself.` : "No payment is needed."}</p>
            </div>
          )}

          <p className="text-xs text-muted-foreground">The BIB number is reassigned in BIB Assignment after the change.</p>
          {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={blocked}>
            {pays ? <><Mail className="mr-2 h-4 w-4" />Send payment email</> : <><ArrowRightLeft className="mr-2 h-4 w-4" />Change distance</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─────────────────────── Open requests panel ─────────────────────── */

const refundChip: Record<RefundCaseStatus, [string, string]> = {
  approved: ["Approved · waiting for MyTrails to pay", "bg-warning/10 text-warning"],
  refunded: ["Refunded", "bg-success/10 text-success"],
  cancelled: ["Cancelled", "bg-muted text-muted-foreground"],
};
const distanceChip: Record<DistanceChangeStatus, [string, string]> = {
  awaiting_payment: ["Email sent · waiting for payment", "bg-warning/10 text-warning"],
  completed: ["Distance changed", "bg-success/10 text-success"],
  cancelled: ["Cancelled", "bg-muted text-muted-foreground"],
};

function Chip({ label, tone }: { label: string; tone: string }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tone)}>{label}</span>;
}

export function MoneyCasesPanel({ orders, onRefundStatus, onDistanceStatus, onDistanceRefundPaid, financePaysInAdmin = false }: {
  orders: Order[];
  /** Linked event: the refund is paid from the admin payout queue, not simulated here. */
  financePaysInAdmin?: boolean;
  onRefundStatus: (order: Order, status: RefundCaseStatus) => void;
  onDistanceStatus: (order: Order, status: DistanceChangeStatus) => void;
  onDistanceRefundPaid: (order: Order) => void;
}) {
  const { toast } = useToast();
  const refunds = orders.filter((o) => o.refund);
  const changes = orders.filter((o) => o.distanceChange);
  if (!refunds.length && !changes.length) return null;

  return (
    <div className="rounded-xl border border-border bg-card shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <h4 className="font-semibold">Refunds and distance changes</h4>
        <p className="text-xs text-muted-foreground">Runners ask for these by contacting us, not on the website</p>
      </div>
      <ul className="divide-y divide-border">
        {refunds.map((o) => {
          const r = o.refund!, [label, tone] = refundChip[r.status];
          return (
            <li key={`r-${o.id}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
              <div className="min-w-0 space-y-1.5">
                <p className="flex flex-wrap items-center gap-2 font-medium"><RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />Refund · {o.id} · {o.buyerName}<Chip label={label} tone={tone} /></p>
                <p className="text-muted-foreground">{baht(r.amount)} ({refundBasis(r, baht(o.amount), baht)}) · {r.reason}</p>
                <p className="text-xs text-muted-foreground">{r.afterPayout ? "Money already transferred to you" : "Money still held by MyTrails"}{r.deductFromRound ? ` · deducted from the ${dayMonth(r.deductFromRound)} payout` : ""}</p>
                <p className="text-xs text-muted-foreground">Pay to {bankName(r.payTo.bank)} {r.payTo.accountNumber} · {r.payTo.accountName}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {r.status === "approved" && <>
                  {financePaysInAdmin
                    ? <p className="max-w-[220px] text-right text-xs text-muted-foreground">In the MyTrails finance queue under Runner Refunds.</p>
                    : <Button size="sm" variant="outline" onClick={() => onRefundStatus(o, "refunded")}>Demo: finance pays the runner</Button>}
                  <Button size="sm" variant="ghost" onClick={() => onRefundStatus(o, "cancelled")}>Cancel</Button>
                </>}
              </div>
            </li>
          );
        })}
        {changes.map((o) => {
          const d = o.distanceChange!, net = changeNet(d), [label, tone] = d.refund?.status === "approved" ? ["Distance changed · waiting for MyTrails to pay", "bg-warning/10 text-warning"] : distanceChip[d.status];
          return (
            <li key={`d-${o.id}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
              <div className="min-w-0 space-y-1.5">
                <p className="flex flex-wrap items-center gap-2 font-medium"><ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground" />Distance · {o.id} · {o.buyerName}<Chip label={label} tone={tone} /></p>
                <p className="flex flex-wrap items-center gap-1.5 text-muted-foreground">{d.from}<ArrowRight className="h-3.5 w-3.5" />{d.to} · {net > 0 ? `runner pays ${baht(net)}` : net < 0 ? `runner gets back ${baht(-net)}` : "no payment"}{d.fee ? ` (includes ${baht(d.fee)} fee)` : ""}</p>
                {d.status === "awaiting_payment" && <p className="text-xs text-muted-foreground">Emailed {o.buyerEmail} · runner stays on {d.from} until paid{d.payBy ? ` · pay by ${shortDate(d.payBy)}` : ""}</p>}
                {d.refund && <p className="text-xs text-muted-foreground">Pay to {bankName(d.refund.payTo.bank)} {d.refund.payTo.accountNumber} · {d.refund.payTo.accountName}{d.refund.deductFromRound ? ` · deducted from the ${dayMonth(d.refund.deductFromRound)} payout` : ""}</p>}
                {d.status === "completed" && <p className="text-xs text-muted-foreground">Reassign the BIB number in BIB Assignment.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {d.refund?.status === "approved" && (financePaysInAdmin
                  ? <p className="max-w-[220px] text-right text-xs text-muted-foreground">In the MyTrails finance queue under Runner Refunds.</p>
                  : <Button size="sm" variant="outline" onClick={() => onDistanceRefundPaid(o)}>Demo: finance pays the runner</Button>)}
                {d.status === "awaiting_payment" && <>
                  <Button size="sm" onClick={() => onDistanceStatus(o, "completed")}>Record payment received</Button>
                  <Button size="sm" variant="outline" onClick={() => toast({ title: "Email sent again", description: `Payment details for ${baht(net)} went to ${o.buyerEmail}.` })}>Resend email</Button>
                  <Button size="sm" variant="ghost" onClick={() => onDistanceStatus(o, "cancelled")}>Cancel</Button>
                </>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
