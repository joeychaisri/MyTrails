import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Banknote, CalendarDays, CheckCircle2, CircleDot, Clock3, Download, FileText, Landmark, Lock, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { eventCalculation } from "@/lib/payout-scheduled/calculation";
import { completedCycle, scheduledCloseEligibility } from "@/lib/payout-scheduled/workflow";
import { scheduledWindow } from "@/lib/payout-scheduled/schedule";
import type { ScheduledAction, ScheduledActor, ScheduledCycle, ScheduledEvent } from "@/lib/payout-scheduled/types";
import StatusGuide from "./StatusGuide";
import ScheduledOrganizerStatement from "./PayoutStatement";
import ScheduledEventClosing from "@/views/admin/payout-scheduled/ScheduledEventClosing";
import { GATEWAY_RATE, grossOf, Pill, stageMeta, statusMeta, StatusBadge, cycleCalc, date, dateTime, eventStatus, exceptionsFor, money, weekday, type ExceptionItem } from "./shared";

type Go = (path: string) => void;

/* ───────────────────────── Page 1 · Payout queue ───────────────────────── */

const filters = [
  { id: "all", label: "All" },
  { id: "review", label: "Awaiting review", match: ["review", "returned"] },
  { id: "ready", label: "Ready to transfer", match: ["ready"] },
  { id: "attention", label: "Needs attention", match: ["failed", "recovery"] },
  { id: "done", label: "Completed", match: ["paid", "fee-only", "no-payout", "closed"] },
] as const;

export type BulkKind = "approve" | "record";
export function cleanForApproval(e: ScheduledEvent) {
  const c = e.cycles.at(-1);
  return Boolean(c && !e.closed && ["review", "returned"].includes(c.status) && e.bankVerified && !e.pendingFinancialItems && eventCalculation(e, c.window.cutoffAt).recoveryDueSatang === 0);
}
export function readyToRecord(e: ScheduledEvent) { const c = e.cycles.at(-1); return Boolean(c && !e.closed && c.status === "ready"); }

