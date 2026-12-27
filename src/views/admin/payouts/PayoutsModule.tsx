import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { eventCalculation } from "@/lib/payout-scheduled/calculation";
import { reduceScheduledEvent } from "@/lib/payout-scheduled/workflow";
import { useLinkedOrders } from "@/hooks/data/useLinkedOrders";
import { LINKED_LEDGER_EVENT_ID, LINKED_ORGANIZER_EVENT_ID, refundsAwaitingFinance } from "@/lib/linkedEvent";
import { saveCase } from "@/lib/moneyCases";
import type { Order } from "@/data/mockData";
import { useEventsStore } from "@/contexts/EventsContext";
import type { RunnerPayment } from "@/lib/runnerPayments";
import { freshLedger, loadLedger, payRunnerRefund, saveLedger, applyFeePolicy, syncLinkedSales } from "./ledgerStore";
import type { ScheduledAction, ScheduledActor, ScheduledDemoState } from "@/lib/payout-scheduled/types";
import { DEMO_NOW, OPERATOR, demoSeed } from "./seed";
import { date, exceptionsFor, money } from "./shared";
import { ClosingPage, CycleDetailPage, ExceptionsPage, PayoutQueuePage, RepaymentsPage, RunnerRefundsPage, StatementsPage, type BulkKind, type PayoutRow } from "./pages";

/**
 * Twice-monthly payouts (10th and 25th for every event) — agreed 25 Dec 2026; replaces the
 * one-payout-a-month model (7th or 22nd) from 29 Oct 2026. Runners pay the service fees, so
 * nothing is deducted from the organizer.
 * Mock data: the ledger lives in this browser only (localStorage), separate from the Supabase store.
 * Navigation is a path string ("/queue", "/event/:id/:cycle", "/exceptions", "/statements/:id/:cycle", "/closing/:id")
 * kept in the admin URL (?page=financials&view=...).
 */
export { PAYOUTS_STORAGE_KEY } from "./ledgerStore";
const fresh = freshLedger, load = loadLedger;

export const payoutsExceptionCount = () => exceptionsFor(load().state.events).filter(x => x.severity !== "info").length;

export const payoutsSections = [
  { id: "queue", label: "Payout Queue" },
  { id: "refunds", label: "Runner Refunds" },
  { id: "repayments", label: "Organizer Repayments" },
  { id: "exceptions", label: "Exceptions" },
  { id: "statements", label: "Statements" },
  { id: "closing", label: "Event Closing" },
] as const;
export const payoutsTitle = (view: string) => {
  const s = view.split("/").filter(Boolean)[0] ?? "queue";
  return ({ queue: "Payout Queue", event: "Payout Cycle", exceptions: "Exceptions", statements: "Organizer Statements", closing: "Event Account Closing", repayments: "Organizer Repayments", refunds: "Runner Refunds" } as Record<string, string>)[s] ?? "Payout Queue";
};

const actionLabels: Record<ScheduledAction["type"], string> = {
  "set-schedule": "Set payout day", "generate-cycle": "Open payout round", cutoff: "Run cutoff", submit: "Approve payout", approve: "Approve payout", return: "Send back to operator",
  "confirm-transfer": "Record confirmed bank transfer", "complete-zero": "Complete cycle without transfer", "bank-failed": "Mark transfer as failed", retry: "Retry transfer", "change-bank": "Change receiving account",
  "verify-bank": "Mark receiving account verified", "add-transaction": "Record money received or refunded", "set-closing-state": "Update event status", "close-event": "Close event account",
};

