import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Download,
  FileCheck2,
  History,
  Landmark,
  LockKeyhole,
  ReceiptText,
  RefreshCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  WalletCards,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  finalNetPayout,
  finalTrueUpBalance,
  afterEventDeductions,
  monthlyCycleAmounts,
  overdueDays,
  payoutIssues,
  payoutDemoEvents,
  totalAdvanced,
  totalReserve,
  type AfterEventStatus,
  type MonthlyPayoutStatus,
  type PayoutDemoEvent,
} from "@/data/payoutDemoData";

export type PayoutWorkflowMode = "after-event" | "monthly";
type QueueFilter = "attention" | "ready" | "hold" | "overdue" | "paid" | "all";

const STORAGE_KEY = "mytrails-payout-workflow-demo-v4";

const money = (amount: number) =>
  new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 0 }).format(amount);

const afterLabel: Record<AfterEventStatus, string> = {
  upcoming: "Not yet eligible",
  hold: "Refund hold",
  blocked: "Blocked",
  review: "Finance review",
  approval: "Awaiting approval",
  ready: "Ready to transfer",
  paid: "Paid",
  failed: "Transfer failed",
};

const monthlyLabel: Record<MonthlyPayoutStatus, string> = {
  open: "Cycle open",
  blocked: "Blocked",
  review: "Finance review",
  approval: "Awaiting approval",
  ready: "Ready to transfer",
  paid: "Advance paid",
  "true-up": "Final true-up",
  "true-up-approval": "True-up awaiting approval",
  settled: "Settled",
  recovery: "Recovery required",
  "recovery-open": "Awaiting repayment",
  "recovery-partial": "Partially recovered",
  recovered: "Recovered",
};

const statusClass = (status: AfterEventStatus | MonthlyPayoutStatus) => {
  if (status === "paid" || status === "settled" || status === "recovered") return "bg-success/10 text-success border-success/30";
  if (status === "blocked" || status === "failed" || status === "recovery" || status === "recovery-open" || status === "recovery-partial") return "bg-destructive/10 text-destructive border-destructive/30";
  if (status === "ready" || status === "review" || status === "approval" || status === "true-up" || status === "true-up-approval") return "bg-primary/10 text-primary border-primary/30";
  return "bg-warning/10 text-warning-foreground border-warning/30";
};

const cloneSeed = () => JSON.parse(JSON.stringify(payoutDemoEvents)) as PayoutDemoEvent[];

function loadDemoEvents() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as PayoutDemoEvent[]) : cloneSeed();
  } catch {
    return cloneSeed();
  }
}

const downloadFile = (filename: string, content: string, type = "text/plain;charset=utf-8") => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;

const downloadCsv = (filename: string, rows: Array<Array<string | number>>) =>
  downloadFile(filename, rows.map((row) => row.map(csvCell).join(",")).join("\n"), "text/csv;charset=utf-8");

function MetricCard({ label, value, detail, icon: Icon, active, onClick }: { label: string; value: string; detail: string; icon: typeof Banknote; active?: boolean; onClick?: () => void }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>
        <span className="rounded-lg bg-muted p-2"><Icon className="h-4 w-4" /></span>
      </div>
    </>
  );
  const className = `rounded-xl border bg-card p-4 text-left shadow-sm ${active ? "border-primary ring-1 ring-primary" : "border-border"}`;
  return onClick ? <button type="button" onClick={onClick} className={`${className} transition-colors hover:bg-muted/30`}>{content}</button> : <div className={className}>{content}</div>;
}

function FinanceNotice({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
        <span><strong className="font-semibold text-foreground">Demo workspace</strong> · Actions are saved in this browser only; production records are not changed.</span>
      </div>
      <Button variant="ghost" size="sm" onClick={onReset}><RefreshCcw className="mr-2 h-4 w-4" />Reset demo data</Button>
    </div>
  );
}

function EmptyQueue() {
  return <div className="rounded-xl border border-dashed border-border py-14 text-center"><CheckCircle2 className="mx-auto h-9 w-9 text-success" /><p className="mt-3 font-semibold">Nothing needs attention in this view</p><p className="mt-1 text-sm text-muted-foreground">Change the filter to review another payout state.</p></div>;
}