function downloadBankFile(rows: { e: ScheduledEvent; c: ScheduledCycle; amount: number }[], day: string) {
  const header = ["Seq", "Receiving bank / account", "Account name", "Amount (THB)", "Reference", "Event"];
  const lines = rows.map((r, i) => [String(i + 1), r.e.bankAccount, r.e.organizer, (r.amount / 100).toFixed(2), `MT-${day.replace(/-/g, "")}-${String(i + 1).padStart(2, "0")}`, r.e.name]);
  const csv = [header, ...lines].map(l => l.map(v => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = `mytrails-bulk-payout-${day}.csv`; a.click(); URL.revokeObjectURL(url);
}

export function PayoutQueuePage({ events, now, go, onBulk }: { events: ScheduledEvent[]; now: string; go: Go; onBulk: (kind: BulkKind, ids: string[]) => void }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const exceptions = exceptionsFor(events);
  const attentionIds = new Set(exceptions.filter(x => x.severity !== "info").map(x => x.event.id));
  const today = now.slice(0, 10);
  // A "run" is one payout date. Every cycle belongs to exactly one run.
  const allCycles = events.flatMap(e => e.closed && !e.cycles.length ? [] : e.cycles.map(c => ({ e, c, calc: cycleCalc(e, c) })));
  const runDates = [...new Set(allCycles.map(x => x.c.window.payoutDate))].sort();
  const openRun = runDates.find(d => allCycles.some(x => x.c.window.payoutDate === d && !completedCycle(x.c) && d >= today)) ?? runDates.at(-1) ?? today;
  const [run, setRun] = useState(openRun);
  const inRun = allCycles.filter(x => x.c.window.payoutDate === run);
  const pendingRun = inRun.filter(x => !completedCycle(x.c) && !x.e.closed);
  const paidRun = inRun.filter(x => completedCycle(x.c));
  // Carried over = an earlier payout date that has already passed and is still unpaid. Shown on the current run only.
  const overdue = run === openRun ? allCycles.filter(x => x.c.window.payoutDate < run && x.c.window.payoutDate < today && !completedCycle(x.c) && !x.e.closed) : [];
  const runEventIds = new Set([...inRun, ...overdue].map(x => x.e.id));
  const stage = pendingRun.some(x => x.c.status === "open") ? { label: "Estimate", tone: "border-border bg-muted text-muted-foreground", note: `Still changing until cutoff ${dateTime(pendingRun.find(x => x.c.status === "open")!.c.window.cutoffAt)}` }
    : pendingRun.some(x => ["review", "returned", "recovery"].includes(x.c.status)) ? { label: "Final · to review", tone: "border-warning/50 bg-warning/10 text-warning", note: "Cutoff passed — amounts no longer change" }
    : pendingRun.length ? { label: "Locked", tone: "border-primary/40 bg-primary/10 text-primary", note: "Approved amounts, waiting for transfer" }
    : { label: "Done", tone: "border-success/40 bg-success/10 text-success", note: "Every payout in this run is completed" };
  // Cash position of the MyTrails holding account (all amounts net of gateway fees).
  const totals = events.reduce((t, e) => {
    const all = eventCalculation(e), committed = e.cycles.flatMap(c => c.committed ? [c.committed] : []);
    t.balance += all.salesSatang - all.refundsSatang + all.repaymentsSatang - committed.reduce((s, c) => s + c.transferredSatang + c.feeDeductedSatang, 0);
    t.owed += all.recoveryDueSatang; return t;
  }, { balance: 0, owed: 0 });
  const sum = (xs: typeof allCycles, k: "payoutSatang" | "feeToDeductSatang") => xs.reduce((s, x) => s + x.calc[k], 0);
  const dueRun = sum(pendingRun, "payoutSatang"), feesRun = sum(pendingRun, "feeToDeductSatang"), dueOverdue = sum(overdue, "payoutSatang");
  const paidAmount = paidRun.reduce((s, x) => s + (x.c.committed?.transferredSatang ?? 0), 0);
  const later = totals.balance - dueRun - feesRun - dueOverdue;
  const clean = events.filter(e => runEventIds.has(e.id) && cleanForApproval(e)), ready = events.filter(e => runEventIds.has(e.id) && readyToRecord(e));
  const readyRows = ready.map(e => ({ e, c: e.cycles.at(-1)!, amount: cycleCalc(e, e.cycles.at(-1)).payoutSatang }));
  const cleanTotal = clean.reduce((s, e) => s + cycleCalc(e, e.cycles.at(-1)).payoutSatang, 0);
  const readyTotal = readyRows.reduce((s, r) => s + r.amount, 0);
  const visible = events.filter(e => {
    if (e.cycles.length && !runEventIds.has(e.id)) return false;
    if (filter === "all") return true;
    if (filter === "attention") return attentionIds.has(e.id);
    const f = filters.find(x => x.id === filter)!;
    return "match" in f && (f.match as readonly string[]).includes(eventStatus(e));
  });
  const upcoming = useMemo(() => {
    const months = ["2026-11", "2026-12", "2027-01"];
    return months.flatMap(m => ([7, 22] as const).map(d => ({ day: d, ...scheduledWindow(m, d) })))
      .filter(w => w.payoutDate >= today).slice(0, 4)
      .map(w => ({ ...w, count: events.filter(e => !e.closed && e.policy.payDay === w.day && e.cycles.length > 0).length }));
  }, [events, today]);

  const seg = (v: number) => `${Math.max(0, (v / Math.max(totals.balance, 1)) * 100)}%`;
  return <div className="space-y-6">
    <Card><CardHeader className="space-y-3 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="flex items-center gap-2 text-base"><Landmark className="h-4 w-4 text-primary" />MyTrails holding account · KBank ···0001</CardTitle>
        <span className="flex items-center gap-1.5 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" />Matches bank statement · imported {date(now)} 06:00</span></div>
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">Payout run</span>
        {runDates.map(d => <Button key={d} size="sm" variant={run === d ? "default" : "outline"} onClick={() => setRun(d)}>{weekday(d)} {date(d)}{d === openRun ? " · next" : ""}</Button>)}
        <Pill className="ml-auto" label={stage.label} tone={stage.tone} tip={Object.values(stageMeta).find(m => m.label === stage.label)!.meaning} /></div>
      <p className="text-xs text-muted-foreground">{stage.note}. A run includes every event whose payout date is {date(run)}.</p>
    </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[
          { label: "Balance in account", value: totals.balance, note: "Today, after gateway fees and earlier payouts", tone: "" },
          { label: "To pay in this run", value: dueRun, note: `${pendingRun.filter(x => x.calc.payoutSatang > 0).length} transfers pending`, tone: "bg-primary" },
          { label: "Already paid in this run", value: paidAmount, note: `${paidRun.length} payouts completed`, tone: "" },
          { label: "MyTrails fees in this run", value: feesRun, note: "Still to collect · ฿15/runner, min. 500", tone: "bg-success" },
          { label: "Held for other runs", value: later, note: totals.owed ? `After ${money(totals.owed)} advanced for refunds` : "Money for future payout dates", tone: "bg-muted-foreground/40" },
        ].map(k => <div key={k.label}><p className="flex items-center gap-2 text-sm text-muted-foreground">{k.tone && <span className={cn("h-2.5 w-2.5 rounded-sm", k.tone)} />}{k.label}</p><p className="mt-1 text-xl font-bold tabular-nums">{money(k.value)}</p></div>)}</div>
        <div className="flex h-3 overflow-hidden rounded-full bg-muted"><div className="bg-primary" style={{ width: seg(dueRun) }} /><div className="bg-destructive/70" style={{ width: seg(dueOverdue) }} /><div className="bg-success" style={{ width: seg(feesRun) }} /><div className="bg-muted-foreground/40" style={{ width: seg(later) }} /></div>
      </CardContent></Card>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card><CardHeader className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>Payout queue</CardTitle><p className="text-xs text-muted-foreground">Each event is paid its full available balance on its payout day</p></div>
        <div className="flex flex-wrap items-center gap-2">{filters.map(f => <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "outline"} onClick={() => setFilter(f.id)}>{f.label}</Button>)}<span className="ml-auto"><StatusGuide /></span></div>
        {(clean.length > 0 || ready.length > 0) && <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3 md:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold">① Approve all clean payouts</p><p className="text-xs text-muted-foreground">{clean.length} events · {money(cleanTotal)} · verified account, no exceptions</p></div>
            <Button size="sm" disabled={!clean.length} onClick={() => onBulk("approve", clean.map(e => e.id))}>Approve {clean.length}</Button></div>
          <div className="flex flex-wrap items-center justify-between gap-2 md:border-l md:border-border md:pl-3"><div><p className="text-sm font-semibold">② Transfer in one bank upload</p><p className="text-xs text-muted-foreground">{ready.length} approved · {money(readyTotal)}</p></div>
            <div className="flex gap-2"><Button size="sm" variant="outline" disabled={!readyRows.some(r => r.amount > 0)} onClick={() => downloadBankFile(readyRows.filter(r => r.amount > 0), now.slice(0, 10))}><Download className="mr-1.5 h-4 w-4" />Bank file</Button>
              <Button size="sm" disabled={!ready.length} onClick={() => onBulk("record", ready.map(e => e.id))}>Record transfers</Button></div></div>
        </div>}
      </CardHeader><CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-3 font-medium">Event</th><th className="px-4 py-3 font-medium">Cycle</th><th className="px-4 py-3 text-right font-medium">Platform fee</th><th className="px-4 py-3 text-right font-medium">Payout</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3" />
          </tr></thead>
          <tbody>{visible.map(e => {
            const c = e.cycles.at(-1), calc = c ? cycleCalc(e, c) : eventCalculation(e);
            const shown = c?.committed ? { fee: c.committed.feeDeductedSatang, pay: c.committed.transferredSatang } : { fee: calc.feeToDeductSatang, pay: calc.payoutSatang };
            return <tr key={e.id} className="cursor-pointer border-b border-border transition-colors hover:bg-muted/30" onClick={() => go(`/event/${e.id}`)}>
              <td className="px-4 py-3"><p className="font-semibold">{e.name}</p><p className="text-xs text-muted-foreground">{e.organizer} · {calc.paidParticipants.toLocaleString()} paid runners</p></td>
              <td className="px-4 py-3 text-xs">{c ? <><p className="font-medium">Pay {date(c.window.payoutDate)}</p><p className="text-muted-foreground">Cutoff {date(c.window.cutoffAt)}</p></> : <span className="text-muted-foreground">Day {e.policy.payDay} · not started</span>}</td>
              <td className="px-4 py-3 text-right tabular-nums">{money(shown.fee)}</td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums">{calc.recoveryDueSatang > 0 ? <span className="text-destructive">−{money(calc.recoveryDueSatang)}</span> : money(shown.pay)}</td>
              <td className="px-4 py-3"><div className="flex items-center gap-1.5"><StatusBadge status={eventStatus(e)} />{attentionIds.has(e.id) && eventStatus(e) !== "failed" && eventStatus(e) !== "recovery" && <AlertTriangle className="h-4 w-4 text-warning" aria-label="Has exception" />}</div></td>
              <td className="px-4 py-3 text-right"><ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" /></td>
            </tr>;
          })}</tbody>
        </table>
        {!visible.length && <p className="p-6 text-sm text-muted-foreground">No events match this filter.</p>}
      </CardContent></Card>

      <div className="space-y-6">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><CalendarDays className="h-4 w-4 text-primary" />Payout calendar</CardTitle></CardHeader><CardContent className="space-y-3">
          {upcoming.map(w => <div key={w.payoutDate + w.day} className={cn("flex items-center gap-3 rounded-lg border border-border p-3", w.payoutDate === now.slice(0, 10) && "border-primary/50 bg-primary/5")}>
            <div className="w-12 text-center"><p className="text-xs text-muted-foreground">{weekday(w.payoutDate)}</p><p className="text-lg font-bold leading-none">{w.payoutDate.slice(8)}</p></div>
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">{date(w.payoutDate)}</p><p className="text-xs text-muted-foreground">Day-{w.day} schedule · cutoff {date(w.cutoffAt)}</p></div>
            <Badge variant="secondary">{w.count}</Badge>
          </div>)}
        </CardContent></Card>
        <Card><CardContent className="space-y-2 p-5 text-sm"><p className="font-semibold">How monthly payouts work</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Organizer picks a payout day: the <strong className="text-foreground">7th</strong> (cutoff at month-end) or the <strong className="text-foreground">22nd</strong> (cutoff on the 15th). The date is fixed — weekends and holidays included.</li>
            <li>Each payout transfers everything collected up to cutoff, minus refunds and the platform fee.</li>
            <li>Platform fee: ฿15 per paid runner, minimum 500 runners. If money is short, the rest carries forward.</li>
            <li>One admin reviews, approves and records the transfer.</li>
          </ul></CardContent></Card>
      </div>
    </div>
  </div>;
}