export default function PayoutsModule({ view, go, onExceptionCount, onOpenLegacy }: { view: string; go: (path: string) => void; onExceptionCount?: (n: number) => void; onOpenLegacy?: () => void }) {
  const [{ state, now }, setData] = useState(load);
  const actor: ScheduledActor = "operator";
  const [pending, setPending] = useState<{ action: ScheduledAction; eventId: string } | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const path = view || "/queue";
  useEffect(() => { setNotice(""); setError(""); window.scrollTo(0, 0); }, [path]);
  const [section, a, b] = path.split("/").filter(Boolean);
  const exceptions = exceptionsFor(state.events).filter(x => x.severity !== "info").length;
  useEffect(() => { onExceptionCount?.(exceptions); }, [exceptions, onExceptionCount]);

  const save = (next: { state: ScheduledDemoState; now: string }) => { setData(next); saveLedger(next); };
  // The linked organizer event: bring in sales the organizer side recorded, and know which
  // runner refunds are confirmed but not paid yet (they hold that event's payout).
  const { settings, cancelRegistration } = useEventsStore();
  const { orders: linkedOrders, refresh: refreshLinked } = useLinkedOrders();
  useEffect(() => {
    const synced = applyFeePolicy(syncLinkedSales({ state, now }, linkedOrders), settings.fee);
    if (synced.state !== state) save(synced);
    // Runs when the organizer's orders change; `state` is read fresh on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedOrders, settings.fee]);
  const unpaidRefunds = refundsAwaitingFinance(linkedOrders);
  const blocked = unpaidRefunds.length ? new Map([[LINKED_LEDGER_EVENT_ID, `${unpaidRefunds.length} runner refund${unpaidRefunds.length === 1 ? " is" : "s are"} approved and not paid yet. Pay ${unpaidRefunds.length === 1 ? "it" : "them"} first so this payout is correct.`]]) : new Map<string, string>();
  const payRefund = (payment: RunnerPayment) => {
    const { order } = payment;
    setError(""); setNotice("");
    try {
      save(payRunnerRefund({ state, now }, payment));
      const stamp = new Date(Date.parse(now) + 7 * 3600_000).toISOString().slice(0, 19).replace("T", " ");
      saveCase(LINKED_ORGANIZER_EVENT_ID, order.id, payment.kind === "refund" ? { refund: { ...order.refund!, status: "refunded" } } : { distanceChange: { ...order.distanceChange!, refund: { ...order.distanceChange!.refund!, status: "refunded" } } }, { timestamp: stamp, type: "payment", description: payment.kind === "refund" ? "การเงิน MyTrails คืนเงินให้นักวิ่งแล้ว" : "การเงิน MyTrails คืนส่วนต่างเปลี่ยนระยะให้นักวิ่งแล้ว", amount: payment.amount, actor: "MyTrails finance" });
      // A real registration: the runner's lookup shows Refunded and the seat goes back on sale.
      if (payment.kind === "refund" && order.registrationId) cancelRegistration(order.registrationId, order.refund!.amount);
      refreshLinked();
      setNotice(`Refund to ${order.buyerName} recorded as paid. ${payment.kind === "refund" ? "The organizer's order now shows Refunded." : "The runner stays registered on the new distance."}`);
    } catch (e) { setError(e instanceof Error ? e.message : "The refund could not be recorded."); }
  };
  const request = (action: ScheduledAction, eventId: string) => { setError(""); setNotice(""); setPending({ action, eventId }); };
  const apply = () => {
    if (!pending) return;
    const event = state.events.find(e => e.id === pending.eventId)!;
    try {
      const run = (e: typeof event, a: ScheduledAction) => reduceScheduledEvent(e, a, { actor: ["approve", "return"].includes(a.type) ? "approver" : "operator", actorId: OPERATOR, now, singleAdmin: true });
      // One admin: "submit" locks the amount and approves it in the same click.
      let updated = run(event, pending.action);
      if (pending.action.type === "submit") updated = run(updated, { type: "approve", cycleId: pending.action.cycleId });
      save({ now, state: { ...state, events: state.events.map(e => e.id === updated.id ? updated : e) } });
      setNotice(`${actionLabels[pending.action.type]} — saved.`);
      if (pending.action.type === "generate-cycle") go(`/event/${event.id}/${pending.action.cycleId}`);
    } catch (e) { setError(e instanceof Error ? e.message : "The action could not be completed."); }
    setPending(null);
  };
  const [bulk, setBulk] = useState<{ kind: BulkKind; rows: PayoutRow[] } | null>(null);
  const applyBulk = () => {
    if (!bulk) return;
    const run = (e: ScheduledDemoState["events"][number], a: ScheduledAction) => reduceScheduledEvent(e, a, { actor: a.type === "approve" ? "approver" : "operator", actorId: OPERATOR, now, singleAdmin: true });
    const day = now.slice(0, 10).replace(/-/g, ""), failed: string[] = [];
    let seq = 0, done = 0;
    const updates = new Map<string, ScheduledDemoState["events"][number]>();
    for (const { e: selected, c: cycle } of bulk.rows) {
      const e = state.events.find(event => event.id === selected.id);
      const c = e?.cycles.find(item => item.id === cycle.id);
      if (!e || !c) {
        failed.push(`${selected.name}: payout cycle no longer exists`);
        continue;
      }
      try {
        let next = e;
        if (bulk.kind === "approve") next = run(run(e, { type: "submit", cycleId: c.id }), { type: "approve", cycleId: c.id });
        else if ((c.snapshot?.calculation.payoutSatang ?? 0) > 0) next = run(e, { type: "confirm-transfer", cycleId: c.id, reference: `MT-${day}-${String(++seq).padStart(2, "0")}`, confirmedAt: now, evidenceName: `mytrails-bulk-payout-${now.slice(0, 10)}.csv` });
        else next = run(e, { type: "complete-zero", cycleId: c.id });
        updates.set(e.id, next);
        done++;
      } catch (err) { failed.push(`${e.name}: ${err instanceof Error ? err.message : "failed"}`); }
    }
    save({ now, state: { ...state, events: state.events.map(e => updates.get(e.id) ?? e) } });
    setBulk(null);
    if (failed.length) setError(`${done} done. Not completed — ${failed.join(" · ")}`);
    else setNotice(bulk.kind === "approve" ? `${done} payouts approved and locked for transfer.` : `${done} transfers recorded from the bank upload. Statements are ready for organizers.`);
  };
  const reset = () => { save(applyFeePolicy(syncLinkedSales(fresh(), linkedOrders), settings.fee)); setError(""); setNotice("Payout data reset to the starting point. Refunds and distance changes the organizer opened are kept."); go("/queue"); };

  const event = section === "event" ? state.events.find(e => e.id === a) : undefined;
  const cycle = event ? (b ? event.cycles.find(c => c.id === b) : event.cycles.at(-1)) : undefined;
  const page = () => {
    switch (section) {
      case "event": return event ? <CycleDetailPage key={`${event.id}-${cycle?.id}`} event={event} cycle={cycle} actor={actor} now={now} go={go} blockedReason={blocked.get(event.id)}
        onAction={act => request(act, event.id)}
        onAdvancePayoutDate={() => cycle && save({ state, now: new Date(Math.max(Date.parse(now), Date.parse(cycle.window.payoutDate + "T05:00:00Z"))).toISOString() })} />
        : <p className="text-sm text-muted-foreground">Payout record not found. <button className="underline" onClick={() => go("/queue")}>Back to the queue</button></p>;
      case "refunds": return <RunnerRefundsPage orders={linkedOrders} onPay={payRefund} go={go} />;
      case "repayments": return <RepaymentsPage events={state.events} go={go} now={now} onAction={request} />;
      case "exceptions": return <ExceptionsPage events={state.events} actor={actor} onAction={request} go={go} />;
      case "statements": return <StatementsPage events={state.events} eventId={a} cycleId={b} go={go} />;
      case "closing": return <ClosingPage events={state.events} eventId={a} actor={actor} now={now} onAction={request} go={go} />;
      default: return <PayoutQueuePage events={state.events} now={now} go={go} blockedIds={new Set(blocked.keys())} onBulk={(kind, rows) => { setError(""); setNotice(""); setBulk({ kind, rows }); }} />;
    }
  };
  const pendingEvent = pending && state.events.find(e => e.id === pending.eventId);

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
      <span>Sample payout data · today {date(now)} · no money moves</span>
      <span className="flex items-center gap-1">{onOpenLegacy && <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onOpenLegacy}>Previous payout models</Button>}
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={reset}><RotateCcw className="mr-1.5 h-3.5 w-3.5" />Reset data</Button></span>
    </div>
    {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
    {notice && !error && <p role="status" className="rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success">{notice}</p>}
    {page()}
    <Dialog open={Boolean(pending)} onOpenChange={o => !o && setPending(null)}><DialogContent>
      <DialogHeader><DialogTitle>{pending && actionLabels[pending.action.type]}</DialogTitle>
        <DialogDescription>{pendingEvent?.name} · signed in as {OPERATOR}.{pending?.action.type === "submit" && pendingEvent ? ` Payout ${money(eventCalculation(pendingEvent, pendingEvent.cycles.at(-1)?.window.cutoffAt).payoutSatang)} to ${pendingEvent.bankAccount}.` : ""}</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" onClick={() => setPending(null)}>Cancel</Button><Button onClick={apply}>Confirm</Button></DialogFooter>
    </DialogContent></Dialog>
    <Dialog open={Boolean(bulk)} onOpenChange={o => !o && setBulk(null)}><DialogContent>
      <DialogHeader><DialogTitle>{bulk?.kind === "approve" ? `Approve ${bulk?.rows.length} payouts` : `Record ${bulk?.rows.length} transfers`}</DialogTitle>
        <DialogDescription>{bulk?.kind === "approve" ? "Each amount is locked as shown in the queue. Events with exceptions are not included." : "Confirm the bank has processed the bulk upload. Each transfer gets the reference from the bank file."}</DialogDescription></DialogHeader>
      <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">{bulk?.rows.map(({ e, c, calc }) => (
        <li key={JSON.stringify([e.id, c.id])} className="flex justify-between gap-3"><span className="truncate">{e.name}</span><span className="tabular-nums">{money(calc.payoutSatang)}</span></li>
      ))}</ul>
      <DialogFooter><Button variant="outline" onClick={() => setBulk(null)}>Cancel</Button><Button onClick={applyBulk}>Confirm</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>;
}