function AfterEventDashboard({ events, onOpen }: { events: PayoutDemoEvent[]; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [search, setSearch] = useState("");
  const organizerCount = new Set(events.map((event) => event.organizer)).size;
  const blocked = events.filter((event) => event.afterStatus === "blocked" || event.afterStatus === "failed");
  const ready = events.filter((event) => event.afterStatus === "ready");
  const held = events.filter((event) => event.afterStatus === "hold");
  const paid = events.filter((event) => event.afterStatus === "paid");
  const openIssues = events.reduce((sum, event) => sum + payoutIssues(event, "after-event").filter((issue) => !issue.resolved).length, 0);
  const outstanding = events
    .filter((event) => event.afterStatus !== "paid")
    .reduce((sum, event) => sum + Math.max(0, finalNetPayout(event)), 0);

  const priority = (event: PayoutDemoEvent) => {
    if (event.afterStatus === "failed" || event.afterStatus === "blocked") return 0;
    if (overdueDays(event) > 0) return 1;
    if (["review", "approval", "ready"].includes(event.afterStatus)) return 2;
    if (event.afterStatus === "hold") return 3;
    if (event.afterStatus === "upcoming") return 4;
    return 5;
  };

  const visible = events
    .filter((event) => {
      const matchesText = `${event.event} ${event.organizer}`.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "all" ||
        (filter === "attention" && (["blocked", "failed", "review", "approval"].includes(event.afterStatus) || overdueDays(event) > 0)) ||
        (filter === "ready" && ["ready", "review", "approval"].includes(event.afterStatus)) ||
        (filter === "hold" && event.afterStatus === "hold") ||
        (filter === "overdue" && overdueDays(event) > 0) ||
        (filter === "paid" && event.afterStatus === "paid");
      return matchesText && matchesFilter;
    })
    .sort((a, b) => priority(a) - priority(b));

  const eventStateLabel: Record<PayoutDemoEvent["eventState"], string> = {
    upcoming: "Event upcoming",
    active: "Event active",
    ended: "Event ended",
    cancelled: "Event cancelled",
  };

  const nextAction = (event: PayoutDemoEvent, issueCount: number) => {
    if (event.afterStatus === "paid") return "View receipt";
    if (event.afterStatus === "hold") return "Review hold";
    if (event.afterStatus === "upcoming") return "View forecast";
    if (event.afterStatus === "failed") return "Retry transfer";
    if (issueCount) return `Resolve ${issueCount} issue${issueCount === 1 ? "" : "s"}`;
    if (event.afterStatus === "approval") return "Approve payout";
    if (event.afterStatus === "ready") return "Record transfer";
    return "Review settlement";
  };

  const exportReport = () => downloadCsv(
    "option-a-settlements.csv",
    [
      ["Event", "Organizer", "Event state", "Payout status", "Gross", "Deductions", "Final payout", "Due", "Open issues"],
      ...visible.map((event) => [
        event.event,
        event.organizer,
        eventStateLabel[event.eventState],
        afterLabel[event.afterStatus],
        event.gross,
        afterEventDeductions(event),
        finalNetPayout(event),
        event.afterDueDate,
        payoutIssues(event, "after-event").filter((issue) => !issue.resolved).length,
      ]),
    ],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">After-event payout policy</Badge>
            <span className="text-xs text-muted-foreground">{events.length} events · {organizerCount} organizers</span>
          </div>
          <h2 className="mt-2 text-2xl font-bold">Final settlements</h2>
          <p className="mt-1 text-sm text-muted-foreground">Review and pay each event after it ends, completes its refund hold, and clears finance checks.</p>
        </div>
        <Button variant="outline" onClick={exportReport}><Download className="mr-2 h-4 w-4" />Export current view</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Outstanding liability" value={money(outstanding)} detail={`${events.length - paid.length} open event records`} icon={Landmark} />
        <MetricCard label="Ready to transfer" value={money(ready.reduce((sum, event) => sum + finalNetPayout(event), 0))} detail={`${ready.length} event${ready.length === 1 ? "" : "s"} cleared`} icon={WalletCards} />
        <MetricCard label="Open exceptions" value={`${openIssues}`} detail={`Across ${blocked.length} blocked records`} icon={ShieldAlert} />
        <MetricCard label="Paid this month" value={money(paid.reduce((sum, event) => sum + finalNetPayout(event), 0))} detail={`${paid.length} completed settlement${paid.length === 1 ? "" : "s"}`} icon={Banknote} />
      </div>

      <Card>
        <CardHeader className="space-y-4 border-b border-border">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Event settlement records</CardTitle>
              <CardDescription>Event lifecycle and payout status are tracked separately on every record.</CardDescription>
            </div>
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event or organizer" className="pl-9" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["all", "attention", "hold", "ready", "overdue", "paid"] as QueueFilter[]).map((item) => {
              const label = item === "all" ? `All events (${events.length})` : item === "attention" ? `Needs action (${blocked.length})` : item === "hold" ? `In hold (${held.length})` : item === "ready" ? `Ready (${ready.length})` : item === "overdue" ? "Overdue" : `Paid (${paid.length})`;
              return <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)}>{label}</Button>;
            })}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? <div className="p-6"><EmptyQueue /></div> : (
            <div className="divide-y divide-border" role="list" aria-label="Event settlement records">
              {visible.map((event) => {
                const issueCount = payoutIssues(event, "after-event").filter((issue) => !issue.resolved).length;
                const lateDays = overdueDays(event);
                return (
                  <article key={event.id} role="listitem" className="p-4 transition-colors hover:bg-muted/20 sm:p-5">
                    <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
                      <div className="min-w-0 xl:w-[31%]">
                        <button type="button" onClick={() => onOpen(event.id)} className="text-left">
                          <h3 className="font-semibold leading-5 hover:text-primary">{event.event}</h3>
                          <p className="mt-1 text-xs text-muted-foreground">{event.organizer} · {event.eventDate}</p>
                        </button>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Badge variant="secondary">{eventStateLabel[event.eventState]}</Badge>
                          <Badge variant="outline" className={statusClass(event.afterStatus)}>{afterLabel[event.afterStatus]}</Badge>
                          {lateDays > 0 && <Badge variant="destructive">{lateDays}d overdue</Badge>}
                        </div>
                      </div>

                      <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-5">
                        <div><dt className="text-xs text-muted-foreground">Paid registrations</dt><dd className="mt-1 font-semibold">{event.registrations.paid.toLocaleString()}</dd></div>
                        <div><dt className="text-xs text-muted-foreground">Gross sales</dt><dd className="mt-1 font-semibold">{money(event.gross)}</dd></div>
                        <div><dt className="text-xs text-muted-foreground">Deductions</dt><dd className="mt-1 font-semibold text-muted-foreground">−{money(afterEventDeductions(event))}</dd></div>
                        <div><dt className="text-xs text-muted-foreground">Final payout</dt><dd className="mt-1 font-bold">{money(finalNetPayout(event))}</dd></div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Payout due</dt>
                          <dd className={`mt-1 font-semibold ${lateDays > 0 ? "text-destructive" : ""}`}>{event.afterDueDate}</dd>
                        </div>
                      </dl>

                      <div className="flex items-center justify-between gap-4 border-t border-border pt-4 xl:w-52 xl:flex-col xl:items-end xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
                        <div className="text-left xl:text-right">
                          <p className="text-xs text-muted-foreground">Exceptions</p>
                          <p className={`mt-1 text-sm font-semibold ${issueCount ? "text-destructive" : "text-success"}`}>{issueCount ? `${issueCount} open` : "No open exceptions"}</p>
                        </div>
                        <Button size="sm" variant={event.afterStatus === "ready" ? "default" : "outline"} onClick={() => onOpen(event.id)}>{nextAction(event, issueCount)}<ChevronRight className="ml-1 h-4 w-4" /></Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export type MonthlyView = "Jul 2026" | "Aug 2026" | "Sep 2026" | "Final settlement";

function MonthlyDashboard({ events, onOpen }: { events: PayoutDemoEvent[]; onOpen: (id: string, cycle: MonthlyView) => void }) {
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [search, setSearch] = useState("");
  const [cycleView, setCycleView] = useState<MonthlyView>("Sep 2026");
  const isFinal = cycleView === "Final settlement";
  const records = events.flatMap((event) => {
    const cycle = isFinal ? undefined : event.cycles.find((item) => item.label === cycleView);
    const includeFinal = isFinal && ["true-up", "true-up-approval", "settled", "recovery", "recovery-open", "recovery-partial", "recovered"].includes(event.monthlyStatus);
    if (!cycle && !includeFinal) return [];
    const status = isFinal ? event.monthlyStatus : cycle!.status;
    const amount = isFinal ? Math.abs(finalTrueUpBalance(event)) : cycle!.advance;
    const reserve = isFinal ? totalReserve(event) : cycle!.reserve;
    const cycleIndex = cycle ? event.cycles.findIndex((item) => item.id === cycle.id) : event.cycles.length;
    const previous = event.cycles.slice(0, cycleIndex).filter((item) => item.status === "paid").reduce((sum, item) => sum + item.advance, 0);
    const exposureAmount = previous + (!isFinal && cycle!.status !== "paid" ? amount : 0);
    return [{ event, cycle, status, amount, reserve, previous, exposure: Math.min(100, Math.round((exposureAmount / event.advanceCap) * 100)) }];
  });
  const attentionStatuses = ["blocked", "true-up", "true-up-approval", "recovery", "recovery-open", "recovery-partial"];
  const readyStatuses = ["ready", "review", "approval", "true-up", "true-up-approval"];
  const paidStatuses = ["paid", "settled", "recovered"];
  const blocked = records.filter((record) => attentionStatuses.includes(record.status));
  const ready = records.filter((record) => readyStatuses.includes(record.status));
  const visible = records.filter((record) => {
    const matchesText = `${record.event.event} ${record.event.organizer}`.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "all" || (filter === "attention" && attentionStatuses.includes(record.status)) || (filter === "ready" && readyStatuses.includes(record.status)) || (filter === "hold" && record.status === "open") || (filter === "paid" && paidStatuses.includes(record.status));
    return matchesText && matchesFilter;
  });

  useEffect(() => setFilter("all"), [cycleView]);

  const labelFor = (status: string) => monthlyLabel[status as MonthlyPayoutStatus] ?? (status === "paid" ? "Advance paid" : status);
  const exportBatch = () => downloadCsv(`option-b-${cycleView.toLowerCase().replace(/ /g, "-")}.csv`, [["Event", "Organizer", "Cycle", "Status", "Previous advances", "Reserve", "Current amount", "Final balance"], ...visible.map(({ event, status, previous, reserve, amount }) => [event.event, event.organizer, cycleView, labelFor(status), previous, reserve, amount, isFinal ? finalTrueUpBalance(event) : ""])]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"><div><Badge variant="outline">Option B · Monthly advances</Badge><h2 className="mt-2 text-2xl font-bold">Monthly payout command center</h2><p className="mt-1 text-sm text-muted-foreground">Operate recurring advances, retain risk reserves, and reconcile every event at final true-up.</p></div><Button variant="outline" onClick={exportBatch}><Download className="mr-2 h-4 w-4" />Export {cycleView}</Button></div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Payout cycle">{(["Jul 2026", "Aug 2026", "Sep 2026", "Final settlement"] as MonthlyView[]).map((cycle) => <Button key={cycle} role="tab" aria-selected={cycleView === cycle} variant={cycleView === cycle ? "default" : "outline"} onClick={() => setCycleView(cycle)}><CalendarClock className="mr-2 h-4 w-4" />{cycle}</Button>)}</div>

      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><p className="font-semibold">{isFinal ? "Final settlement reconciles every advance after the event" : cycleView === "Sep 2026" ? "September cycle closes in 9 days" : `${cycleView} cycle is locked`}</p><p className="mt-1 text-sm text-muted-foreground">{isFinal ? "Positive balances become final payments; negative balances enter the recovery workflow." : `Transactions and the calculation snapshot for ${cycleView} remain visible for audit.`}</p></div><div className="flex flex-wrap gap-5 text-sm"><div><span className="text-muted-foreground">Records</span><p className="font-bold">{records.length}</p></div><div><span className="text-muted-foreground">Attention</span><p className="font-bold text-destructive">{blocked.length}</p></div><div><span className="text-muted-foreground">Payable</span><p className="font-bold">{money(ready.reduce((sum, record) => sum + record.amount, 0))}</p></div></div></div></div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label={isFinal ? "Final payments" : "Payable this cycle"} value={money(ready.reduce((sum, record) => sum + record.amount, 0))} detail={`${ready.length} records`} icon={CircleDollarSign} active={filter === "ready"} onClick={() => setFilter("ready")} />
        <MetricCard label="Reserve retained" value={money(records.reduce((sum, record) => sum + record.reserve, 0))} detail={isFinal ? "Released through true-up" : cycleView} icon={ShieldCheck} />
        <MetricCard label={isFinal ? "Recovery cases" : "Blocked advances"} value={`${blocked.length}`} detail="Risk or reconciliation" icon={ShieldAlert} active={filter === "attention"} onClick={() => setFilter("attention")} />
        <MetricCard label="Advanced to date" value={money(events.reduce((sum, event) => sum + totalAdvanced(event), 0))} detail="All organizers" icon={TrendingUp} active={filter === "paid"} onClick={() => setFilter("paid")} />
        <MetricCard label="Final true-ups" value={`${events.filter((event) => ["true-up", "true-up-approval", "recovery", "recovery-open", "recovery-partial"].includes(event.monthlyStatus)).length}`} detail="Pay or recover balance" icon={RefreshCcw} active={isFinal && filter === "all"} onClick={() => { setCycleView("Final settlement"); setFilter("all"); }} />
      </div>

      <Card>
        <CardHeader className="space-y-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><CardTitle>{cycleView} payout records</CardTitle><CardDescription>{isFinal ? "Final entitlement minus advances already transferred. Reserve is not added twice." : "One row per event cycle, with cumulative exposure beside the selected advance."}</CardDescription></div><div className="relative w-full lg:w-80"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event or organizer" className="pl-9" /></div></div><div className="flex flex-wrap gap-2">{(["attention", "ready", "hold", "paid", "all"] as QueueFilter[]).map((item) => <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)}>{item === "attention" ? "Needs attention" : item === "ready" ? "Ready for review" : item === "hold" ? "Cycle open" : item === "paid" ? "Paid / settled" : "All records"}</Button>)}</div></CardHeader>
        <CardContent className="p-0">{visible.length === 0 ? <div className="p-6"><EmptyQueue /></div> : <><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[1160px] text-sm"><thead className="border-y border-border bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-3 text-left font-medium">Event / Cycle</th><th className="px-4 py-3 text-right font-medium">Cleared sales</th><th className="px-4 py-3 text-right font-medium">Previous advances</th><th className="px-4 py-3 text-right font-medium">Reserve</th><th className="px-4 py-3 text-right font-medium">{isFinal ? "Balance" : "This cycle"}</th><th className="px-4 py-3 text-left font-medium">Exposure</th><th className="px-4 py-3 text-left font-medium">Issues</th><th className="px-4 py-3 text-left font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Action</th></tr></thead><tbody>{visible.map(({ event, cycle, status, amount, reserve, previous, exposure }) => { const openIssues = payoutIssues(event, "monthly").filter((issue) => !issue.resolved).length; const balance = finalTrueUpBalance(event); return <tr key={`${event.id}-${cycleView}`} className="border-b border-border last:border-0 hover:bg-muted/30"><td className="px-5 py-4"><button type="button" onClick={() => onOpen(event.id, cycleView)} className="text-left"><p className="font-semibold hover:text-primary">{event.event}</p><p className="mt-1 text-xs text-muted-foreground">{cycleView} · {event.organizer}</p></button></td><td className="px-4 py-4 text-right">{money(cycle?.clearedSales ?? event.gross)}</td><td className="px-4 py-4 text-right">{money(previous)}</td><td className="px-4 py-4 text-right text-warning-foreground">{money(reserve)}</td><td className={`px-4 py-4 text-right font-bold ${isFinal && balance < 0 ? "text-destructive" : ""}`}>{isFinal && balance < 0 ? `Recover ${money(Math.abs(balance))}` : money(amount)}</td><td className="px-4 py-4"><div className="w-28"><div className="mb-1 flex justify-between text-[10px]"><span>{exposure}%</span><span>cap</span></div><Progress value={exposure} className="h-1.5" /></div></td><td className="px-4 py-4">{openIssues ? <Badge variant="destructive">{openIssues} open</Badge> : <span className="text-success">Eligible</span>}</td><td className="px-4 py-4"><Badge variant="outline" className={statusClass(status as MonthlyPayoutStatus)}>{labelFor(status)}</Badge></td><td className="px-5 py-4 text-right"><Button size="sm" variant="outline" onClick={() => onOpen(event.id, cycleView)}>{balance < 0 && isFinal ? "Review recovery" : paidStatuses.includes(status) ? "View statement" : "Open record"}<ChevronRight className="ml-1 h-4 w-4" /></Button></td></tr>; })}</tbody></table></div><div className="space-y-3 p-4 md:hidden">{visible.map(({ event, status, amount }) => { const balance = finalTrueUpBalance(event); const openIssues = payoutIssues(event, "monthly").filter((issue) => !issue.resolved).length; return <button key={`${event.id}-${cycleView}-mobile`} type="button" onClick={() => onOpen(event.id, cycleView)} className="w-full rounded-xl border border-border p-4 text-left"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{event.event}</p><p className="mt-1 text-xs text-muted-foreground">{cycleView} · {event.organizer}</p></div><Badge variant="outline" className={statusClass(status as MonthlyPayoutStatus)}>{labelFor(status)}</Badge></div><div className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-muted-foreground">{isFinal ? "Final balance" : "This cycle"}</p><p className={isFinal && balance < 0 ? "font-bold text-destructive" : "font-bold"}>{isFinal && balance < 0 ? `Recover ${money(Math.abs(balance))}` : money(amount)}</p></div><div><p className="text-xs text-muted-foreground">Open issues</p><p className={openIssues ? "font-semibold text-destructive" : "font-semibold text-success"}>{openIssues || "None"}</p></div></div><div className="mt-4 flex items-center justify-end text-sm font-semibold text-primary">Open record<ChevronRight className="ml-1 h-4 w-4" /></div></button>; })}</div></>}</CardContent>
      </Card>
    </div>
  );
}

function CalculationRows({ event, mode, monthlyView }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; monthlyView?: MonthlyView }) {
  const cycle = monthlyView && monthlyView !== "Final settlement" ? event.cycles.find((item) => item.label === monthlyView) : event.cycles[event.cycles.length - 1];
  const isFinal = mode === "monthly" && monthlyView === "Final settlement";
  const rows = mode === "after-event" ? [
    ["Gross registration sales", event.gross],
    ["Refunded", -event.refunded],
    ["Pending refund exposure", -event.pendingRefund],
    ["Payment processing fees", -event.processingFees],
    ["Platform commission", -event.platformFee],
    ["Service fee", -event.serviceFee],
    ["Manual adjustments", event.adjustment],
  ] as const : isFinal ? [
    ["Final net entitlement", finalNetPayout(event)],
    ["Advances already transferred", -totalAdvanced(event)],
  ] as const : [
    ["Cleared sales this cycle", cycle?.clearedSales ?? 0],
    ["Refunds this cycle", -(cycle?.refunds ?? 0)],
    ["Provisional fees", -(cycle?.fees ?? 0)],
    [`Risk reserve ${event.reserveRate}%`, -(cycle?.reserve ?? 0)],
  ] as const;
  const total = mode === "after-event" ? finalNetPayout(event) : isFinal ? finalTrueUpBalance(event) : cycle?.advance ?? 0;
  const totalLabel = mode === "after-event" ? "Final organizer payout" : isFinal ? total < 0 ? "Organizer repayment required" : "Final payment due" : "Monthly advance";
  return <div className="space-y-1">{rows.map(([label, value]) => <button type="button" key={label} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-muted"><span className="text-muted-foreground">{label}</span><span className={value < 0 ? "text-muted-foreground" : "font-medium"}>{value < 0 ? "−" : value > 0 && label === "Manual adjustments" ? "+" : ""}{money(Math.abs(value))}</span></button>)}<div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-4"><span className="font-semibold">{totalLabel}</span><span className={`text-xl font-bold ${total < 0 ? "text-destructive" : "text-success"}`}>{total < 0 ? `−${money(Math.abs(total))}` : money(total)}</span></div>{isFinal && <p className="px-3 pt-2 text-xs text-muted-foreground">Reserve is already reflected in the lower advances and is not added again during true-up.</p>}</div>;
}

function ReadinessChecklist({ event, mode }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode }) {
  const issues = payoutIssues(event, mode);
  const checks = mode === "after-event" ? [
    ["Event is closed", event.eventState === "ended" || event.eventState === "cancelled"],
    ["Refund hold completed", event.afterStatus !== "upcoming" && event.afterStatus !== "hold"],
    ["Payment reconciliation matched", event.reconciliationDifference === 0 || issues.find((issue) => issue.id.includes("reconcile"))?.resolved],
    ["Payout account verified", event.bankVerified],
    ["No unresolved blocking issue", !issues.some((issue) => !issue.resolved && issue.severity === "blocking")],
  ] : [
    ["Cycle sales are cleared", event.monthlyStatus !== "open"],
    ["Payout account verified", event.bankVerified],
    ["Refund rate within policy", event.registrations.refunded / event.registrations.total < 0.1],
    ["Advance remains below cap", totalAdvanced(event) < event.advanceCap],
    ["No unresolved blocking issue", !issues.some((issue) => !issue.resolved && issue.severity === "blocking")],
  ];
  return <div className="space-y-3">{checks.map(([label, passed]) => <div key={String(label)} className="flex items-center gap-2 text-sm">{passed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <XCircle className="h-4 w-4 shrink-0 text-destructive" />}<span>{label}</span></div>)}</div>;
}

function OrganizerStatement({ event, mode, monthlyView }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; monthlyView?: MonthlyView }) {
  const cycle = monthlyView && monthlyView !== "Final settlement" ? event.cycles.find((item) => item.label === monthlyView) : event.cycles[event.cycles.length - 1];
  const isFinal = mode === "monthly" && monthlyView === "Final settlement";
  const balance = finalTrueUpBalance(event);
  const amount = mode === "after-event" ? finalNetPayout(event) : isFinal ? Math.abs(balance) : cycle?.advance ?? 0;
  const title = mode === "after-event" ? "Final payout receipt" : isFinal ? balance < 0 ? "Recovery settlement statement" : "Final settlement statement" : "Monthly advance statement";
  const content = [`MYTRAILS ${title.toUpperCase()}`, `Event: ${event.event}`, `Organizer: ${event.organizer}`, `Amount: ${money(amount)}`, `Account: ${event.bank}`, `Reference: ${event.payoutReference ?? cycle?.reference ?? "DEMO-TRANSFER-2026"}`, isFinal ? `Final net entitlement: ${money(finalNetPayout(event))}` : "", isFinal ? `Advances already transferred: ${money(totalAdvanced(event))}` : ""].filter(Boolean).join("\n");
  return <Card className="border-success/30 bg-success/5"><CardHeader><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><Badge className="bg-success text-success-foreground">Organizer view</Badge><CardTitle className="mt-3 flex items-center gap-2"><ReceiptText className="h-5 w-5" />{title}</CardTitle><CardDescription>Preview of the document available to {event.organizer}.</CardDescription></div><Button variant="outline" size="sm" onClick={() => downloadFile(`${event.id}-${isFinal ? "final-settlement" : "payout-statement"}.txt`, content)}><Download className="mr-2 h-4 w-4" />Download statement</Button></div></CardHeader><CardContent><div className="grid gap-4 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">{isFinal && balance < 0 ? "Recovered" : "Amount"}</p><p className="mt-1 text-2xl font-bold">{money(amount)}</p></div><div><p className="text-xs text-muted-foreground">{isFinal && balance < 0 ? "Recovered from" : "Paid to"}</p><p className="mt-1 font-semibold">{event.bank}</p><p className="text-xs text-muted-foreground">{event.accountName}</p></div><div><p className="text-xs text-muted-foreground">Reference</p><p className="mt-1 font-semibold">{event.payoutReference ?? cycle?.reference ?? "DEMO-TRANSFER-2026"}</p></div></div>{mode === "monthly" && !isFinal && <p className="mt-4 rounded-lg bg-background p-3 text-xs text-muted-foreground">This advance is provisional. The final registration bracket, refunds, reserves, and earlier advances will be reconciled after the event.</p>}{isFinal && <p className="mt-4 rounded-lg bg-background p-3 text-xs text-muted-foreground">Final entitlement {money(finalNetPayout(event))} minus advances {money(totalAdvanced(event))}. Reserve is not added twice.</p>}</CardContent></Card>;
}

function EventDetail({ event, mode, monthlyView, onBack, onUpdate }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; monthlyView?: MonthlyView; onBack: () => void; onUpdate: (updater: (event: PayoutDemoEvent) => PayoutDemoEvent) => void }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reference, setReference] = useState("SCB-210926-1842");
  const [proofName, setProofName] = useState("");
  const [reserveRate, setReserveRate] = useState(event.reserveRate);
  const [reserveReason, setReserveReason] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scenarioIssues = payoutIssues(event, mode);
  const openIssues = scenarioIssues.filter((issue) => !issue.resolved);
  const isFinalView = mode === "monthly" && monthlyView === "Final settlement";
  const latest = monthlyView && monthlyView !== "Final settlement" ? event.cycles.find((cycle) => cycle.label === monthlyView) : event.cycles[event.cycles.length - 1];
  const net = finalNetPayout(event);
  const advanced = totalAdvanced(event);
  const proposed = latest?.status === "paid" ? 0 : latest?.advance ?? 0;
  const exposure = Math.min(100, Math.round(((advanced + proposed) / event.advanceCap) * 100));
  const status = mode === "after-event" ? event.afterStatus : isFinalView ? event.monthlyStatus : latest?.status ?? event.monthlyStatus;
  const isComplete = mode === "after-event" ? event.afterStatus === "paid" : isFinalView ? event.monthlyStatus === "settled" || event.monthlyStatus === "recovered" : latest?.status === "paid";

  const resolveIssues = () => onUpdate((current) => ({
    ...current,
    afterIssues: mode === "after-event" ? current.afterIssues.map((issue) => ({ ...issue, resolved: true })) : current.afterIssues,
    monthlyIssues: mode === "monthly" ? current.monthlyIssues.map((issue) => ({ ...issue, resolved: true })) : current.monthlyIssues,
    reconciliationDifference: 0,
    afterStatus: mode === "after-event" ? "review" : current.afterStatus,
    monthlyStatus: mode === "monthly" ? "review" : current.monthlyStatus,
    cycles: mode === "monthly" && latest ? current.cycles.map((cycle) => cycle.id === latest.id ? { ...cycle, status: "review" } : cycle) : current.cycles,
  }));

  const resolveOneIssue = (issueId: string) => onUpdate((current) => mode === "after-event" ? {
    ...current,
    afterIssues: current.afterIssues.map((item) => item.id === issueId ? { ...item, resolved: true } : item),
    reconciliationDifference: issueId.includes("reconcile") ? 0 : current.reconciliationDifference,
  } : {
    ...current,
    monthlyIssues: current.monthlyIssues.map((item) => item.id === issueId ? { ...item, resolved: true } : item),
    reconciliationDifference: issueId.includes("reconcile") ? 0 : current.reconciliationDifference,
  });

  const primary = useMemo(() => {
    if (mode === "after-event") {
      if (event.afterStatus === "upcoming") return { label: "Event has not ended", disabled: true, next: event.afterStatus };
      if (event.afterStatus === "hold") return { label: "Simulate hold complete", disabled: false, next: "review" as AfterEventStatus };
      if (event.afterStatus === "blocked" || event.afterStatus === "failed") return { label: "Resolve demo blockers", disabled: false, next: "review" as AfterEventStatus };
      if (event.afterStatus === "review") return { label: "Submit for approval", disabled: openIssues.some((issue) => issue.severity === "blocking"), next: "approval" as AfterEventStatus };
      if (event.afterStatus === "approval") return { label: "Approve final payout", disabled: false, next: "ready" as AfterEventStatus };
      if (event.afterStatus === "ready") return { label: "Record transfer", disabled: !reference.trim() || !proofName, next: "paid" as AfterEventStatus };
      return null;
    }
    if (!isFinalView && latest?.status === "paid") return null;
    if (event.monthlyStatus === "open") return { label: "Close September cycle", disabled: false, next: "review" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "blocked") return { label: "Resolve demo blockers", disabled: false, next: "review" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "review") return { label: "Submit for approval", disabled: openIssues.some((issue) => issue.severity === "blocking"), next: "approval" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "approval") return { label: "Approve monthly advance", disabled: false, next: "ready" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "ready") return { label: "Record monthly transfer", disabled: !reference.trim() || !proofName, next: "paid" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "true-up") return { label: "Submit final true-up for approval", disabled: false, next: "true-up-approval" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "true-up-approval") return { label: "Approve final true-up", disabled: false, next: "settled" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "recovery") return { label: "Create recovery case", disabled: false, next: "recovery-open" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "recovery-open") return { label: "Record partial repayment", disabled: false, next: "recovery-partial" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "recovery-partial") return { label: "Mark fully recovered", disabled: false, next: "recovered" as MonthlyPayoutStatus };
    return null;
  }, [event, mode, openIssues, reference, proofName, isFinalView, latest]);

  const commitPrimary = () => {
    if (!primary) return;
    if ((mode === "after-event" && (event.afterStatus === "blocked" || event.afterStatus === "failed")) || (mode === "monthly" && event.monthlyStatus === "blocked")) {
      resolveIssues();
      setConfirmOpen(false);
      return;
    }
    onUpdate((current) => {
      const next = { ...current };
      if (mode === "after-event") next.afterStatus = primary.next as AfterEventStatus;
      else {
        next.monthlyStatus = primary.next as MonthlyPayoutStatus;
        if (latest && ["review", "approval", "ready", "paid"].includes(primary.next)) next.cycles = current.cycles.map((cycle) => cycle.id === latest.id ? { ...cycle, status: primary.next as "review" | "approval" | "ready" | "paid", ...(primary.next === "paid" ? { reference } : {}) } : cycle);
      }
      if (primary.next === "paid" || primary.next === "settled" || primary.next === "recovered") next.payoutReference = reference;
      return next;
    });
    setConfirmOpen(false);
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-2 h-4 w-4" />Back to {mode === "after-event" ? "settlements" : "monthly batches"}</Button>
      <div className="sticky top-16 z-20 rounded-xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur"><div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{event.event}</h2><Badge variant="outline" className={statusClass(status as AfterEventStatus | MonthlyPayoutStatus)}>{mode === "after-event" ? afterLabel[event.afterStatus] : monthlyLabel[status as MonthlyPayoutStatus]}</Badge>{mode === "after-event" && overdueDays(event) > 0 && <Badge variant="destructive">{overdueDays(event)} days overdue</Badge>}</div><p className="mt-1 text-sm text-muted-foreground">{event.organizer} · {event.eventDate} · {mode === "after-event" ? `Due ${event.afterDueDate}` : monthlyView ?? latest?.label}</p></div><div className="flex flex-wrap items-center gap-4"><div className="text-right"><p className="text-xs text-muted-foreground">{mode === "after-event" ? "Final payout" : isFinalView ? finalTrueUpBalance(event) < 0 ? "Recovery required" : "Final payment" : "This cycle"}</p><p className={`text-xl font-bold ${isFinalView && finalTrueUpBalance(event) < 0 ? "text-destructive" : ""}`}>{isFinalView && finalTrueUpBalance(event) < 0 ? `−${money(Math.abs(finalTrueUpBalance(event)))}` : money(mode === "after-event" ? net : isFinalView ? finalTrueUpBalance(event) : latest?.advance ?? 0)}</p></div>{primary && <Button disabled={primary.disabled} onClick={() => setConfirmOpen(true)}>{primary.label}<ArrowRight className="ml-2 h-4 w-4" /></Button>}</div></div>{primary?.disabled && <p className="mt-3 text-right text-xs text-destructive">Resolve blocking issues and attach the required transfer evidence before continuing.</p>}</div>

      {!isComplete && <div className={`rounded-xl border p-4 ${openIssues.some((issue) => issue.severity === "blocking") ? "border-destructive/30 bg-destructive/5" : "border-success/30 bg-success/5"}`}><div className="flex items-start gap-3">{openIssues.some((issue) => issue.severity === "blocking") ? <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" /> : <ShieldCheck className="mt-0.5 h-5 w-5 text-success" />}<div><p className="font-semibold">{openIssues.some((issue) => issue.severity === "blocking") ? `Payout blocked by ${openIssues.filter((issue) => issue.severity === "blocking").length} issue(s)` : mode === "after-event" && event.afterStatus === "hold" ? `Funds remain protected until ${event.afterHoldUntil}` : "Financial review can continue"}</p><p className="mt-1 text-sm text-muted-foreground">{openIssues[0]?.detail ?? (mode === "monthly" ? "This is an advance and will be reconciled after the event." : "Review the calculation and release checklist before approval.")}</p></div></div></div>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Registrations paid</p><p className="mt-1 text-xl font-bold">{event.registrations.paid.toLocaleString()}</p><p className="text-xs text-muted-foreground">of {event.registrations.total.toLocaleString()} total</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Refunded / disputed</p><p className="mt-1 text-xl font-bold">{event.registrations.refunded} / {event.registrations.disputed}</p><p className="text-xs text-muted-foreground">{money(event.refunded + event.pendingRefund)} exposure</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Open issues</p><p className="mt-1 text-xl font-bold">{openIssues.length}</p><p className="text-xs text-muted-foreground">{openIssues.filter((issue) => issue.severity === "blocking").length} blocking</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Payout account</p><p className="mt-1 font-bold">{event.bank}</p><p className="text-xs text-success">{event.bankVerified ? "Verified" : "Verification required"}</p></CardContent></Card></div>

      <Tabs defaultValue="overview"><TabsList className="h-auto flex-wrap"><TabsTrigger value="overview">Financial overview</TabsTrigger><TabsTrigger value="issues">Issues & refunds ({openIssues.length})</TabsTrigger><TabsTrigger value="history">Payout history & audit</TabsTrigger></TabsList>
        <TabsContent value="overview" className="mt-5 space-y-5">
          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]"><Card><CardHeader><CardTitle>{mode === "after-event" ? "Final settlement calculation" : isFinalView ? "Final true-up calculation" : `${monthlyView ?? "Current"} cycle calculation`}</CardTitle><CardDescription>Every amount remains traceable to registrations, refunds, or policy.</CardDescription></CardHeader><CardContent><CalculationRows event={event} mode={mode} monthlyView={monthlyView} /></CardContent></Card><div className="space-y-5"><Card><CardHeader><CardTitle className="text-lg">Release checklist</CardTitle></CardHeader><CardContent><ReadinessChecklist event={event} mode={mode} /></CardContent></Card><Card><CardHeader><CardTitle className="text-lg">Payout account</CardTitle></CardHeader><CardContent><p className="font-semibold">{event.accountName}</p><p className="mt-1 text-sm text-muted-foreground">{event.bank}</p><div className="mt-3 flex items-center gap-2 text-sm text-success"><ShieldCheck className="h-4 w-4" />Verified 18 Sep 2026 by Finance Ops</div></CardContent></Card><Card><CardHeader><CardTitle className="text-lg">Separation of duties</CardTitle><CardDescription>The preparer cannot approve their own payout.</CardDescription></CardHeader><CardContent className="space-y-3 text-sm"><div className="flex items-center justify-between"><span className="text-muted-foreground">Prepared by</span><span className="font-semibold">Nina · Finance Operator</span></div><div className="flex items-center justify-between"><span className="text-muted-foreground">Approver</span><span className="font-semibold">Mek · Finance Lead</span></div><div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground"><LockKeyhole className="h-4 w-4" />Approval is recorded as a separate audit step.</div></CardContent></Card></div></div>

          {mode === "monthly" && !isFinalView && <div className="grid gap-5 lg:grid-cols-2"><Card><CardHeader><CardTitle>Advance exposure</CardTitle><CardDescription>Projected position after the selected cycle transfer.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex items-end justify-between"><div><p className="text-xs text-muted-foreground">Exposure against approved cap</p><p className="mt-1 text-2xl font-bold">{exposure}%</p></div><p className="text-sm">Cap {money(event.advanceCap)}</p></div><Progress value={exposure} /><div className="grid grid-cols-3 gap-2 text-sm"><div><p className="text-xs text-muted-foreground">Already paid</p><p className="font-semibold">{money(advanced)}</p></div><div><p className="text-xs text-muted-foreground">Proposed</p><p className="font-semibold">{money(proposed)}</p></div><div><p className="text-xs text-muted-foreground">Headroom</p><p className="font-semibold">{money(Math.max(0, event.advanceCap - advanced - proposed))}</p></div></div></CardContent></Card><Card><CardHeader><CardTitle>Reserve simulator</CardTitle><CardDescription>Compare the cash-flow and risk effect, then apply with a reason.</CardDescription></CardHeader><CardContent className="space-y-4">{latest && <><div className="flex items-end justify-between"><div><p className="text-xs text-muted-foreground">Proposed reserve</p><p className="mt-1 text-2xl font-bold">{reserveRate}%</p></div><div className="text-right"><p className="text-xs text-muted-foreground">Advance after reserve</p><p className="font-bold">{money(monthlyCycleAmounts(latest, reserveRate).advance)}</p></div></div><Slider aria-label="Reserve percentage" min={10} max={30} step={5} value={[reserveRate]} onValueChange={([value]) => setReserveRate(value)} disabled={latest.status === "paid"} /><div className="flex justify-between text-xs text-muted-foreground"><span>10%</span><span>20%</span><span>30%</span></div><Input value={reserveReason} onChange={(event) => setReserveReason(event.target.value)} placeholder="Reason for changing reserve policy" disabled={latest.status === "paid"} /><Button className="w-full" variant="outline" disabled={latest.status === "paid" || reserveRate === event.reserveRate || !reserveReason.trim()} onClick={() => onUpdate((current) => ({ ...current, reserveRate, cycles: current.cycles.map((cycle) => cycle.id === latest.id ? { ...cycle, ...monthlyCycleAmounts(cycle, reserveRate) } : cycle) }))}>Apply proposed reserve</Button>{latest.status === "paid" && <p className="text-xs text-muted-foreground">Paid cycles are locked. Adjustments must be recorded in a future cycle.</p>}</>}</CardContent></Card></div>}

          <Card><CardHeader><CardTitle>Registration and reconciliation health</CardTitle><CardDescription>Operational counts and gateway matching for this event.</CardDescription></CardHeader><CardContent><div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(event.registrations).map(([label, value]) => <div key={label} className="rounded-lg bg-muted/40 p-3"><p className="text-xs capitalize text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold">{value}</p></div>)}</div><div className={`mt-4 flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between ${event.reconciliationDifference ? "border-destructive/30 bg-destructive/5" : "border-success/30 bg-success/5"}`}><div><p className="font-semibold">Payment reconciliation</p><p className="mt-1 text-sm text-muted-foreground">Registration system {money(event.gross)} · Gateway settled {money(event.gross - event.reconciliationDifference)}</p></div><Badge variant="outline" className={event.reconciliationDifference ? "border-destructive/30 text-destructive" : "border-success/30 text-success"}>{event.reconciliationDifference ? `${money(event.reconciliationDifference)} difference` : "Matched"}</Badge></div></CardContent></Card>
        </TabsContent>

        <TabsContent value="issues" className="mt-5">
          <Card>
            <CardHeader><CardTitle>Issues, refunds, and exceptions</CardTitle><CardDescription>Blocking items must be resolved before approval. Warnings remain visible in the audit trail.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {scenarioIssues.length === 0 ? <EmptyQueue /> : scenarioIssues.map((issue) => (
                <div key={issue.id} className={`rounded-xl border p-4 ${issue.resolved ? "border-success/30 bg-success/5" : issue.severity === "blocking" ? "border-destructive/30 bg-destructive/5" : "border-warning/30 bg-warning/5"}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-3">
                      {issue.resolved ? <CheckCircle2 className="h-5 w-5 text-success" /> : <AlertTriangle className={`h-5 w-5 ${issue.severity === "blocking" ? "text-destructive" : "text-warning-foreground"}`} />}
                      <div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{issue.title}</p><Badge variant="outline">{issue.resolved ? "Resolved" : issue.severity}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{issue.detail}</p><p className="mt-2 text-xs text-muted-foreground">Owner: {issue.owner} · Due {issue.due}{issue.amount ? ` · ${money(issue.amount)}` : ""}</p></div>
                    </div>
                    {!issue.resolved && <Button size="sm" variant="outline" onClick={() => resolveOneIssue(issue.id)}>Resolve in demo</Button>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-5"><div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]"><Card><CardHeader><CardTitle>{mode === "monthly" ? "Advance history" : "Settlement history"}</CardTitle></CardHeader><CardContent>{mode === "monthly" ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="py-3 text-left">Cycle</th><th className="py-3 text-right">Cleared</th><th className="py-3 text-right">Reserve</th><th className="py-3 text-right">Advance</th><th className="py-3 text-left">Reference</th></tr></thead><tbody>{event.cycles.map((cycle) => <tr key={cycle.id} className="border-b last:border-0"><td className="py-3 font-medium">{cycle.label}</td><td className="py-3 text-right">{money(cycle.clearedSales)}</td><td className="py-3 text-right">{money(cycle.reserve)}</td><td className="py-3 text-right font-semibold">{money(cycle.advance)}</td><td className="py-3 text-muted-foreground">{cycle.reference ?? cycle.status}</td></tr>)}</tbody></table></div> : <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{event.afterStatus === "paid" ? `Paid under reference ${event.payoutReference}` : "The final payout record will appear here after transfer."}</div>}</CardContent></Card><Card><CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Activity log</CardTitle></CardHeader><CardContent className="space-y-4 text-sm"><div className="border-l-2 border-primary pl-3"><p className="font-medium">Finance record opened</p><p className="text-xs text-muted-foreground">21 Sep 2026, 09:42 · Nina</p></div><div className="border-l-2 border-border pl-3"><p className="font-medium">Bank account verified</p><p className="text-xs text-muted-foreground">18 Sep 2026, 14:20 · Bank</p></div><div className="border-l-2 border-border pl-3"><p className="font-medium">Calculation snapshot generated</p><p className="text-xs text-muted-foreground">System · Based on current demo data</p></div></CardContent></Card></div></TabsContent>
      </Tabs>

      {status === "ready" && <Card className="border-primary/30"><CardHeader><CardTitle>Transfer evidence</CardTitle><CardDescription>A reference and proof filename are required before the demo can record a transfer.</CardDescription></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><div><p className="mb-2 text-sm font-medium">Bank transfer reference</p><Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. SCB-210926-1842" /></div><input ref={fileInputRef} type="file" className="hidden" accept="image/*,.pdf" onChange={(event) => setProofName(event.target.files?.[0]?.name ?? "")} /><Button variant="outline" onClick={() => fileInputRef.current?.click()}><FileCheck2 className="mr-2 h-4 w-4" />{proofName || "Attach transfer proof"}</Button></div>{proofName && <p className="mt-3 text-xs text-success">Attached locally: {proofName}</p>}</CardContent></Card>}

      {isComplete && <OrganizerStatement event={event} mode={mode} monthlyView={monthlyView} />}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}><DialogContent><DialogHeader><DialogTitle>{primary?.label}?</DialogTitle><DialogDescription>{mode === "after-event" ? `You are progressing a final settlement of ${money(net)} for ${event.organizer}.` : `You are progressing the ${monthlyView ?? latest?.label ?? "final"} payout workflow for ${event.organizer}.`} This changes demo data in this browser only.</DialogDescription></DialogHeader><div className="space-y-2 rounded-lg bg-muted/50 p-4 text-sm"><div className="flex justify-between"><span>Prepared by</span><span className="font-semibold">Nina · Finance Operator</span></div><div className="flex justify-between"><span>Approver</span><span className="font-semibold">Mek · Finance Lead</span></div><div className="flex justify-between"><span>Destination</span><span className="font-semibold">{event.bank}</span></div><div className="flex justify-between"><span>Reference</span><span className="font-semibold">{reference}</span></div>{proofName && <div className="flex justify-between"><span>Proof</span><span className="font-semibold">{proofName}</span></div>}</div><DialogFooter><Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button><Button onClick={commitPrimary}>{primary?.label}</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}

export default function PayoutWorkflowPreview({ mode, initialEventId, initialCycle = "Sep 2026", onEventChange }: { mode: PayoutWorkflowMode; initialEventId?: string; initialCycle?: MonthlyView; onEventChange?: (eventId: string | null, cycle?: MonthlyView) => void }) {
  const [events, setEvents] = useState<PayoutDemoEvent[]>(loadDemoEvents);
  const [selectedId, setSelectedId] = useState<string | null>(initialEventId ?? null);
  const [selectedCycle, setSelectedCycle] = useState<MonthlyView>(initialCycle);
  const selected = events.find((event) => event.id === selectedId);

  useEffect(() => setSelectedId(initialEventId ?? null), [initialEventId]);
  useEffect(() => setSelectedCycle(initialCycle), [initialCycle]);

  const persist = (next: PayoutDemoEvent[]) => {
    setEvents(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };
  const updateSelected = (updater: (event: PayoutDemoEvent) => PayoutDemoEvent) => {
    if (!selectedId) return;
    persist(events.map((event) => event.id === selectedId ? updater(event) : event));
  };
  const reset = () => {
    persist(cloneSeed());
    setSelectedId(null);
    onEventChange?.(null);
  };

  const openEvent = (eventId: string, cycle?: MonthlyView) => {
    setSelectedId(eventId);
    if (cycle) setSelectedCycle(cycle);
    onEventChange?.(eventId, cycle);
  };
  const closeEvent = () => {
    setSelectedId(null);
    onEventChange?.(null);
  };

  return (
    <div className="space-y-6 overflow-x-hidden text-foreground">
      <FinanceNotice onReset={reset} />
      {selected ? <EventDetail event={selected} mode={mode} monthlyView={mode === "monthly" ? selectedCycle : undefined} onBack={closeEvent} onUpdate={updateSelected} /> : mode === "after-event" ? <AfterEventDashboard events={events} onOpen={(id) => openEvent(id)} /> : <MonthlyDashboard events={events} onOpen={openEvent} />}
    </div>
  );
}