/* ───────────────────────── Page 2 · Cycle detail ───────────────────────── */

const steps = ["Cutoff", "Review & approve", "Transfer", "Completed"];
function stepIndex(c?: ScheduledCycle) {
  if (!c) return -1;
  return ({ open: 0, review: 1, returned: 1, recovery: 1, approval: 1, ready: 2, failed: 2, paid: 4, "fee-only": 4, "no-payout": 4 } as const)[c.status];
}

function Waterfall({ event, cycle }: { event: ScheduledEvent; cycle?: ScheduledCycle }) {
  const b = cycleCalc(event, cycle);
  const adj = b.postCutoffRefundAdjustmentSatang ?? 0;
  // This-cycle view: only money that arrived between the previous paid cycle's cutoff and this cutoff.
  const prevCut = event.cycles.filter(c => c.committed && cycle && c.window.cutoffAt < cycle.window.cutoffAt).map(c => Date.parse(c.window.cutoffAt)).reduce((m, x) => Math.max(m, x), -Infinity);
  const cut = cycle ? Date.parse(cycle.window.cutoffAt) : Infinity;
  const inWin = event.transactions.filter(t => Date.parse(t.settledAt) > prevCut && Date.parse(t.settledAt) <= cut);
  const sumKind = (k: string) => inWin.filter(t => t.kind === k).reduce((x, t) => x + t.amountSatang, 0);
  const salesNet = sumKind("sale"), refunds = sumKind("refund"), repay = sumKind("repayment");
  const newRunners = inWin.filter(t => t.kind === "sale").length;
  const carried = b.cashBalanceSatang + adj - (salesNet - refunds + repay); // balance left from earlier cycles (+) or owed (−)
  const gross = grossOf(salesNet), gateway = gross - salesNet;
  const base = Math.max(gross + repay + Math.max(carried, 0), 1);
  const pct = (v: number) => { if (base <= 1) return "—"; const x = (v / base) * 100; return x === 0 ? "0%" : x < 0.1 ? "<0.1%" : `${x.toFixed(x < 10 ? 1 : 0)}%`; };
  const counted = Math.max(b.paidParticipants, 500);
  const feeFormula = `${counted.toLocaleString()} runners${b.paidParticipants < 500 ? " (minimum 500)" : ""} × ฿15 = ${money(b.feeDueSatang)}${b.feeCollectedSatang ? ` − ${money(b.feeCollectedSatang)} already deducted` : ""}${b.feeOutstandingSatang ? ` − ${money(b.feeOutstandingSatang)} carried forward` : ""}`;

  // Where this cycle's money goes — one bar, segments add up to 100% of money in.
  const segments = [
    { key: "payout", label: "Payout this cycle", value: b.payoutSatang, tone: "bg-primary" },
    { key: "refund", label: "Refunds", value: refunds + adj + Math.max(-carried, 0), tone: "bg-destructive/70" },
    { key: "gateway", label: "Gateway fee", value: gateway, tone: "bg-warning/70" },
    { key: "fee", label: "MyTrails fee", value: b.feeToDeductSatang, tone: "bg-success" },
  ].filter(x => x.value > 0);
  const total = Math.max(segments.reduce((t, x) => t + x.value, 0), base);

  type Row = { label: string; value: number; sign: 1 | -1; hint?: string; tone?: string };
  const rows: Row[] = [
    ...(carried > 0 ? [{ label: "Balance carried from earlier cycles", value: carried, sign: 1 as const, hint: "Money left over from previous cycles, not yet paid out" }] : []),
    { label: "Collected from runners this cycle", value: gross, sign: 1, hint: `${newRunners.toLocaleString()} new paid registrations since ${Number.isFinite(prevCut) ? date(new Date(prevCut).toISOString()) : "registration opened"}` },
    ...(repay ? [{ label: "Organizer repayments", value: repay, sign: 1 as const, hint: "Paid back by the organizer this cycle" }] : []),
    { label: "Payment gateway fee", value: gateway, sign: -1, tone: "bg-warning/70", hint: `Omise ${(GATEWAY_RATE * 100).toFixed(2)}% · organizer's cost, deducted when the money arrives` },
    ...(refunds ? [{ label: "Refunds to runners", value: refunds, sign: -1 as const, tone: "bg-destructive/70" }] : []),
    ...(adj ? [{ label: "Refunds after cutoff", value: adj, sign: -1 as const, tone: "bg-destructive/70", hint: "Settled after cutoff, before this transfer" }] : []),
    ...(carried < 0 ? [{ label: "Owed from earlier cycles", value: -carried, sign: -1 as const, tone: "bg-destructive/70", hint: "Earlier refunds exceeded the money held" }] : []),
    { label: "MyTrails fee this cycle", value: b.feeToDeductSatang, sign: -1, tone: "bg-success", hint: feeFormula },
  ];

  return <div className="space-y-5">
    <div>
      <div className="flex h-5 overflow-hidden rounded-md bg-muted" role="img" aria-label="Where the collected money goes">
        {segments.map(x => <div key={x.key} className={cn("h-full border-r-2 border-card last:border-r-0", x.tone)} style={{ width: `${(x.value / total) * 100}%` }} title={`${x.label} · ${money(x.value)} · ${pct(x.value)}`} />)}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        {segments.map(x => <span key={x.key} className="flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded-sm", x.tone)} /><span className="text-muted-foreground">{x.label}</span><span className="font-semibold tabular-nums">{pct(x.value)}</span></span>)}
      </div>
      {b.recoveryDueSatang > 0 && <p className="mt-2 text-xs text-destructive">Money going out is {money(b.recoveryDueSatang)} more than the money collected this cycle, so the organizer owes the difference.</p>}
    </div>

    <table className="w-full text-sm">
      <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Item</th><th className="py-2 text-right font-medium">Amount</th><th className="w-24 py-2 text-right font-medium">% of collected</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.label} className="border-b border-border/60 align-top">
        <td className="py-2.5 pr-3"><p className="flex items-center gap-2">{r.tone && <span className={cn("h-2.5 w-2.5 shrink-0 rounded-sm", r.tone)} />}{r.label}</p>{r.hint && <p className={cn("mt-0.5 text-xs text-muted-foreground", r.tone && "pl-[18px]")}>{r.hint}</p>}</td>
        <td className={cn("whitespace-nowrap py-2.5 text-right tabular-nums", r.sign === -1 && r.value > 0 && "text-destructive")}>{r.sign === -1 && r.value > 0 ? "−" : ""}{money(r.value)}</td>
        <td className="py-2.5 text-right text-xs tabular-nums text-muted-foreground">{pct(r.value)}</td>
      </tr>)}</tbody>
      <tfoot><tr>
        <td className="pt-3 font-semibold"><span className="flex items-center gap-2"><span className={cn("h-2.5 w-2.5 rounded-sm", b.recoveryDueSatang ? "bg-destructive" : "bg-primary")} />{b.recoveryDueSatang ? "Organizer owes MyTrails" : "Payout to organizer this cycle"}</span></td>
        <td className={cn("whitespace-nowrap pt-3 text-right text-lg font-bold tabular-nums", b.recoveryDueSatang ? "text-destructive" : "text-primary")}>{money(b.recoveryDueSatang || b.payoutSatang)}</td>
        <td className="pt-3 text-right text-xs tabular-nums text-muted-foreground">{b.recoveryDueSatang ? "" : pct(b.payoutSatang)}</td>
      </tr></tfoot>
    </table>
    {b.feeOutstandingSatang > 0 && <p className="rounded-lg bg-warning/10 p-3 text-xs">Not enough money to cover the full fee. {money(b.feeOutstandingSatang)} carries forward to the next cycle.</p>}
  </div>;
}

function SourceTable({ event, cycle }: { event: ScheduledEvent; cycle?: ScheduledCycle }) {
  const cutoff = cycle ? Date.parse(cycle.window.cutoffAt) : Infinity;
  const groups = new Map<string, { kind: string; day: string; count: number; total: number }>();
  for (const t of event.transactions) {
    if (Date.parse(t.settledAt) > cutoff) continue;
    const day = t.settledAt.slice(0, 10), key = t.kind + day;
    const g = groups.get(key) ?? { kind: t.kind, day, count: 0, total: 0 };
    g.count++; g.total += t.amountSatang; groups.set(key, g);
  }
  const after = event.transactions.filter(t => Date.parse(t.settledAt) > cutoff).length;
  const label = { sale: "Registration payments", refund: "Refunds", repayment: "Organizer repayment" } as Record<string, string>;
  return <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-sm">
    <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="py-2 font-medium">Settled</th><th className="py-2 font-medium">Source</th><th className="py-2 text-right font-medium">Items</th><th className="py-2 text-right font-medium">Amount</th></tr></thead>
    <tbody>{[...groups.values()].sort((a, b) => a.day.localeCompare(b.day)).flatMap(g => [<tr key={g.kind + g.day} className="border-b border-border/60">
      <td className="py-2">{date(g.day)}</td><td className="py-2">{label[g.kind]} <span className="text-xs text-muted-foreground">· via {g.kind === "repayment" ? "bank transfer" : "Omise"}</span></td><td className="py-2 text-right tabular-nums">{g.count}</td>
      <td className={cn("py-2 text-right tabular-nums", g.kind === "refund" && "text-destructive")}>{g.kind === "refund" ? "−" : ""}{money(g.kind === "sale" ? grossOf(g.total) : g.total)}</td></tr>,
      ...(g.kind === "sale" ? [<tr key={"fee" + g.day} className="border-b border-border/60 text-muted-foreground"><td className="py-2" /><td className="py-2 text-xs">Gateway fee {(GATEWAY_RATE * 100).toFixed(2)}% · net settled {money(g.total)}</td><td /><td className="py-2 text-right text-xs tabular-nums text-destructive">−{money(grossOf(g.total) - g.total)}</td></tr>] : [])])}</tbody>
  </table>{after > 0 && <p className="mt-2 text-xs text-muted-foreground">{after} transactions after cutoff roll into the next cycle.</p>}</div>;
}

export function CycleDetailPage({ event, cycle, actor, now, onAction, onAdvancePayoutDate, go }: { event: ScheduledEvent; cycle?: ScheduledCycle; actor: ScheduledActor; now: string; onAction: (a: ScheduledAction) => void; onAdvancePayoutDate: () => void; go: Go }) {
  const [reference, setReference] = useState(() => `KB-${(cycle?.id ?? "nov").slice(0, 3).toUpperCase()}-${event.bankAccount.slice(-4)}`), [evidence, setEvidence] = useState("transfer-slip-sample.pdf"), [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(() => new Date(Date.parse(now) + 7 * 3600_000).toISOString().slice(0, 16));
  const isOp = actor === "operator", b = cycleCalc(event, cycle), si = stepIndex(cycle);
  const latest = event.cycles.at(-1), allDone = event.cycles.every(completedCycle);
  const nextMonth = (() => { const d = new Date((latest?.window.payoutDate ?? "2026-10-07") + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); })();
  const act = (type: "cutoff" | "submit" | "approve" | "complete-zero" | "retry") => cycle && onAction({ type, cycleId: cycle.id });
  const roleHint = (_need: ScheduledActor) => null;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><button className="text-sm text-muted-foreground hover:text-foreground" onClick={() => go("/queue")}>← Payout queue</button>
        <h2 className="mt-2 text-2xl font-bold">{event.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{event.organizer} · Payout day {event.policy.payDay} · {event.bankAccount} {event.bankVerified ? <span className="text-success">· Verified</span> : <span className="text-destructive">· Not verified</span>}</p></div>
      <StatusBadge status={eventStatus(event)} className="text-sm" />
    </div>

    {event.cycles.length > 0 && <div className="flex flex-wrap gap-2">{event.cycles.map(c => <Button key={c.id} size="sm" variant={cycle?.id === c.id ? "default" : "outline"} onClick={() => go(`/event/${event.id}/${c.id}`)}>{date(c.window.payoutDate)}</Button>)}</div>}

    {!cycle ? <Card><CardHeader><CardTitle>Choose the payout day</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-sm text-muted-foreground">The organizer selected a schedule at sign-up. It locks after the first cycle opens.</p>
      <div className="grid gap-3 sm:grid-cols-2">{([7, 22] as const).map(d => <button key={d} disabled={!isOp} onClick={() => onAction({ type: "set-schedule", payDay: d })} className={cn("rounded-xl border p-4 text-left transition-colors", event.policy.payDay === d ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40")}>
        <p className="font-semibold">Every {d}th</p><p className="mt-1 text-xs text-muted-foreground">{d === 7 ? "Covers money settled up to the end of the previous month" : "Covers money settled up to the 15th"}</p></button>)}</div>
      <Button disabled={!isOp} onClick={() => onAction({ type: "generate-cycle", cycleId: "nov-2026", payoutMonth: "2026-11" })}>Open first cycle</Button>{roleHint("operator")}
    </CardContent></Card> : <>
      <Card><CardContent className="p-5"><ol className="grid grid-cols-4 gap-2">{steps.map((s, i) => {
        const done = si > i || si === 4, current = si === i, failed = current && cycle.status === "failed";
        return <li key={s} className="flex flex-col items-center gap-2 text-center">
          <div className="flex w-full items-center">{i > 0 && <div className={cn("h-0.5 flex-1", si >= i ? "bg-primary" : "bg-border")} />}
            <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold", done ? "border-primary bg-primary text-primary-foreground" : failed ? "border-destructive text-destructive" : current ? "border-primary text-primary" : "border-border text-muted-foreground")}>{done ? <CheckCircle2 className="h-4 w-4" /> : failed ? "!" : i + 1}</span>
            {i < 3 && <div className={cn("h-0.5 flex-1", si > i ? "bg-primary" : "bg-border")} />}</div>
          <span className={cn("text-xs", current ? "font-semibold" : "text-muted-foreground")}>{s}</span></li>;
      })}</ol></CardContent></Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>How the payout is calculated</CardTitle>
            <Badge variant="outline"><Lock className="mr-1 h-3 w-3" />{cycle.committed ? "Final · paid" : cycle.snapshot ? "Locked snapshot" : "Live preview"}</Badge></div>
            <p className="text-sm text-muted-foreground">{(() => { const prev = event.cycles.filter(c => c.committed && c.window.cutoffAt < cycle.window.cutoffAt).at(-1); return prev ? `New money settled after ${date(prev.window.cutoffAt)} up to ${dateTime(cycle.window.cutoffAt)}` : `Money settled up to ${dateTime(cycle.window.cutoffAt)}`; })()} · pays {weekday(cycle.window.payoutDate)} {date(cycle.window.payoutDate)}</p></CardHeader>
            <CardContent><Waterfall event={event} cycle={cycle} /></CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Source transactions</CardTitle></CardHeader><CardContent><SourceTable event={event} cycle={cycle} /></CardContent></Card>
          {cycle.previousSnapshots?.length ? <Card><CardHeader><CardTitle className="text-base">Earlier snapshot vs now</CardTitle></CardHeader><CardContent><table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 font-medium">Item</th><th className="py-1 text-right font-medium">Before</th><th className="py-1 text-right font-medium">Now</th></tr></thead><tbody>{([["Refunds", "refundsSatang"], ["Platform fee", "feeToDeductSatang"], ["Payout", "payoutSatang"]] as const).map(([l, k]) => { const old = cycle.previousSnapshots!.at(-1)!.calculation[k]; return <tr key={k} className="border-t border-border"><td className="py-2">{l}</td><td className="py-2 text-right tabular-nums text-muted-foreground">{money(old)}</td><td className={cn("py-2 text-right font-semibold tabular-nums", old !== b[k] && "text-warning")}>{money(b[k])}</td></tr>; })}</tbody></table></CardContent></Card> : null}
        </div>

        <div className="space-y-6">
          <Card className="border-primary/30"><CardHeader><CardTitle className="text-base">Next step</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
            {cycle.returnReason && !completedCycle(cycle) && <p className="flex gap-2 rounded-lg bg-warning/10 p-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />{cycle.returnReason}</p>}
            {event.closed && <p className="text-muted-foreground">This event account is closed.</p>}
            {!event.closed && cycle.status === "open" && <><p>Cycle is still collecting money. Cutoff {dateTime(cycle.window.cutoffAt)}.</p><Button className="w-full" disabled={!isOp} onClick={() => act("cutoff")}>Run cutoff</Button>{roleHint("operator")}</>}
            {!event.closed && ["review", "returned"].includes(cycle.status) && <><p>Check the amount and the receiving account. Approving locks this amount for transfer.</p>
              {!event.bankVerified && <p className="text-destructive">Receiving account must be verified first.</p>}
              {event.pendingFinancialItems > 0 && <p className="text-destructive">An unmatched bank credit must be resolved first.</p>}
              <Button className="w-full" disabled={!isOp || !event.bankVerified || Boolean(event.pendingFinancialItems)} onClick={() => act("submit")}>Approve payout {money(b.payoutSatang)}</Button>{roleHint("operator")}
              {!event.bankVerified && <Button variant="outline" className="w-full" disabled={!isOp} onClick={() => onAction({ type: "verify-bank" })}>Mark account verified</Button>}
              {event.pendingFinancialItems > 0 && <Button variant="outline" className="w-full" onClick={() => go("/exceptions")}>Open exceptions</Button>}</>}
            {!event.closed && cycle.status === "recovery" && <><p>Refunds exceed the money held. Collect the balance from the organizer before this cycle can close.</p><Button className="w-full" onClick={() => go(`/closing/${event.id}`)}>Record organizer repayment</Button></>}
            {!event.closed && cycle.status === "approval" && <><p>Amount locked on {dateTime(cycle.snapshot!.preparedAt)}.</p><Button className="w-full" onClick={() => act("approve")}>Approve payout {money(b.payoutSatang)}</Button></>}
            {!event.closed && cycle.status === "ready" && b.payoutSatang === 0 && <><p>Nothing to transfer — the fee absorbed all available money.</p><Button className="w-full" disabled={!isOp} onClick={() => act("complete-zero")}>Complete without transfer</Button>{roleHint("operator")}</>}
            {!event.closed && cycle.status === "ready" && b.payoutSatang > 0 && <>
              <p>Approved {cycle.approvedAt ? dateTime(cycle.approvedAt) : ""}. Transfer <strong>{money(b.payoutSatang)}</strong> to {cycle.snapshot?.bankAccount}, then record the bank confirmation.</p>
              <label className="block text-xs text-muted-foreground" htmlFor="ref">Bank reference</label><Input id="ref" value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. KB-NOV-0142" />
              <label className="block text-xs text-muted-foreground" htmlFor="cf">Confirmed at (Bangkok)</label><Input id="cf" type="datetime-local" value={confirmed} onChange={e => setConfirmed(e.target.value)} />
              <p className="text-xs text-muted-foreground">Transfer slip</p>
              <label htmlFor="ev" className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-sm hover:bg-muted/40"><FileText className="h-4 w-4 text-muted-foreground" /><span className="flex-1 truncate">{evidence}</span><span className="text-xs text-primary">Replace</span></label>
              <input id="ev" type="file" accept=".pdf,image/*" className="sr-only" onChange={e => e.target.files?.[0] && setEvidence(e.target.files[0].name)} />
              <Button className="w-full" disabled={!isOp || !reference.trim() || !evidence} onClick={() => onAction({ type: "confirm-transfer", cycleId: cycle.id, reference, evidenceName: evidence, confirmedAt: new Date(confirmed + ":00+07:00").toISOString() })}>Record confirmed transfer</Button>
              <Button variant="outline" className="w-full" disabled={!isOp} onClick={() => onAction({ type: "bank-failed", cycleId: cycle.id, reason: "Receiving bank rejected the transfer." })}>Bank rejected the transfer</Button>{roleHint("operator")}</>}
            {!event.closed && cycle.status === "failed" && <><p>Fix the cause with the organizer, then retry the same approved amount.</p><Button className="w-full" disabled={!isOp} onClick={() => act("retry")}>Retry transfer</Button>{roleHint("operator")}</>}
            {completedCycle(cycle) && <><p className="flex items-center gap-2 font-semibold text-success"><CheckCircle2 className="h-4 w-4" />{cycle.status === "paid" ? `Paid ${money(cycle.committed!.transferredSatang)}` : "Cycle completed without transfer"}</p>
              {cycle.transfer && <p className="text-xs text-muted-foreground">Ref {cycle.transfer.reference} · {dateTime(cycle.transfer.confirmedAt)}</p>}
              <Button variant="outline" className="w-full" onClick={() => go(`/statements/${event.id}/${cycle.id}`)}><FileText className="mr-2 h-4 w-4" />View organizer statement</Button>
              {!event.closed && allDone && (event.eventEnded && eventCalculation(event).cashBalanceSatang <= 0
                ? <p className="rounded-lg bg-muted p-3 text-xs">No further payouts — event finished and fully paid. <button className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => go(`/closing/${event.id}`)}>Close the event account →</button></p>
                : <p className="rounded-lg bg-muted p-3 text-xs">Next payout {date(scheduledWindow(nextMonth, event.policy.payDay).payoutDate)} · covers money settled until {date(scheduledWindow(nextMonth, event.policy.payDay).cutoffAt)}. The system opens it automatically — nothing to do now.</p>)}</>}
          </CardContent></Card>

          <Card><CardHeader><CardTitle className="text-base">Receiving account</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">
            <p className="flex items-center gap-2 font-medium"><Landmark className="h-4 w-4 text-muted-foreground" />{event.bankAccount}</p>
            <p className="text-xs text-muted-foreground">{event.organizer} · version {event.bankVersion}</p>
            <p className={cn("text-xs font-medium", event.bankVerified ? "text-success" : "text-destructive")}>{event.bankVerified ? "Verified account holder" : "Changed — verification required"}</p>
          </CardContent></Card>

          {!event.closed && <details className="rounded-xl border border-dashed border-border p-4 text-sm"><summary className="cursor-pointer font-medium">Demo controls · simulate outside events</summary>
            <div className="mt-3 flex flex-col gap-2">
              <Button size="sm" variant="outline" onClick={onAdvancePayoutDate}>Jump to payout date</Button>
              <Button size="sm" variant="outline" disabled={!isOp} onClick={() => onAction({ type: "add-transaction", transaction: { id: `extra-${Date.now()}`, registrationId: `extra-${Date.now()}`, kind: "sale", amountSatang: Math.round(120000 * (1 - GATEWAY_RATE)), settledAt: now } })}>New registration ฿1,200</Button>
              <Button size="sm" variant="outline" disabled={!isOp} onClick={() => onAction({ type: "add-transaction", transaction: { id: `refund-${Date.now()}`, kind: "refund", amountSatang: 3000000, settledAt: cycle.window.cutoffAt }})}>Refund ฿30,000 (before cutoff)</Button>
              <Button size="sm" variant="outline" disabled={!isOp} onClick={() => onAction({ type: "change-bank", account: event.bankAccount.includes("7001") ? "SCB ···4410" : "KBank ···7001" })}>Organizer changes bank account</Button>
            </div></details>}
        </div>
      </div>
    </>}

    <Card><CardHeader><CardTitle className="text-base">Activity history</CardTitle></CardHeader><CardContent>
      {event.activity.length ? <ol className="space-y-3 border-l border-border pl-4 text-sm">{[...event.activity].reverse().map((a, i) => <li key={i} className="relative"><CircleDot className="absolute -left-[22px] top-0.5 h-3 w-3 bg-card text-primary" /><p className="font-medium">{activityLabel(a.message)}</p><p className="text-xs text-muted-foreground">{a.actor} · {dateTime(a.at)}</p></li>)}</ol> : <p className="text-sm text-muted-foreground">No activity yet.</p>}
    </CardContent></Card>
  </div>;
}

function activityLabel(m: string) {
  const [type, ...rest] = m.split(" · ");
  const map: Record<string, string> = { "generate-cycle": "Cycle opened", cutoff: "Cutoff completed", submit: "Payout amount locked", approve: "Payout approved", return: "Sent back", "confirm-transfer": "Bank transfer confirmed", "complete-zero": "Completed without transfer", "bank-failed": "Bank transfer failed", retry: "Transfer retried", "change-bank": "Receiving account changed", "verify-bank": "Receiving account verified", "add-transaction": "Financial transaction recorded", "set-closing-state": "Event status updated", "close-event": "Event account closed", "set-schedule": "Payout day selected" };
  return [map[type] ?? type, ...rest].join(" · ");
}

/* ───────────────────────── Page 3 · Exceptions ───────────────────────── */

export function ExceptionsPage({ events, actor, onAction, go }: { events: ScheduledEvent[]; actor: ScheduledActor; onAction: (a: ScheduledAction, eventId: string) => void; go: Go }) {
  const items = exceptionsFor(events);
  const tone = { high: "border-destructive/30", medium: "border-warning/40", info: "" };
  const sevLabel = { high: "Blocks payout", medium: "Needs action", info: "For information" };
  const action = (x: ExceptionItem) => {
    const op = actor !== "operator";
    switch (x.kind) {
      case "failed": return <Button size="sm" disabled={op} onClick={() => onAction({ type: "retry", cycleId: x.cycle!.id }, x.event.id)}>Retry transfer</Button>;
      case "bank": return <Button size="sm" disabled={op} onClick={() => onAction({ type: "verify-bank" }, x.event.id)}>Mark account verified</Button>;
      case "unmatched": return <Button size="sm" disabled={op} onClick={() => onAction({ type: "set-closing-state", registrationClosed: x.event.registrationClosed, eventEnded: x.event.eventEnded, pendingFinancialItems: 0 }, x.event.id)}>Match to registration MT-4K9Q2D</Button>;
      case "recovery": return <Button size="sm" onClick={() => go(`/closing/${x.event.id}`)}>Record repayment</Button>;
      case "returned": return <Button size="sm" onClick={() => go(`/event/${x.event.id}`)}>Prepare again</Button>;
      default: return null;
    }
  };
  return <div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-3">{(["high", "medium", "info"] as const).map(s => <Card key={s}><CardContent className="p-5"><p className="text-sm text-muted-foreground">{sevLabel[s]}</p><p className="mt-2 text-2xl font-bold">{items.filter(x => x.severity === s).length}</p></CardContent></Card>)}</div>
    {items.length === 0 && <Card><CardContent className="flex items-center gap-2 p-6 text-sm"><CheckCircle2 className="h-4 w-4 text-success" />No open exceptions.</CardContent></Card>}
    {items.map(x => <Card key={x.key} className={cn(tone[x.severity])}><CardContent className="flex flex-wrap items-start justify-between gap-4 p-5">
      <div className="min-w-0 max-w-2xl"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{x.title}</p><Badge variant="outline">{sevLabel[x.severity]}</Badge></div>
        <p className="mt-1 text-sm text-muted-foreground">{x.event.name} · {x.event.organizer}</p><p className="mt-2 text-sm">{x.detail}</p></div>
      <div className="flex flex-wrap gap-2">{action(x)}<Button size="sm" variant="outline" onClick={() => go(`/event/${x.event.id}`)}>Open payout</Button></div>
    </CardContent></Card>)}
  </div>;
}

/* ───────────────────────── Page 4 · Statements ───────────────────────── */

export function StatementsPage({ events, eventId, cycleId, go }: { events: ScheduledEvent[]; eventId?: string; cycleId?: string; go: Go }) {
  const requested = eventId ? events.find(e => e.id === eventId) : undefined;
  const [org, setOrg] = useState<string>(() => requested?.organizer ?? "all");
  const organizers = [...new Set(events.filter(e => e.cycles.some(c => c.committed)).map(e => e.organizer))].sort();
  const rows = events.flatMap(e => e.cycles.filter(c => c.committed).map(c => ({ e, c }))).filter(r => org === "all" || r.e.organizer === org);
  const byOrg = [...new Set(rows.map(r => r.e.organizer))].map(o => ({ o, rows: rows.filter(r => r.e.organizer === o) }));
  const reqCycle = requested && cycleId ? requested.cycles.find(c => c.id === cycleId) : undefined;
  const notReady = Boolean(requested && cycleId && (!reqCycle || !reqCycle.committed));
  const sel = notReady ? undefined : rows.find(r => r.e.id === eventId && r.c.id === cycleId) ?? (eventId ? undefined : rows[0]);
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
    <Card><CardHeader className="space-y-3"><CardTitle className="text-base">Completed payouts</CardTitle>
      <select value={org} onChange={e => setOrg(e.target.value)} aria-label="Filter by organizer" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
        <option value="all">All organizers ({organizers.length})</option>{organizers.map(o => <option key={o} value={o}>{o}</option>)}</select>
    </CardHeader><CardContent className="space-y-4">
      {byOrg.map(g => <div key={g.o} className="space-y-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.o}</p>
        {g.rows.map(({ e, c }) => <button key={e.id + c.id} onClick={() => go(`/statements/${e.id}/${c.id}`)} className={cn("w-full rounded-lg border p-3 text-left transition-colors", sel && sel.e.id === e.id && sel.c.id === c.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40")}>
          <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold">{e.name}</p><p className="text-sm font-semibold tabular-nums">{money(c.committed!.transferredSatang)}</p></div>
          <p className="mt-1 text-xs text-muted-foreground">Paid {date(c.window.payoutDate)} · fee {money(c.committed!.feeDeductedSatang)}</p></button>)}</div>)}
      {!rows.length && <p className="text-sm text-muted-foreground">No completed payouts yet.</p>}
    </CardContent></Card>
    <div className="space-y-3">
      {notReady && requested && <Card><CardContent className="space-y-3 p-6 text-sm">
        <p className="font-semibold">Statement not ready yet — {requested.name} · {reqCycle ? date(reqCycle.window.payoutDate) : cycleId}</p>
        <p className="text-muted-foreground">A statement is created automatically when the transfer for this cycle is recorded. Current status: {reqCycle ? statusMeta[reqCycle.status].label : "cycle not opened"}.</p>
        <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => go(`/event/${requested.id}/${cycleId}`)}>Open this payout</Button>
          {requested.cycles.filter(c => c.committed).map(c => <Button key={c.id} size="sm" variant="outline" onClick={() => go(`/statements/${requested.id}/${c.id}`)}>View {date(c.window.payoutDate)} statement</Button>)}</div>
      </CardContent></Card>}
      {sel && <><p className="text-sm text-muted-foreground">This is the statement {sel.e.organizer} receives by email and on their Payouts page.</p><ScheduledOrganizerStatement event={sel.e} cycle={sel.c} /></>}
    </div>
  </div>;
}

/* ───────────────────────── Page 5 · Event closing ───────────────────────── */

export function ClosingPage({ events, eventId, actor, now, onAction, go }: { events: ScheduledEvent[]; eventId?: string; actor: ScheduledActor; now: string; onAction: (a: ScheduledAction, eventId: string) => void; go: Go }) {
  const list = events.filter(e => e.cycles.length > 0);
  const sel = list.find(e => e.id === eventId) ?? list.find(e => e.eventEnded) ?? list[0];
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
    <Card><CardHeader><CardTitle className="text-base">Event accounts</CardTitle></CardHeader><CardContent className="space-y-2">
      {list.map(e => { const el = scheduledCloseEligibility(e); return <button key={e.id} onClick={() => go(`/closing/${e.id}`)} className={cn("w-full rounded-lg border p-3 text-left transition-colors", sel?.id === e.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40")}>
        <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold">{e.name}</p>{e.closed ? <StatusBadge status="closed" /> : el.canClose ? <span className="text-xs font-semibold text-success">Ready to close</span> : <span className="text-xs text-muted-foreground">{el.reasons.length} open item{el.reasons.length > 1 ? "s" : ""}</span>}</div>
        <p className="mt-1 text-xs text-muted-foreground">{e.eventEnded ? "Event finished" : "Event upcoming / running"}</p></button>; })}
    </CardContent></Card>
    {sel && <div className="space-y-4">
      <Card><CardHeader><CardTitle className="text-base">{sel.name} · closing checklist</CardTitle></CardHeader><CardContent><ul className="space-y-2 text-sm">{[
        ["Registration closed", sel.registrationClosed], ["Event has finished", sel.eventEnded], ["No pending refunds or unmatched credits", !sel.pendingFinancialItems],
        ["All payout cycles completed", sel.cycles.every(completedCycle)], ["No money left to pay out", eventCalculation(sel).cashBalanceSatang <= 0], ["Organizer owes nothing", eventCalculation(sel).recoveryDueSatang === 0],
      ].map(([l, ok]) => <li key={String(l)} className="flex items-center gap-2">{ok ? <CheckCircle2 className="h-4 w-4 text-success" /> : <CircleDot className="h-4 w-4 text-muted-foreground" />}<span className={ok ? "" : "text-muted-foreground"}>{l}</span></li>)}</ul></CardContent></Card>
      <ScheduledEventClosing event={sel} actor={actor} now={now} onAction={a => onAction(a, sel.id)} />
    </div>}
  </div>;
}
