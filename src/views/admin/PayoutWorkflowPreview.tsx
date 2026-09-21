import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Banknote, CalendarClock, CheckCircle2, ChevronRight, Clock3, CircleDollarSign, Download, FileCheck2, FileText, History, Landmark, LockKeyhole, ReceiptText, RefreshCcw, Search, Send, ShieldAlert, ShieldCheck, TrendingUp, WalletCards, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { finalNetPayout, finalTrueUpBalance, afterEventDeductions, monthlyCycleAmounts, overdueDays, payoutIssues, payoutDemoEvents, totalAdvanced, totalReserve, type AfterEventStatus, type MonthlyCycle, type MonthlyCycleStatus, type MonthlyPayoutStatus, type PayoutDemoActor, type PayoutDemoEvent } from "@/data/payoutDemoData";

export type PayoutWorkflowMode = "after-event" | "monthly";
type QueueFilter = "attention" | "approval" | "ready" | "hold" | "overdue" | "paid" | "all";

const STORAGE_KEY = "mytrails-payout-workflow-demo-v6";

const monthlyIssuesForView = (event: PayoutDemoEvent, view: MonthlyView) => event.monthlyIssues.filter((issue) => !issue.scope || issue.scope === view);

const money = (amount: number) =>
  new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 0,
  }).format(amount);

const afterLabel: Record<AfterEventStatus, string> = {
  upcoming: "Not yet eligible",
  hold: "Refund hold",
  blocked: "Blocked",
  review: "Finance review",
  approval: "Awaiting approval",
  returned: "Sent back",
  ready: "Ready to transfer",
  paid: "Paid",
  failed: "Transfer failed",
};

const monthlyLabel: Record<MonthlyPayoutStatus | MonthlyCycleStatus, string> = {
  open: "Cycle open",
  blocked: "Blocked",
  review: "Finance review",
  approval: "Awaiting approval",
  returned: "Sent back",
  ready: "Ready to transfer",
  failed: "Transfer failed",
  paid: "Advance paid",
  "true-up": "Final true-up",
  "true-up-approval": "True-up awaiting approval",
  "true-up-returned": "True-up sent back",
  "true-up-ready": "True-up ready to transfer",
  "true-up-failed": "True-up transfer failed",
  settled: "Settled",
  recovery: "Recovery required",
  "recovery-open": "Awaiting repayment",
  "recovery-partial": "Partially recovered",
  recovered: "Recovered",
};

const statusClass = (status: AfterEventStatus | MonthlyPayoutStatus) => {
  if (status === "paid" || status === "settled" || status === "recovered") return "bg-success/10 text-success border-success/30";
  if (status === "blocked" || status === "failed" || status === "true-up-failed" || status === "recovery" || status === "recovery-open" || status === "recovery-partial") return "bg-destructive/10 text-destructive border-destructive/30";
  if (status === "returned" || status === "true-up-returned") return "bg-warning/10 text-warning-foreground border-warning/30";
  if (status === "ready" || status === "review" || status === "approval" || status === "true-up" || status === "true-up-approval" || status === "true-up-ready") return "bg-primary/10 text-primary border-primary/30";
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

const downloadCsv = (filename: string, rows: Array<Array<string | number>>) => downloadFile(filename, rows.map((row) => row.map(csvCell).join(",")).join("\n"), "text/csv;charset=utf-8");

function MetricCard({ label, value, detail, icon: Icon, active, onClick }: { label: string; value: string; detail: string; icon: typeof Banknote; active?: boolean; onClick?: () => void }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="rounded-lg bg-muted p-2">
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </>
  );
  const className = `rounded-xl border bg-card p-4 text-left shadow-sm ${active ? "border-primary ring-1 ring-primary" : "border-border"}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={`${className} transition-colors hover:bg-muted/30`}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

function FinanceNotice({ mode, actor, onActorChange, onReset }: { mode: PayoutWorkflowMode; actor: PayoutDemoActor; onActorChange: (actor: PayoutDemoActor) => void; onReset: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 px-3 py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
        <span>
          <strong className="font-semibold text-foreground">Demo workspace</strong> · Actions are saved in this browser only; production records are not changed.
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <>
          <span className="mr-1 text-xs text-muted-foreground">Acting as</span>
          <Button size="sm" variant={actor === "operator" ? "default" : "outline"} onClick={() => onActorChange("operator")}>
            Finance Operator
          </Button>
          <Button size="sm" variant={actor === "approver" ? "default" : "outline"} onClick={() => onActorChange("approver")}>
            Finance Approver
          </Button>
        </>
        <Button variant="ghost" size="sm" onClick={onReset}>
          <RefreshCcw className="mr-2 h-4 w-4" />
          Reset demo data
        </Button>
      </div>
    </div>
  );
}

function EmptyQueue() {
  return (
    <div className="rounded-xl border border-dashed border-border py-14 text-center">
      <CheckCircle2 className="mx-auto h-9 w-9 text-success" />
      <p className="mt-3 font-semibold">Nothing needs attention in this view</p>
      <p className="mt-1 text-sm text-muted-foreground">Change the filter to review another payout state.</p>
    </div>
  );
}

function AfterEventDashboard({ events, actor, onOpen }: { events: PayoutDemoEvent[]; actor: PayoutDemoActor; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<QueueFilter>(actor === "approver" ? "approval" : "attention");
  const [search, setSearch] = useState("");
  const organizerCount = new Set(events.map((event) => event.organizer)).size;
  const blocked = events.filter((event) => event.afterStatus === "blocked" || event.afterStatus === "failed");
  const returned = events.filter((event) => event.afterStatus === "returned");
  const approvals = events.filter((event) => event.afterStatus === "approval");
  const ready = events.filter((event) => event.afterStatus === "ready");
  const held = events.filter((event) => event.afterStatus === "hold");
  const paid = events.filter((event) => event.afterStatus === "paid");
  const openIssues = events.reduce((sum, event) => sum + payoutIssues(event, "after-event").filter((issue) => !issue.resolved).length, 0);
  const outstanding = events.filter((event) => event.afterStatus !== "paid").reduce((sum, event) => sum + Math.max(0, finalNetPayout(event)), 0);
  const actionRecords = events.filter((event) => ["blocked", "failed", "returned", "review", "approval"].includes(event.afterStatus) || overdueDays(event) > 0);

  useEffect(() => setFilter(actor === "approver" ? "approval" : "attention"), [actor]);

  const priority = (event: PayoutDemoEvent) => {
    if (event.afterStatus === "failed") return 0;
    if (event.afterStatus === "blocked") return 1;
    if (event.afterStatus === "returned") return 2;
    if (overdueDays(event) > 0) return 3;
    if (event.afterStatus === "approval") return 4;
    if (event.afterStatus === "review") return 5;
    if (event.afterStatus === "ready") return 6;
    if (event.afterStatus === "hold") return 7;
    if (event.afterStatus === "upcoming") return 8;
    return 9;
  };

  const visible = events
    .filter((event) => {
      const matchesText = `${event.event} ${event.organizer}`.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "all" || (filter === "attention" && (["blocked", "failed", "returned", "review", "approval"].includes(event.afterStatus) || overdueDays(event) > 0)) || (filter === "approval" && event.afterStatus === "approval") || (filter === "ready" && ["ready", "review", "approval"].includes(event.afterStatus)) || (filter === "hold" && event.afterStatus === "hold") || (filter === "overdue" && overdueDays(event) > 0) || (filter === "paid" && event.afterStatus === "paid");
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
    if (event.afterStatus === "failed") return "Repair & retry";
    if (event.afterStatus === "returned") return "Review feedback";
    if (issueCount) return `Resolve ${issueCount} issue${issueCount === 1 ? "" : "s"}`;
    if (event.afterStatus === "approval") return actor === "approver" ? "Review approval" : "Awaiting approval";
    if (event.afterStatus === "ready") return "Record transfer";
    return "Review settlement";
  };

  const exportReport = () => downloadCsv("option-a-settlements.csv", [["Event", "Organizer", "Event state", "Payout status", "Gross", "Deductions", "Final payout", "Due", "Open issues"], ...visible.map((event) => [event.event, event.organizer, eventStateLabel[event.eventState], afterLabel[event.afterStatus], event.gross, afterEventDeductions(event), finalNetPayout(event), event.afterDueDate, payoutIssues(event, "after-event").filter((issue) => !issue.resolved).length])]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">After-event payout policy</Badge>
            <span className="text-xs text-muted-foreground">
              {events.length} events · {organizerCount} organizers
            </span>
          </div>
          <h2 className="mt-2 text-2xl font-bold">{actor === "approver" ? "Payout approval inbox" : "Final settlements"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{actor === "approver" ? "Independently review locked settlement snapshots before Finance can transfer funds." : "Prioritize exceptions, prepare final settlements, and record approved transfers."}</p>
        </div>
        <Button variant="outline" onClick={exportReport}>
          <Download className="mr-2 h-4 w-4" />
          Export current view
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actor === "approver" ? (
          <>
            <MetricCard label="Awaiting your approval" value={`${approvals.length}`} detail={money(approvals.reduce((sum, event) => sum + finalNetPayout(event), 0))} icon={FileText} active={filter === "approval"} onClick={() => setFilter("approval")} />
            <MetricCard label="Sent back" value={`${returned.length}`} detail="Waiting for Finance Operator" icon={Send} />
            <MetricCard label="Ready after approval" value={`${ready.length}`} detail={money(ready.reduce((sum, event) => sum + finalNetPayout(event), 0))} icon={WalletCards} />
            <MetricCard label="Outstanding liability" value={money(outstanding)} detail={`${events.length - paid.length} open event records`} icon={Landmark} />
          </>
        ) : (
          <>
            <MetricCard label="Needs action" value={`${actionRecords.length}`} detail="Exceptions, reviews, and handoffs" icon={ShieldAlert} active={filter === "attention"} onClick={() => setFilter("attention")} />
            <MetricCard label="Ready to transfer" value={money(ready.reduce((sum, event) => sum + finalNetPayout(event), 0))} detail={`${ready.length} event${ready.length === 1 ? "" : "s"} approved`} icon={WalletCards} active={filter === "ready"} onClick={() => setFilter("ready")} />
            <MetricCard label="Open exceptions" value={`${openIssues}`} detail={`Across ${blocked.length} blocked records`} icon={ShieldAlert} />
            <MetricCard label="Paid this month" value={money(paid.reduce((sum, event) => sum + finalNetPayout(event), 0))} detail={`${paid.length} completed settlement${paid.length === 1 ? "" : "s"}`} icon={Banknote} />
          </>
        )}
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
            {(["attention", "approval", "ready", "hold", "overdue", "paid", "all"] as QueueFilter[]).map((item) => {
              const label = item === "all" ? `All events (${events.length})` : item === "attention" ? `Needs action (${actionRecords.length})` : item === "approval" ? `Awaiting approval (${approvals.length})` : item === "hold" ? `In hold (${held.length})` : item === "ready" ? `Ready (${ready.length})` : item === "overdue" ? "Overdue" : `Paid (${paid.length})`;
              return (
                <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)}>
                  {label}
                </Button>
              );
            })}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <div className="p-6">
              <EmptyQueue />
            </div>
          ) : (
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
                          <p className="mt-1 text-xs text-muted-foreground">
                            {event.organizer} · {event.eventDate}
                          </p>
                        </button>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Badge variant="secondary">{eventStateLabel[event.eventState]}</Badge>
                          <Badge variant="outline" className={statusClass(event.afterStatus)}>
                            {afterLabel[event.afterStatus]}
                          </Badge>
                          {lateDays > 0 && <Badge variant="destructive">{lateDays}d overdue</Badge>}
                        </div>
                      </div>

                      <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-5">
                        <div>
                          <dt className="text-xs text-muted-foreground">Paid registrations</dt>
                          <dd className="mt-1 font-semibold">{event.registrations.paid.toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Gross sales</dt>
                          <dd className="mt-1 font-semibold">{money(event.gross)}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Deductions</dt>
                          <dd className="mt-1 font-semibold text-muted-foreground">−{money(afterEventDeductions(event))}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Final payout</dt>
                          <dd className="mt-1 font-bold">{money(finalNetPayout(event))}</dd>
                        </div>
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
                        <Button size="sm" variant={event.afterStatus === "ready" ? "default" : "outline"} onClick={() => onOpen(event.id)}>
                          {nextAction(event, issueCount)}
                          <ChevronRight className="ml-1 h-4 w-4" />
                        </Button>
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

function MonthlyDashboard({ events, actor, onOpen }: { events: PayoutDemoEvent[]; actor: PayoutDemoActor; onOpen: (id: string, cycle: MonthlyView) => void }) {
  const [filter, setFilter] = useState<QueueFilter>(actor === "approver" ? "approval" : "attention");
  const [search, setSearch] = useState("");
  const [cycleView, setCycleView] = useState<MonthlyView>("Sep 2026");
  const isFinal = cycleView === "Final settlement";
  const finalStatuses = ["true-up", "true-up-approval", "true-up-returned", "true-up-ready", "true-up-failed", "settled", "recovery", "recovery-open", "recovery-partial", "recovered"];
  const records = events.flatMap((event) => {
    const cycle = isFinal ? undefined : event.cycles.find((item) => item.label === cycleView);
    if (!cycle && !(isFinal && finalStatuses.includes(event.monthlyStatus))) return [];
    const status = isFinal ? event.monthlyStatus : cycle!.status;
    const amount = isFinal ? Math.abs(finalTrueUpBalance(event)) : cycle!.advance;
    const reserve = isFinal ? totalReserve(event) : cycle!.reserve;
    const cycleIndex = cycle ? event.cycles.findIndex((item) => item.id === cycle.id) : event.cycles.length;
    const previous = event.cycles
      .slice(0, cycleIndex)
      .filter((item) => item.status === "paid")
      .reduce((sum, item) => sum + item.advance, 0);
    const exposureAmount = previous + (!isFinal && cycle!.status !== "paid" ? amount : 0);
    const issues = event.monthlyIssues.filter((issue) => !issue.resolved && (!issue.scope || issue.scope === cycleView));
    return [
      {
        event,
        cycle,
        status,
        amount,
        reserve,
        previous,
        issues,
        exposure: Math.min(100, Math.round((exposureAmount / event.advanceCap) * 100)),
      },
    ];
  });
  const attentionStatuses = ["blocked", "failed", "returned", "true-up", "true-up-returned", "true-up-failed", "recovery", "recovery-open", "recovery-partial"];
  const approvalStatuses = ["approval", "true-up-approval"];
  const transferableStatuses = ["ready", "true-up-ready"];
  const activeStatuses = ["review", "approval", "ready", "true-up", "true-up-approval", "true-up-ready"];
  const paidStatuses = ["paid", "settled", "recovered"];
  const attention = records.filter((record) => attentionStatuses.includes(record.status));
  const approvals = records.filter((record) => approvalStatuses.includes(record.status));
  const transferable = records.filter((record) => transferableStatuses.includes(record.status));
  const visible = records
    .filter((record) => {
      const matchesText = `${record.event.event} ${record.event.organizer}`.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "all" || (filter === "attention" && (attentionStatuses.includes(record.status) || record.status === "review")) || (filter === "approval" && approvalStatuses.includes(record.status)) || (filter === "ready" && activeStatuses.includes(record.status)) || (filter === "hold" && record.status === "open") || (filter === "paid" && paidStatuses.includes(record.status));
      return matchesText && matchesFilter;
    })
    .sort((a, b) => {
      const priority = (status: string) => (status === "failed" || status === "true-up-failed" ? 0 : status === "blocked" || status === "recovery" ? 1 : status === "returned" || status === "true-up-returned" ? 2 : approvalStatuses.includes(status) ? 3 : status === "review" || status === "true-up" ? 4 : transferableStatuses.includes(status) ? 5 : status === "open" ? 6 : 7);
      return priority(a.status) - priority(b.status);
    });

  useEffect(() => setFilter(actor === "approver" ? "approval" : "attention"), [actor, cycleView]);

  const labelFor = (status: string) => monthlyLabel[status as MonthlyPayoutStatus | MonthlyCycleStatus] ?? status;
  const actionFor = (status: string, balance: number) => {
    if (status === "open") return "View open cycle";
    if (status === "blocked") return "Resolve issues";
    if (status === "failed" || status === "true-up-failed") return "Repair & retry";
    if (status === "returned" || status === "true-up-returned") return "Review feedback";
    if (status === "approval" || status === "true-up-approval") return actor === "approver" ? "Review approval" : "Awaiting approval";
    if (status === "ready" || status === "true-up-ready") return "Record transfer";
    if (status === "review" || status === "true-up") return "Review calculation";
    if (balance < 0 && isFinal) return "Review recovery";
    return paidStatuses.includes(status) ? "View statement" : "Open record";
  };
  const exportBatch = () => downloadCsv(`option-b-${cycleView.toLowerCase().replace(/ /g, "-")}.csv`, [["Event", "Organizer", "Cycle", "Status", "Previous advances", "Reserve", "Current amount", "Final balance"], ...visible.map(({ event, status, previous, reserve, amount }) => [event.event, event.organizer, cycleView, labelFor(status), previous, reserve, amount, isFinal ? finalTrueUpBalance(event) : ""])]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <Badge variant="outline">Monthly advance policy</Badge>
          <h2 className="mt-2 text-2xl font-bold">{actor === "approver" ? "Monthly payout approval inbox" : "Monthly payout operations"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{actor === "approver" ? "Review locked cycle or final true-up snapshots independently before funds move." : "Close cycles, control advance exposure, transfer approved payouts, and reconcile every event after it ends."}</p>
        </div>
        <Button variant="outline" onClick={exportBatch}>
          <Download className="mr-2 h-4 w-4" />
          Export {cycleView}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Payout cycle">
        {(["Jul 2026", "Aug 2026", "Sep 2026", "Final settlement"] as MonthlyView[]).map((cycle) => (
          <Button key={cycle} role="tab" aria-selected={cycleView === cycle} variant={cycleView === cycle ? "default" : "outline"} onClick={() => setCycleView(cycle)}>
            <CalendarClock className="mr-2 h-4 w-4" />
            {cycle}
          </Button>
        ))}
      </div>

      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-semibold">{isFinal ? "Final settlement reconciles entitlement against every advance" : cycleView === "Sep 2026" ? "September cutoff is controlled by the system" : `${cycleView} cycle is locked for audit`}</p>
            <p className="mt-1 text-sm text-muted-foreground">{isFinal ? "A positive balance becomes a final payment; a negative balance opens a recovery case." : cycleView === "Sep 2026" ? "Finance can inspect live exposure now; only cleared transactions enter the locked snapshot at cutoff." : `Calculations, approvals, references, and evidence for ${cycleView} cannot be edited.`}</p>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <div>
              <span className="text-muted-foreground">Records</span>
              <p className="font-bold">{records.length}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Attention</span>
              <p className="font-bold text-destructive">{attention.length}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Approved to transfer</span>
              <p className="font-bold">{money(transferable.reduce((sum, record) => sum + record.amount, 0))}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actor === "approver" ? (
          <>
            <MetricCard label="Awaiting your approval" value={`${approvals.length}`} detail={money(approvals.reduce((sum, record) => sum + record.amount, 0))} icon={FileText} active={filter === "approval"} onClick={() => setFilter("approval")} />
            <MetricCard label="Returned to operator" value={`${records.filter((record) => ["returned", "true-up-returned"].includes(record.status)).length}`} detail="Changes requested" icon={Send} />
            <MetricCard label="Approved to transfer" value={`${transferable.length}`} detail={money(transferable.reduce((sum, record) => sum + record.amount, 0))} icon={WalletCards} />
            <MetricCard label="Risk reserve retained" value={money(records.reduce((sum, record) => sum + record.reserve, 0))} detail={isFinal ? "Reconciled at final settlement" : cycleView} icon={ShieldCheck} />
          </>
        ) : (
          <>
            <MetricCard label="Needs action" value={`${records.filter((record) => attentionStatuses.includes(record.status) || record.status === "review").length}`} detail="Exceptions, preparation, and recovery" icon={ShieldAlert} active={filter === "attention"} onClick={() => setFilter("attention")} />
            <MetricCard label="Ready to transfer" value={money(transferable.reduce((sum, record) => sum + record.amount, 0))} detail={`${transferable.length} approved record${transferable.length === 1 ? "" : "s"}`} icon={CircleDollarSign} active={filter === "ready"} onClick={() => setFilter("ready")} />
            <MetricCard label="Risk reserve retained" value={money(records.reduce((sum, record) => sum + record.reserve, 0))} detail={isFinal ? "Reconciled at final settlement" : cycleView} icon={ShieldCheck} />
            <MetricCard label="Advanced to date" value={money(events.reduce((sum, event) => sum + totalAdvanced(event), 0))} detail="All paid monthly cycles" icon={TrendingUp} active={filter === "paid"} onClick={() => setFilter("paid")} />
          </>
        )}
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>{cycleView} payout records</CardTitle>
              <CardDescription>{isFinal ? "Final entitlement minus advances already transferred. Reserve is never added twice." : "Each event has its own cycle state, cumulative exposure, approval snapshot, and transfer evidence."}</CardDescription>
            </div>
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event or organizer" className="pl-9" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["attention", "approval", "ready", "hold", "paid", "all"] as QueueFilter[]).map((item) => (
              <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)}>
                {item === "attention" ? "Needs action" : item === "approval" ? `Awaiting approval (${approvals.length})` : item === "ready" ? "Active payouts" : item === "hold" ? "Cycle open" : item === "paid" ? "Paid / settled" : `All records (${records.length})`}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <div className="p-6">
              <EmptyQueue />
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[1160px] text-sm">
                  <thead className="border-y border-border bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 text-left font-medium">Event / Cycle</th>
                      <th className="px-4 py-3 text-right font-medium">Cleared sales</th>
                      <th className="px-4 py-3 text-right font-medium">Previous advances</th>
                      <th className="px-4 py-3 text-right font-medium">Reserve</th>
                      <th className="px-4 py-3 text-right font-medium">{isFinal ? "Balance" : "This cycle"}</th>
                      <th className="px-4 py-3 text-left font-medium">Exposure</th>
                      <th className="px-4 py-3 text-left font-medium">Issues</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-5 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map(({ event, cycle, status, amount, reserve, previous, issues, exposure }) => {
                      const balance = finalTrueUpBalance(event);
                      return (
                        <tr key={`${event.id}-${cycleView}`} className="border-b border-border last:border-0 hover:bg-muted/30">
                          <td className="px-5 py-4">
                            <button type="button" onClick={() => onOpen(event.id, cycleView)} className="text-left">
                              <p className="font-semibold hover:text-primary">{event.event}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {cycleView} · {event.organizer}
                                {cycle?.dueDate ? ` · Due ${cycle.dueDate}` : ""}
                              </p>
                            </button>
                          </td>
                          <td className="px-4 py-4 text-right">{money(cycle?.clearedSales ?? event.gross)}</td>
                          <td className="px-4 py-4 text-right">{money(previous)}</td>
                          <td className="px-4 py-4 text-right text-warning-foreground">{money(reserve)}</td>
                          <td className={`px-4 py-4 text-right font-bold ${isFinal && balance < 0 ? "text-destructive" : ""}`}>{isFinal && balance < 0 ? `Recover ${money(Math.abs(balance))}` : money(amount)}</td>
                          <td className="px-4 py-4">
                            <div className="w-28">
                              <div className="mb-1 flex justify-between text-[10px]">
                                <span>{exposure}%</span>
                                <span>cap</span>
                              </div>
                              <Progress value={exposure} className="h-1.5" />
                            </div>
                          </td>
                          <td className="px-4 py-4">{issues.length ? <Badge variant="destructive">{issues.length} open</Badge> : <span className="text-success">Eligible</span>}</td>
                          <td className="px-4 py-4">
                            <Badge variant="outline" className={statusClass(status as MonthlyPayoutStatus)}>
                              {labelFor(status)}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Button size="sm" variant={transferableStatuses.includes(status) ? "default" : "outline"} onClick={() => onOpen(event.id, cycleView)}>
                              {actionFor(status, balance)}
                              <ChevronRight className="ml-1 h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3 p-4 md:hidden">
                {visible.map(({ event, cycle, status, amount, issues }) => {
                  const balance = finalTrueUpBalance(event);
                  return (
                    <button key={`${event.id}-${cycleView}-mobile`} type="button" onClick={() => onOpen(event.id, cycleView)} className="w-full rounded-xl border border-border p-4 text-left">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{event.event}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {cycleView} · {event.organizer}
                            {cycle?.dueDate ? ` · Due ${cycle.dueDate}` : ""}
                          </p>
                        </div>
                        <Badge variant="outline" className={statusClass(status as MonthlyPayoutStatus)}>
                          {labelFor(status)}
                        </Badge>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">{isFinal ? "Final balance" : "This cycle"}</p>
                          <p className={isFinal && balance < 0 ? "font-bold text-destructive" : "font-bold"}>{isFinal && balance < 0 ? `Recover ${money(Math.abs(balance))}` : money(amount)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Open issues</p>
                          <p className={issues.length ? "font-semibold text-destructive" : "font-semibold text-success"}>{issues.length || "None"}</p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-end text-sm font-semibold text-primary">
                        {actionFor(status, balance)}
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CalculationRows({ event, mode, monthlyView, onInspect }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; monthlyView?: MonthlyView; onInspect?: (detail: { label: string; value: number }) => void }) {
  const cycle = monthlyView && monthlyView !== "Final settlement" ? event.cycles.find((item) => item.label === monthlyView) : event.cycles[event.cycles.length - 1];
  const isFinal = mode === "monthly" && monthlyView === "Final settlement";
  const rows =
    mode === "after-event"
      ? ([
          ["Gross registration sales", event.gross],
          ["Refunded", -event.refunded],
          ["Pending refund exposure", -event.pendingRefund],
          ["Payment processing fees", -event.processingFees],
          ["Platform commission", -event.platformFee],
          ["Service fee", -event.serviceFee],
          ["Manual adjustments", event.adjustment],
        ] as const)
      : isFinal
        ? ([
            ["Final net entitlement", finalNetPayout(event)],
            ["Advances already transferred", -totalAdvanced(event)],
          ] as const)
        : ([
            ["Cleared sales this cycle", cycle?.clearedSales ?? 0],
            ["Refunds this cycle", -(cycle?.refunds ?? 0)],
            ["Provisional fees", -(cycle?.fees ?? 0)],
            [`Risk reserve ${event.reserveRate}%`, -(cycle?.reserve ?? 0)],
          ] as const);
  const total = mode === "after-event" ? finalNetPayout(event) : isFinal ? finalTrueUpBalance(event) : (cycle?.advance ?? 0);
  const totalLabel = mode === "after-event" ? "Final organizer payout" : isFinal ? (total < 0 ? "Organizer repayment required" : "Final payment due") : "Monthly advance";
  return (
    <div className="space-y-1">
      {rows.map(([label, value]) => (
        <button type="button" key={label} onClick={() => onInspect?.({ label, value })} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-muted">
          <span className="flex items-center gap-2 text-muted-foreground">
            {label}
            {mode === "after-event" && <ChevronRight className="h-3.5 w-3.5" />}
          </span>
          <span className={value < 0 ? "text-muted-foreground" : "font-medium"}>
            {value < 0 ? "−" : value > 0 && label === "Manual adjustments" ? "+" : ""}
            {money(Math.abs(value))}
          </span>
        </button>
      ))}
      <div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-4">
        <span className="font-semibold">{totalLabel}</span>
        <span className={`text-xl font-bold ${total < 0 ? "text-destructive" : "text-success"}`}>{total < 0 ? `−${money(Math.abs(total))}` : money(total)}</span>
      </div>
      {isFinal && <p className="px-3 pt-2 text-xs text-muted-foreground">Reserve is already reflected in the lower advances and is not added again during true-up.</p>}
    </div>
  );
}

function ReadinessChecklist({ event, mode, monthlyView }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; monthlyView?: MonthlyView }) {
  const cycle = monthlyView && monthlyView !== "Final settlement" ? event.cycles.find((item) => item.label === monthlyView) : undefined;
  const isFinal = mode === "monthly" && monthlyView === "Final settlement";
  const issues = mode === "monthly" && monthlyView ? monthlyIssuesForView(event, monthlyView) : payoutIssues(event, mode);
  const checks =
    mode === "after-event"
      ? [
          ["Event is closed", event.eventState === "ended" || event.eventState === "cancelled"],
          ["Refund hold completed", event.afterStatus !== "upcoming" && event.afterStatus !== "hold"],
          ["Payment reconciliation matched", event.reconciliationDifference === 0 || issues.find((issue) => issue.id.includes("reconcile"))?.resolved],
          ["Payout account verified", event.bankVerified],
          ["No unresolved blocking issue", !issues.some((issue) => !issue.resolved && issue.severity === "blocking")],
        ]
      : isFinal
        ? [
            ["Event is closed", event.eventState === "ended" || event.eventState === "cancelled"],
            ["Every paid advance is included", event.cycles.filter((item) => item.status === "paid").length > 0],
            ["Final entitlement is reconciled", event.reconciliationDifference === 0],
            ["Payout account verified", event.bankVerified],
            ["No unresolved blocking issue", !issues.some((issue) => !issue.resolved && issue.severity === "blocking")],
          ]
        : [
            ["Cycle sales are cleared", cycle?.status !== "open"],
            ["Payout account verified", event.bankVerified],
            ["Refund rate within policy", event.registrations.refunded / event.registrations.total < 0.1],
            ["Advance remains below cap", totalAdvanced(event) + (cycle?.status === "paid" ? 0 : (cycle?.advance ?? 0)) <= event.advanceCap],
            ["No unresolved blocking issue", !issues.some((issue) => !issue.resolved && issue.severity === "blocking")],
          ];
  return (
    <div className="space-y-3">
      {checks.map(([label, passed]) => (
        <div key={String(label)} className="flex items-center gap-2 text-sm">
          {passed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <XCircle className="h-4 w-4 shrink-0 text-destructive" />}
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

function OrganizerStatement({ event, mode, monthlyView }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; monthlyView?: MonthlyView }) {
  const cycle = monthlyView && monthlyView !== "Final settlement" ? event.cycles.find((item) => item.label === monthlyView) : event.cycles[event.cycles.length - 1];
  const isFinal = mode === "monthly" && monthlyView === "Final settlement";
  const balance = finalTrueUpBalance(event);
  const amount = mode === "after-event" ? finalNetPayout(event) : isFinal ? Math.abs(balance) : (cycle?.advance ?? 0);
  const title = mode === "after-event" ? "Final payout receipt" : isFinal ? (balance < 0 ? "Recovery settlement statement" : "Final settlement statement") : "Monthly advance statement";
  const payoutReference = mode === "after-event" ? event.payoutReference : isFinal ? event.monthlyFinalReference : cycle?.reference;
  const notifiedAt = mode === "after-event" ? event.organizerNotifiedAt : isFinal ? event.monthlyOrganizerNotifiedAt : cycle?.status === "paid" ? cycle.transferDate : undefined;
  const content = [`MYTRAILS ${title.toUpperCase()}`, `Event: ${event.event}`, `Organizer: ${event.organizer}`, `Amount: ${money(amount)}`, `Account: ${event.bank}`, `Reference: ${payoutReference ?? "DEMO-TRANSFER-2026"}`, isFinal ? `Final net entitlement: ${money(finalNetPayout(event))}` : "", isFinal ? `Advances already transferred: ${money(totalAdvanced(event))}` : ""].filter(Boolean).join("\n");
  return (
    <Card className="border-success/30 bg-success/5">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge className="bg-success text-success-foreground">Organizer view</Badge>
              {notifiedAt && (
                <Badge variant="outline" className="border-success/30 text-success">
                  Notification delivered
                </Badge>
              )}
            </div>
            <CardTitle className="mt-3 flex items-center gap-2">
              <ReceiptText className="h-5 w-5" />
              {title}
            </CardTitle>
            <CardDescription>
              Preview of the document available to {event.organizer}.{notifiedAt ? ` Delivered ${notifiedAt}.` : ""}
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => downloadFile(`${event.id}-${isFinal ? "final-settlement" : "payout-statement"}.txt`, content)}>
            <Download className="mr-2 h-4 w-4" />
            Download statement
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">{isFinal && balance < 0 ? "Recovered" : "Amount"}</p>
            <p className="mt-1 text-2xl font-bold">{money(amount)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{isFinal && balance < 0 ? "Recovered from" : "Paid to"}</p>
            <p className="mt-1 font-semibold">{event.bank}</p>
            <p className="text-xs text-muted-foreground">{event.accountName}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Reference</p>
            <p className="mt-1 font-semibold">{payoutReference ?? "DEMO-TRANSFER-2026"}</p>
          </div>
        </div>
        {mode === "monthly" && !isFinal && <p className="mt-4 rounded-lg bg-background p-3 text-xs text-muted-foreground">This advance is provisional. The final registration bracket, refunds, reserves, and earlier advances will be reconciled after the event.</p>}
        {isFinal && (
          <p className="mt-4 rounded-lg bg-background p-3 text-xs text-muted-foreground">
            Final entitlement {money(finalNetPayout(event))} minus advances {money(totalAdvanced(event))}. Reserve is not added twice.
          </p>
        )}
        {mode === "after-event" && (
          <p className="mt-4 rounded-lg bg-background p-3 text-xs text-muted-foreground">
            Gross {money(event.gross)} · Refunds and exposure −{money(event.refunded + event.pendingRefund)} · Fees and commission −{money(event.processingFees + event.platformFee + event.serviceFee)} · Transfer confirmed {event.afterTransferDate ?? "in the demo workspace"}.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function EventDetail({ event, mode, actor, monthlyView, onBack, onUpdate }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; actor: PayoutDemoActor; monthlyView?: MonthlyView; onBack: () => void; onUpdate: (updater: (event: PayoutDemoEvent) => PayoutDemoEvent) => void }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sendBackOpen, setSendBackOpen] = useState(false);
  const [sendBackReason, setSendBackReason] = useState("");
  const [calculationDetail, setCalculationDetail] = useState<{
    label: string;
    value: number;
  } | null>(null);
  const [reference, setReference] = useState("SCB-210926-1842");
  const [proofName, setProofName] = useState("");
  const [transferDate, setTransferDate] = useState("2026-09-21T16:20");
  const [reserveRate, setReserveRate] = useState(event.reserveRate);
  const [reserveReason, setReserveReason] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scenarioIssues = mode === "monthly" && monthlyView ? monthlyIssuesForView(event, monthlyView) : payoutIssues(event, mode);
  const openIssues = scenarioIssues.filter((issue) => !issue.resolved);
  const hasBlockingIssues = openIssues.some((issue) => issue.severity === "blocking");
  const isFinalView = mode === "monthly" && monthlyView === "Final settlement";
  const latest = monthlyView && monthlyView !== "Final settlement" ? event.cycles.find((cycle) => cycle.label === monthlyView) : event.cycles[event.cycles.length - 1];
  const net = finalNetPayout(event);
  const advanced = totalAdvanced(event);
  const proposed = latest?.status === "paid" ? 0 : (latest?.advance ?? 0);
  const exposure = Math.min(100, Math.round(((advanced + proposed) / event.advanceCap) * 100));
  const status = mode === "after-event" ? event.afterStatus : isFinalView ? event.monthlyStatus : (latest?.status ?? event.monthlyStatus);
  const reserveLocked = Boolean(latest && ["approval", "returned", "ready", "failed", "paid"].includes(latest.status));
  const isComplete = mode === "after-event" ? event.afterStatus === "paid" : isFinalView ? event.monthlyStatus === "settled" || event.monthlyStatus === "recovered" : latest?.status === "paid";
  const demoTimestamp = "21 Sep 2026, 16:20";
  const activity = mode === "after-event" ? event.afterActivity : isFinalView ? event.monthlyActivity : latest?.activity;

  const resolveIssues = () =>
    onUpdate((current) => {
      if (mode === "after-event")
        return {
          ...current,
          afterIssues: current.afterIssues.map((issue) => ({
            ...issue,
            resolved: true,
            resolutionNote: "Validated in the demo workspace.",
            resolvedBy: "Nina · Finance Operator",
            resolvedAt: demoTimestamp,
            evidenceName: issue.id.includes("reconcile") ? "gateway-reconciliation.csv" : issue.evidenceName,
          })),
          reconciliationDifference: 0,
          bankVerified: true,
          afterStatus: "review",
          afterActivity: [
            {
              id: `resolved-${Date.now()}`,
              title: "Blocking checks resolved",
              detail: `${current.afterIssues.filter((issue) => !issue.resolved).length} item(s) documented with evidence.`,
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
              tone: "success",
            },
            ...(current.afterActivity ?? []),
          ],
        };
      const scopedIssues = current.monthlyIssues.filter((issue) => !issue.scope || issue.scope === monthlyView);
      const bankIssueResolved = scopedIssues.some((issue) => !issue.resolved && (issue.id.includes("transfer") || issue.id.includes("bank") || issue.title.toLowerCase().includes("account")));
      return {
        ...current,
        monthlyIssues: current.monthlyIssues.map((issue) =>
          !issue.scope || issue.scope === monthlyView
            ? {
                ...issue,
                resolved: true,
                resolutionNote: "Validated against the cycle support pack.",
                resolvedBy: "Nina · Finance Operator",
                resolvedAt: demoTimestamp,
                evidenceName: issue.evidenceName ?? "cycle-control-pack.pdf",
              }
            : issue,
        ),
        reconciliationDifference: scopedIssues.some((issue) => issue.id.includes("reconcile")) ? 0 : current.reconciliationDifference,
        bankVerified: bankIssueResolved ? true : current.bankVerified,
        cycles: latest
          ? current.cycles.map((cycle) =>
              cycle.id === latest.id
                ? {
                    ...cycle,
                    status: "review",
                    activity: [
                      {
                        id: `resolved-${Date.now()}`,
                        title: "Cycle blockers resolved",
                        detail: `${scopedIssues.filter((issue) => !issue.resolved).length} item(s) documented with evidence.`,
                        actor: "Nina · Finance Operator",
                        at: demoTimestamp,
                        tone: "success",
                      },
                      ...(cycle.activity ?? []),
                    ],
                  }
                : cycle,
            )
          : current.cycles,
      };
    });

  const resolveOneIssue = (issueId: string) =>
    onUpdate((current) =>
      mode === "after-event"
        ? {
            ...current,
            afterIssues: current.afterIssues.map((item) =>
              item.id === issueId
                ? {
                    ...item,
                    resolved: true,
                    resolutionNote: "Validated against the supporting finance records.",
                    resolvedBy: "Nina · Finance Operator",
                    resolvedAt: demoTimestamp,
                    evidenceName: item.id.includes("reconcile") ? "gateway-reconciliation.csv" : item.evidenceName,
                  }
                : item,
            ),
            reconciliationDifference: issueId.includes("reconcile") ? 0 : current.reconciliationDifference,
            bankVerified: issueId.includes("transfer") || issueId.includes("bank") ? true : current.bankVerified,
            afterActivity: [
              {
                id: `issue-${Date.now()}`,
                title: "Exception resolved",
                detail: current.afterIssues.find((item) => item.id === issueId)?.title ?? "Finance exception resolved.",
                actor: "Nina · Finance Operator",
                at: demoTimestamp,
                tone: "success",
              },
              ...(current.afterActivity ?? []),
            ],
          }
        : {
            ...current,
            monthlyIssues: current.monthlyIssues.map((item) =>
              item.id === issueId
                ? {
                    ...item,
                    resolved: true,
                    resolutionNote: "Validated against the cycle support pack.",
                    resolvedBy: "Nina · Finance Operator",
                    resolvedAt: demoTimestamp,
                    evidenceName: item.evidenceName ?? "cycle-control-pack.pdf",
                  }
                : item,
            ),
            reconciliationDifference: issueId.includes("reconcile") ? 0 : current.reconciliationDifference,
            bankVerified: issueId.includes("transfer") || issueId.includes("bank") ? true : current.bankVerified,
            cycles: latest
              ? current.cycles.map((cycle) =>
                  cycle.id === latest.id
                    ? {
                        ...cycle,
                        activity: [
                          {
                            id: `issue-${Date.now()}`,
                            title: "Cycle exception resolved",
                            detail: current.monthlyIssues.find((item) => item.id === issueId)?.title ?? "Monthly payout exception resolved.",
                            actor: "Nina · Finance Operator",
                            at: demoTimestamp,
                            tone: "success",
                          },
                          ...(cycle.activity ?? []),
                        ],
                      }
                    : cycle,
                )
              : current.cycles,
            monthlyActivity: isFinalView
              ? [
                  {
                    id: `issue-${Date.now()}`,
                    title: "Final exception resolved",
                    detail: current.monthlyIssues.find((item) => item.id === issueId)?.title ?? "Final settlement exception resolved.",
                    actor: "Nina · Finance Operator",
                    at: demoTimestamp,
                    tone: "success",
                  },
                  ...(current.monthlyActivity ?? []),
                ]
              : current.monthlyActivity,
          },
    );

  const primary = useMemo(() => {
    if (mode === "after-event") {
      if (event.afterStatus === "upcoming")
        return {
          label: "Event has not ended",
          disabled: true,
          next: event.afterStatus,
        };
      if (event.afterStatus === "hold") return null;
      if (actor === "approver")
        return event.afterStatus === "approval"
          ? {
              label: "Approve final payout",
              disabled: false,
              next: "ready" as AfterEventStatus,
            }
          : null;
      if (event.afterStatus === "blocked")
        return {
          label: "Resolve demo blockers",
          disabled: false,
          next: "review" as AfterEventStatus,
        };
      if (event.afterStatus === "failed")
        return {
          label: "Confirm account & retry",
          disabled: false,
          next: "ready" as AfterEventStatus,
        };
      if (event.afterStatus === "returned")
        return {
          label: "Revise settlement",
          disabled: false,
          next: "review" as AfterEventStatus,
        };
      if (event.afterStatus === "review")
        return {
          label: "Submit for approval",
          disabled: hasBlockingIssues || !event.bankVerified,
          next: "approval" as AfterEventStatus,
        };
      if (event.afterStatus === "approval") return null;
      if (event.afterStatus === "ready")
        return {
          label: "Record transfer",
          disabled: !reference.trim() || !proofName || !transferDate,
          next: "paid" as AfterEventStatus,
        };
      return null;
    }
    if (!isFinalView) {
      if (!latest || latest.status === "paid" || latest.status === "open") return null;
      if (actor === "approver")
        return latest.status === "approval"
          ? {
              label: "Approve monthly advance",
              disabled: false,
              next: "ready" as MonthlyCycleStatus,
            }
          : null;
      if (latest.status === "blocked")
        return {
          label: "Resolve cycle blockers",
          disabled: false,
          next: "review" as MonthlyCycleStatus,
        };
      if (latest.status === "failed")
        return {
          label: "Confirm account & retry",
          disabled: false,
          next: "ready" as MonthlyCycleStatus,
        };
      if (latest.status === "returned")
        return {
          label: "Revise monthly advance",
          disabled: false,
          next: "review" as MonthlyCycleStatus,
        };
      if (latest.status === "review")
        return {
          label: "Submit monthly advance",
          disabled: hasBlockingIssues || !event.bankVerified,
          next: "approval" as MonthlyCycleStatus,
        };
      if (latest.status === "approval") return null;
      if (latest.status === "ready")
        return {
          label: "Record monthly transfer",
          disabled: !reference.trim() || !proofName || !transferDate,
          next: "paid" as MonthlyCycleStatus,
        };
      return null;
    }
    if (actor === "approver")
      return event.monthlyStatus === "true-up-approval"
        ? {
            label: "Approve final true-up",
            disabled: false,
            next: "true-up-ready" as MonthlyPayoutStatus,
          }
        : null;
    if (event.monthlyStatus === "true-up")
      return {
        label: "Submit final true-up",
        disabled: hasBlockingIssues || !event.bankVerified,
        next: "true-up-approval" as MonthlyPayoutStatus,
      };
    if (event.monthlyStatus === "true-up-returned")
      return {
        label: "Revise final true-up",
        disabled: false,
        next: "true-up" as MonthlyPayoutStatus,
      };
    if (event.monthlyStatus === "true-up-ready")
      return {
        label: "Record final true-up transfer",
        disabled: !reference.trim() || !proofName || !transferDate,
        next: "settled" as MonthlyPayoutStatus,
      };
    if (event.monthlyStatus === "true-up-failed")
      return {
        label: "Confirm account & retry",
        disabled: false,
        next: "true-up-ready" as MonthlyPayoutStatus,
      };
    if (event.monthlyStatus === "recovery")
      return {
        label: "Create recovery case",
        disabled: false,
        next: "recovery-open" as MonthlyPayoutStatus,
      };
    if (event.monthlyStatus === "recovery-open")
      return {
        label: "Record first repayment",
        disabled: false,
        next: "recovery-partial" as MonthlyPayoutStatus,
      };
    if (event.monthlyStatus === "recovery-partial")
      return {
        label: "Mark balance recovered",
        disabled: false,
        next: "recovered" as MonthlyPayoutStatus,
      };
    return null;
  }, [actor, event, mode, hasBlockingIssues, reference, proofName, transferDate, isFinalView, latest]);

  const commitPrimary = () => {
    if (!primary) return;
    if (mode === "after-event" && event.afterStatus === "blocked") {
      resolveIssues();
      setConfirmOpen(false);
      return;
    }
    if (mode === "after-event") {
      onUpdate((current) => {
        if (current.afterStatus === "failed")
          return {
            ...current,
            afterStatus: "ready",
            bankVerified: true,
            failedReason: undefined,
            afterIssues: current.afterIssues.map((issue) =>
              issue.id.includes("transfer") || issue.id.includes("bank")
                ? {
                    ...issue,
                    resolved: true,
                    resolutionNote: "Replacement payout account verified before retry.",
                    resolvedBy: "Nina · Finance Operator",
                    resolvedAt: demoTimestamp,
                  }
                : issue,
            ),
            afterActivity: [
              {
                id: `retry-${Date.now()}`,
                title: "Payout account re-verified",
                detail: "The failed transfer is ready to retry against the verified destination.",
                actor: "Nina · Finance Operator",
                at: demoTimestamp,
                tone: "success",
              },
              ...(current.afterActivity ?? []),
            ],
          };
        if (current.afterStatus === "returned")
          return {
            ...current,
            afterStatus: "review",
            afterActivity: [
              {
                id: `revision-${Date.now()}`,
                title: "Revision started",
                detail: current.afterReturnReason ?? "Approver feedback acknowledged.",
                actor: "Nina · Finance Operator",
                at: demoTimestamp,
              },
              ...(current.afterActivity ?? []),
            ],
          };
        if (current.afterStatus === "review") {
          const snapshotId = `SET-${current.id.slice(0, 3).toUpperCase()}-2026-02`;
          return {
            ...current,
            afterStatus: "approval",
            afterReturnReason: undefined,
            afterSnapshot: {
              id: snapshotId,
              amount: finalNetPayout(current),
              gross: current.gross,
              deductions: afterEventDeductions(current),
              bank: current.bank,
              submittedAt: demoTimestamp,
              submittedBy: "Nina · Finance Operator",
            },
            afterActivity: [
              {
                id: `submitted-${Date.now()}`,
                title: "Submitted for approval",
                detail: `Calculation snapshot ${snapshotId} locked at ${money(finalNetPayout(current))}.`,
                actor: "Nina · Finance Operator",
                at: demoTimestamp,
              },
              ...(current.afterActivity ?? []),
            ],
          };
        }
        if (current.afterStatus === "approval")
          return {
            ...current,
            afterStatus: "ready",
            afterApprovedAt: demoTimestamp,
            afterActivity: [
              {
                id: `approved-${Date.now()}`,
                title: "Final payout approved",
                detail: `${current.afterSnapshot?.id ?? "Settlement snapshot"} approved for transfer.`,
                actor: "Mek · Finance Lead",
                at: demoTimestamp,
                tone: "success",
              },
              ...(current.afterActivity ?? []),
            ],
          };
        if (current.afterStatus === "ready")
          return {
            ...current,
            afterStatus: "paid",
            payoutReference: reference,
            afterTransferProof: proofName,
            afterTransferDate: transferDate.replace("T", " "),
            organizerNotifiedAt: demoTimestamp,
            afterActivity: [
              {
                id: `notified-${Date.now()}`,
                title: "Organizer notified",
                detail: "Receipt and final settlement statement delivered.",
                actor: "System",
                at: demoTimestamp,
                tone: "success",
              },
              {
                id: `paid-${Date.now()}`,
                title: "Transfer confirmed",
                detail: `${reference} recorded with ${proofName}.`,
                actor: "Nina · Finance Operator",
                at: demoTimestamp,
                tone: "success",
              },
              ...(current.afterActivity ?? []),
            ],
          };
        return current;
      });
      setConfirmOpen(false);
      return;
    }
    if (!isFinalView && latest?.status === "blocked") {
      resolveIssues();
      setConfirmOpen(false);
      return;
    }
    onUpdate((current) => {
      if (!isFinalView && latest) {
        const cycleIndex = current.cycles.findIndex((cycle) => cycle.id === latest.id);
        const previousAdvances = current.cycles
          .slice(0, cycleIndex)
          .filter((cycle) => cycle.status === "paid")
          .reduce((sum, cycle) => sum + cycle.advance, 0);
        const updateCycle = (updater: (cycle: MonthlyCycle) => MonthlyCycle) => current.cycles.map((cycle) => (cycle.id === latest.id ? updater(cycle) : cycle));
        if (latest.status === "failed")
          return {
            ...current,
            bankVerified: true,
            monthlyIssues: current.monthlyIssues.map((issue) =>
              issue.scope === monthlyView && issue.id.includes("transfer")
                ? {
                    ...issue,
                    resolved: true,
                    resolutionNote: "Replacement payout account verified before retry.",
                    resolvedBy: "Nina · Finance Operator",
                    resolvedAt: demoTimestamp,
                  }
                : issue,
            ),
            cycles: updateCycle((cycle) => ({
              ...cycle,
              status: "ready",
              failedReason: undefined,
              activity: [
                {
                  id: `retry-${Date.now()}`,
                  title: "Payout account re-verified",
                  detail: "The monthly advance is ready to retry.",
                  actor: "Nina · Finance Operator",
                  at: demoTimestamp,
                  tone: "success",
                },
                ...(cycle.activity ?? []),
              ],
            })),
          };
        if (latest.status === "returned")
          return {
            ...current,
            cycles: updateCycle((cycle) => ({
              ...cycle,
              status: "review",
              activity: [
                {
                  id: `revision-${Date.now()}`,
                  title: "Monthly revision started",
                  detail: cycle.returnReason ?? "Approver feedback acknowledged.",
                  actor: "Nina · Finance Operator",
                  at: demoTimestamp,
                },
                ...(cycle.activity ?? []),
              ],
            })),
          };
        if (latest.status === "review") {
          const snapshotId = `ADV-${current.id.slice(0, 3).toUpperCase()}-${latest.label.slice(0, 3).toUpperCase()}-02`;
          return {
            ...current,
            cycles: updateCycle((cycle) => ({
              ...cycle,
              status: "approval",
              returnReason: undefined,
              snapshot: {
                id: snapshotId,
                amount: cycle.advance,
                clearedSales: cycle.clearedSales,
                refunds: cycle.refunds,
                fees: cycle.fees,
                reserve: cycle.reserve,
                previousAdvances,
                bank: current.bank,
                submittedAt: demoTimestamp,
                submittedBy: "Nina · Finance Operator",
              },
              activity: [
                {
                  id: `submitted-${Date.now()}`,
                  title: "Monthly advance submitted",
                  detail: `${snapshotId} locked at ${money(cycle.advance)}.`,
                  actor: "Nina · Finance Operator",
                  at: demoTimestamp,
                },
                ...(cycle.activity ?? []),
              ],
            })),
          };
        }
        if (latest.status === "approval")
          return {
            ...current,
            cycles: updateCycle((cycle) => ({
              ...cycle,
              status: "ready",
              approvedAt: demoTimestamp,
              activity: [
                {
                  id: `approved-${Date.now()}`,
                  title: "Monthly advance approved",
                  detail: `${cycle.snapshot?.id ?? "Cycle snapshot"} approved for transfer.`,
                  actor: "Mek · Finance Lead",
                  at: demoTimestamp,
                  tone: "success",
                },
                ...(cycle.activity ?? []),
              ],
            })),
          };
        if (latest.status === "ready")
          return {
            ...current,
            cycles: updateCycle((cycle) => ({
              ...cycle,
              status: "paid",
              reference,
              transferProof: proofName,
              transferDate: transferDate.replace("T", " "),
              activity: [
                {
                  id: `paid-${Date.now()}`,
                  title: "Monthly advance transferred",
                  detail: `${reference} confirmed with ${proofName}; organizer statement delivered.`,
                  actor: "Nina · Finance Operator",
                  at: demoTimestamp,
                  tone: "success",
                },
                ...(cycle.activity ?? []),
              ],
            })),
          };
        return current;
      }
      if (current.monthlyStatus === "true-up") {
        const snapshotId = `TRUE-${current.id.slice(0, 3).toUpperCase()}-2026-02`;
        return {
          ...current,
          monthlyStatus: "true-up-approval",
          monthlyReturnReason: undefined,
          monthlyFinalSnapshot: {
            id: snapshotId,
            amount: Math.abs(finalTrueUpBalance(current)),
            clearedSales: current.gross,
            refunds: current.refunded + current.pendingRefund,
            fees: current.processingFees + current.platformFee + current.serviceFee,
            reserve: totalReserve(current),
            previousAdvances: totalAdvanced(current),
            bank: current.bank,
            submittedAt: demoTimestamp,
            submittedBy: "Nina · Finance Operator",
          },
          monthlyActivity: [
            {
              id: `true-up-submitted-${Date.now()}`,
              title: "Final true-up submitted",
              detail: `${snapshotId} locked at ${money(finalTrueUpBalance(current))}.`,
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      }
      if (current.monthlyStatus === "true-up-returned")
        return {
          ...current,
          monthlyStatus: "true-up",
          monthlyActivity: [
            {
              id: `true-up-revision-${Date.now()}`,
              title: "Final true-up revision started",
              detail: current.monthlyReturnReason ?? "Approver feedback acknowledged.",
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      if (current.monthlyStatus === "true-up-approval")
        return {
          ...current,
          monthlyStatus: "true-up-ready",
          monthlyApprovedAt: demoTimestamp,
          monthlyActivity: [
            {
              id: `true-up-approved-${Date.now()}`,
              title: "Final true-up approved",
              detail: `${current.monthlyFinalSnapshot?.id ?? "Final snapshot"} approved for transfer.`,
              actor: "Mek · Finance Lead",
              at: demoTimestamp,
              tone: "success",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      if (current.monthlyStatus === "true-up-ready")
        return {
          ...current,
          monthlyStatus: "settled",
          monthlyFinalReference: reference,
          monthlyTransferProof: proofName,
          monthlyTransferDate: transferDate.replace("T", " "),
          monthlyOrganizerNotifiedAt: demoTimestamp,
          monthlyActivity: [
            {
              id: `true-up-paid-${Date.now()}`,
              title: "Final true-up transferred",
              detail: `${reference} confirmed with ${proofName}; final statement delivered.`,
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
              tone: "success",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      if (current.monthlyStatus === "true-up-failed")
        return {
          ...current,
          monthlyStatus: "true-up-ready",
          bankVerified: true,
          monthlyActivity: [
            {
              id: `true-up-retry-${Date.now()}`,
              title: "Final payout destination re-verified",
              detail: "The final true-up is ready to retry.",
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
              tone: "success",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      if (current.monthlyStatus === "recovery")
        return {
          ...current,
          monthlyStatus: "recovery-open",
          recoveryPlan: current.recoveryPlan ?? `Recover ${money(Math.abs(finalTrueUpBalance(current)))} over three installments and suspend future payouts.`,
          monthlyActivity: [
            {
              id: `recovery-open-${Date.now()}`,
              title: "Recovery case opened",
              detail: `Organizer notified of the ${money(Math.abs(finalTrueUpBalance(current)))} balance.`,
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
              tone: "warning",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      if (current.monthlyStatus === "recovery-open")
        return {
          ...current,
          monthlyStatus: "recovery-partial",
          recoveryRecoveredAmount: Math.round(Math.abs(finalTrueUpBalance(current)) / 3),
          monthlyActivity: [
            {
              id: `recovery-partial-${Date.now()}`,
              title: "First repayment recorded",
              detail: `${money(Math.round(Math.abs(finalTrueUpBalance(current)) / 3))} received and matched.`,
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
              tone: "success",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      if (current.monthlyStatus === "recovery-partial")
        return {
          ...current,
          monthlyStatus: "recovered",
          recoveryRecoveredAmount: Math.abs(finalTrueUpBalance(current)),
          monthlyOrganizerNotifiedAt: demoTimestamp,
          monthlyActivity: [
            {
              id: `recovered-${Date.now()}`,
              title: "Recovery completed",
              detail: `${money(Math.abs(finalTrueUpBalance(current)))} fully recovered; payout restriction removed.`,
              actor: "Nina · Finance Operator",
              at: demoTimestamp,
              tone: "success",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      return current;
    });
    setConfirmOpen(false);
  };

  const sendBack = () => {
    if (!sendBackReason.trim()) return;
    onUpdate((current) => {
      if (mode === "after-event")
        return {
          ...current,
          afterStatus: "returned",
          afterReturnReason: sendBackReason.trim(),
          afterActivity: [
            {
              id: `returned-${Date.now()}`,
              title: "Sent back to preparer",
              detail: sendBackReason.trim(),
              actor: "Mek · Finance Lead",
              at: demoTimestamp,
              tone: "warning",
            },
            ...(current.afterActivity ?? []),
          ],
        };
      if (isFinalView)
        return {
          ...current,
          monthlyStatus: "true-up-returned",
          monthlyReturnReason: sendBackReason.trim(),
          monthlyActivity: [
            {
              id: `returned-${Date.now()}`,
              title: "Final true-up sent back",
              detail: sendBackReason.trim(),
              actor: "Mek · Finance Lead",
              at: demoTimestamp,
              tone: "warning",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      return {
        ...current,
        cycles: current.cycles.map((cycle) =>
          cycle.id === latest?.id
            ? {
                ...cycle,
                status: "returned",
                returnReason: sendBackReason.trim(),
                activity: [
                  {
                    id: `returned-${Date.now()}`,
                    title: "Monthly advance sent back",
                    detail: sendBackReason.trim(),
                    actor: "Mek · Finance Lead",
                    at: demoTimestamp,
                    tone: "warning",
                  },
                  ...(cycle.activity ?? []),
                ],
              }
            : cycle,
        ),
      };
    });
    setSendBackOpen(false);
    setSendBackReason("");
  };

  const simulateHoldCompletion = () =>
    onUpdate((current) => ({
      ...current,
      afterStatus: "review",
      afterActivity: [
        {
          id: `hold-${Date.now()}`,
          title: "Refund hold completed",
          detail: `System advanced the demo clock through ${current.afterHoldUntil}.`,
          actor: "System",
          at: demoTimestamp,
          tone: "success",
        },
        ...(current.afterActivity ?? []),
      ],
    }));

  const simulateBankChange = () =>
    onUpdate((current) => ({
      ...current,
      afterStatus: "blocked",
      bank: "BBL ···992-4",
      bankVerified: false,
      afterApprovedAt: undefined,
      afterIssues: [
        ...current.afterIssues,
        {
          id: `bank-change-${Date.now()}`,
          title: "Payout account changed after submission",
          detail: "Verify the new beneficiary account and resubmit a fresh settlement snapshot.",
          severity: "blocking",
          owner: "Nina · Finance Operator",
          due: "Today",
          resolved: false,
        },
      ],
      afterActivity: [
        {
          id: `invalidated-${Date.now()}`,
          title: "Approval invalidated",
          detail: "The organizer changed payout details after the snapshot was submitted.",
          actor: "System",
          at: demoTimestamp,
          tone: "warning",
        },
        ...(current.afterActivity ?? []),
      ],
    }));

  const simulateBankRejection = () =>
    onUpdate((current) => ({
      ...current,
      afterStatus: "failed",
      bankVerified: false,
      failedReason: "Receiving account closed (AC04)",
      afterIssues: [
        ...current.afterIssues,
        {
          id: `transfer-${Date.now()}`,
          title: "Bank transfer was rejected",
          detail: "The receiving bank returned transfer code AC04. Confirm the account before retrying.",
          severity: "blocking",
          owner: "Bank · Finance Ops",
          due: "Today",
          resolved: false,
        },
      ],
      afterActivity: [
        {
          id: `failed-${Date.now()}`,
          title: "Bank transfer rejected",
          detail: "The receiving bank returned AC04: account closed.",
          actor: "Bank",
          at: demoTimestamp,
          tone: "destructive",
        },
        ...(current.afterActivity ?? []),
      ],
    }));

  const simulateCycleClose = () =>
    onUpdate((current) => ({
      ...current,
      cycles: current.cycles.map((cycle) =>
        cycle.id === latest?.id
          ? {
              ...cycle,
              status: "review",
              activity: [
                {
                  id: `cutoff-${Date.now()}`,
                  title: "Cycle cutoff completed",
                  detail: `${cycle.label} cleared transactions were locked by the system for Finance review.`,
                  actor: "System",
                  at: demoTimestamp,
                  tone: "success",
                },
                ...(cycle.activity ?? []),
              ],
            }
          : cycle,
      ),
    }));

  const simulateMonthlyBankChange = () =>
    onUpdate((current) => {
      const scope = isFinalView ? "Final settlement" : monthlyView;
      const issue = {
        id: `monthly-bank-${Date.now()}`,
        title: "Payout account changed after submission",
        detail: "Verify the new beneficiary account and submit a fresh locked snapshot.",
        severity: "blocking" as const,
        owner: "Nina · Finance Operator",
        due: "Today",
        resolved: false,
        scope,
      };
      if (isFinalView)
        return {
          ...current,
          bank: "BBL ···992-4",
          bankVerified: false,
          monthlyStatus: "true-up" as MonthlyPayoutStatus,
          monthlyApprovedAt: undefined,
          monthlyIssues: [...current.monthlyIssues, issue],
          monthlyActivity: [
            {
              id: `invalidated-${Date.now()}`,
              title: "Final approval invalidated",
              detail: "The organizer changed payout details after final true-up submission.",
              actor: "System",
              at: demoTimestamp,
              tone: "warning",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      return {
        ...current,
        bank: "BBL ···992-4",
        bankVerified: false,
        monthlyIssues: [...current.monthlyIssues, issue],
        cycles: current.cycles.map((cycle) =>
          cycle.id === latest?.id
            ? {
                ...cycle,
                status: "blocked",
                approvedAt: undefined,
                activity: [
                  {
                    id: `invalidated-${Date.now()}`,
                    title: "Cycle approval invalidated",
                    detail: "The organizer changed payout details after this cycle was submitted.",
                    actor: "System",
                    at: demoTimestamp,
                    tone: "warning",
                  },
                  ...(cycle.activity ?? []),
                ],
              }
            : cycle,
        ),
      };
    });

  const simulateMonthlyBankRejection = () =>
    onUpdate((current) => {
      const scope = isFinalView ? "Final settlement" : monthlyView;
      const issue = {
        id: `monthly-transfer-${Date.now()}`,
        title: "Bank transfer was rejected",
        detail: "The receiving bank returned transfer code AC04. Confirm the account before retrying.",
        severity: "blocking" as const,
        owner: "Bank · Finance Ops",
        due: "Today",
        resolved: false,
        scope,
      };
      if (isFinalView)
        return {
          ...current,
          monthlyStatus: "true-up-failed" as MonthlyPayoutStatus,
          bankVerified: false,
          monthlyIssues: [...current.monthlyIssues, issue],
          monthlyActivity: [
            {
              id: `failed-${Date.now()}`,
              title: "Final transfer rejected",
              detail: "The receiving bank returned AC04: account closed.",
              actor: "Bank",
              at: demoTimestamp,
              tone: "destructive",
            },
            ...(current.monthlyActivity ?? []),
          ],
        };
      return {
        ...current,
        bankVerified: false,
        monthlyIssues: [...current.monthlyIssues, issue],
        cycles: current.cycles.map((cycle) =>
          cycle.id === latest?.id
            ? {
                ...cycle,
                status: "failed",
                failedReason: "Receiving account closed (AC04)",
                activity: [
                  {
                    id: `failed-${Date.now()}`,
                    title: "Monthly transfer rejected",
                    detail: "The receiving bank returned AC04: account closed.",
                    actor: "Bank",
                    at: demoTimestamp,
                    tone: "destructive",
                  },
                  ...(cycle.activity ?? []),
                ],
              }
            : cycle,
        ),
      };
    });

  const monthlyReturnReason = isFinalView ? event.monthlyReturnReason : latest?.returnReason;
  const awaitingMonthlyApproval = isFinalView ? event.monthlyStatus === "true-up-approval" : latest?.status === "approval";
  const monthlyReady = isFinalView ? event.monthlyStatus === "true-up-ready" : latest?.status === "ready";
  const calloutTitle = hasBlockingIssues ? `Payout blocked by ${openIssues.filter((issue) => issue.severity === "blocking").length} issue(s)` : mode === "monthly" && monthlyReturnReason ? "Approver requested changes" : mode === "monthly" && latest?.status === "open" ? `${latest.label} remains open until system cutoff` : mode === "monthly" && awaitingMonthlyApproval ? (actor === "approver" ? "Independent approval is ready" : "Waiting for Finance Approver") : mode === "monthly" && monthlyReady ? "Approved payout is ready to transfer" : mode === "monthly" && ["recovery", "recovery-open", "recovery-partial"].includes(event.monthlyStatus) ? "Organizer recovery must be completed" : mode === "after-event" && event.afterStatus === "returned" ? "Approver sent this settlement back" : mode === "after-event" && event.afterStatus === "hold" ? `Funds remain protected until ${event.afterHoldUntil}` : mode === "after-event" && event.afterStatus === "approval" ? (actor === "approver" ? "Independent approval is ready" : "Waiting for Finance Approver") : mode === "after-event" && event.afterStatus === "ready" ? "Approved settlement is ready to transfer" : openIssues.length > 0 ? "Review the remaining warning before handoff" : "Financial review can continue";
  const calloutDetail = hasBlockingIssues ? openIssues.find((issue) => issue.severity === "blocking")?.detail : mode === "monthly" && monthlyReturnReason ? monthlyReturnReason : mode === "monthly" && latest?.status === "open" ? "Finance may inspect live exposure, but only the system cutoff can lock cleared transactions for review." : mode === "monthly" && awaitingMonthlyApproval ? (actor === "approver" ? `Review locked snapshot ${(isFinalView ? event.monthlyFinalSnapshot : latest?.snapshot)?.id ?? "before approving"}.` : "Mek · Finance Lead must approve this locked snapshot.") : mode === "monthly" && monthlyReady ? "Record the bank confirmation time, reference, and transfer evidence before marking this payout complete." : mode === "monthly" && ["recovery", "recovery-open", "recovery-partial"].includes(event.monthlyStatus) ? (event.recoveryPlan ?? "Open a documented recovery case, record repayments, and keep future payouts suspended until the balance is cleared.") : mode === "after-event" && event.afterStatus === "returned" ? event.afterReturnReason : mode === "after-event" && event.afterStatus === "approval" ? (actor === "approver" ? `Review locked snapshot ${event.afterSnapshot?.id ?? "before approving"}.` : "Mek · Finance Lead must approve this locked snapshot.") : (openIssues[0]?.detail ?? (mode === "monthly" ? "This is an advance and will be reconciled after the event." : "Review the calculation and release checklist before approval."));
  const calloutTone = hasBlockingIssues ? "destructive" : monthlyReturnReason || (mode === "after-event" && (event.afterStatus === "returned" || event.afterStatus === "hold")) || openIssues.length > 0 ? "warning" : "success";
  const handoffNote = !primary && !isComplete ? (mode === "after-event" ? (actor === "approver" && event.afterStatus !== "approval" ? "Switch to Finance Operator to prepare or transfer this settlement." : actor === "operator" && event.afterStatus === "approval" ? "This action is locked until Finance Approver completes the independent review." : null) : actor === "approver" && !awaitingMonthlyApproval ? "Switch to Finance Operator to prepare, resolve, or transfer this payout." : actor === "operator" && awaitingMonthlyApproval ? "This action is locked until Finance Approver completes the independent review." : latest?.status === "open" ? "Waiting for the system-controlled cycle cutoff." : null) : null;

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to {mode === "after-event" ? "settlements" : "monthly batches"}
      </Button>
      <div className="sticky top-16 z-20 rounded-xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{event.event}</h2>
              <Badge variant="outline" className={statusClass(status as AfterEventStatus | MonthlyPayoutStatus)}>
                {mode === "after-event" ? afterLabel[event.afterStatus] : monthlyLabel[status as MonthlyPayoutStatus]}
              </Badge>
              {mode === "after-event" && overdueDays(event) > 0 && <Badge variant="destructive">{overdueDays(event)} days overdue</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {event.organizer} · {event.eventDate} · {mode === "after-event" ? `Due ${event.afterDueDate}` : (monthlyView ?? latest?.label)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">{mode === "after-event" ? "Final payout" : isFinalView ? (finalTrueUpBalance(event) < 0 ? "Recovery required" : "Final payment") : "This cycle"}</p>
              <p className={`text-xl font-bold ${isFinalView && finalTrueUpBalance(event) < 0 ? "text-destructive" : ""}`}>{isFinalView && finalTrueUpBalance(event) < 0 ? `−${money(Math.abs(finalTrueUpBalance(event)))}` : money(mode === "after-event" ? net : isFinalView ? finalTrueUpBalance(event) : (latest?.advance ?? 0))}</p>
            </div>
            {actor === "approver" && (mode === "after-event" ? event.afterStatus === "approval" : awaitingMonthlyApproval) && (
              <Button variant="outline" onClick={() => setSendBackOpen(true)}>
                Send back
              </Button>
            )}
            {primary && (
              <Button disabled={primary.disabled} onClick={() => setConfirmOpen(true)}>
                {primary.label}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        {(primary?.disabled || handoffNote) && <p className={`mt-3 text-right text-xs ${primary?.disabled ? "text-destructive" : "text-muted-foreground"}`}>{handoffNote ?? "Resolve blocking checks and complete the required transfer evidence before continuing."}</p>}
      </div>

      {!isComplete && (
        <div className={`rounded-xl border p-4 ${calloutTone === "destructive" ? "border-destructive/30 bg-destructive/5" : calloutTone === "warning" ? "border-warning/30 bg-warning/5" : "border-success/30 bg-success/5"}`}>
          <div className="flex items-start gap-3">
            {calloutTone === "destructive" ? <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" /> : calloutTone === "warning" ? <AlertTriangle className="mt-0.5 h-5 w-5 text-warning-foreground" /> : <ShieldCheck className="mt-0.5 h-5 w-5 text-success" />}
            <div>
              <p className="font-semibold">{calloutTitle}</p>
              <p className="mt-1 text-sm text-muted-foreground">{calloutDetail}</p>
            </div>
          </div>
        </div>
      )}

      {mode === "after-event" && actor === "operator" && ["hold", "approval", "ready"].includes(event.afterStatus) && (
        <Card className="border-dashed bg-muted/20">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Demo controls</p>
              <p className="mt-1 text-xs text-muted-foreground">Trigger external system events without presenting them as normal Finance actions.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {event.afterStatus === "hold" && (
                <Button size="sm" variant="outline" onClick={simulateHoldCompletion}>
                  <Clock3 className="mr-2 h-4 w-4" />
                  Simulate hold complete
                </Button>
              )}
              {["approval", "ready"].includes(event.afterStatus) && (
                <Button size="sm" variant="outline" onClick={simulateBankChange}>
                  Simulate account change
                </Button>
              )}
              {event.afterStatus === "ready" && (
                <Button size="sm" variant="outline" onClick={simulateBankRejection}>
                  Simulate bank rejection
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      {mode === "monthly" && actor === "operator" && (latest?.status === "open" || awaitingMonthlyApproval || monthlyReady) && (
        <Card className="border-dashed bg-muted/20">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Demo controls</p>
              <p className="mt-1 text-xs text-muted-foreground">Trigger cutoff, organizer-account, or bank events that normally arrive from external systems.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!isFinalView && latest?.status === "open" && (
                <Button size="sm" variant="outline" onClick={simulateCycleClose}>
                  <Clock3 className="mr-2 h-4 w-4" />
                  Simulate cycle cutoff
                </Button>
              )}
              {(awaitingMonthlyApproval || monthlyReady) && (
                <Button size="sm" variant="outline" onClick={simulateMonthlyBankChange}>
                  Simulate account change
                </Button>
              )}
              {monthlyReady && (
                <Button size="sm" variant="outline" onClick={simulateMonthlyBankRejection}>
                  Simulate bank rejection
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Registrations paid</p>
            <p className="mt-1 text-xl font-bold">{event.registrations.paid.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">of {event.registrations.total.toLocaleString()} total</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Refunded / disputed</p>
            <p className="mt-1 text-xl font-bold">
              {event.registrations.refunded} / {event.registrations.disputed}
            </p>
            <p className="text-xs text-muted-foreground">{money(event.refunded + event.pendingRefund)} exposure</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Open issues</p>
            <p className="mt-1 text-xl font-bold">{openIssues.length}</p>
            <p className="text-xs text-muted-foreground">{openIssues.filter((issue) => issue.severity === "blocking").length} blocking</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Payout account</p>
            <p className="mt-1 font-bold">{event.bank}</p>
            <p className="text-xs text-success">{event.bankVerified ? "Verified" : "Verification required"}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="overview">Financial overview</TabsTrigger>
          <TabsTrigger value="issues">Issues & refunds ({openIssues.length})</TabsTrigger>
          <TabsTrigger value="history">Payout history & audit</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-5 space-y-5">
          {mode === "after-event" && event.afterSnapshot && (
            <Card className={event.afterStatus === "returned" ? "border-warning/30" : "border-primary/30"}>
              <CardHeader>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <LockKeyhole className="h-5 w-5" />
                      Locked approval snapshot
                    </CardTitle>
                    <CardDescription>
                      {event.afterSnapshot.id} · Submitted {event.afterSnapshot.submittedAt} by {event.afterSnapshot.submittedBy}
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className={event.afterStatus === "returned" ? "border-warning/30 text-warning-foreground" : "border-primary/30 text-primary"}>
                    {event.afterStatus === "returned" ? "Changes requested" : event.afterApprovedAt ? "Approved" : "Awaiting review"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Snapshot amount</p>
                    <p className="mt-1 font-bold">{money(event.afterSnapshot.amount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Gross</p>
                    <p className="mt-1 font-semibold">{money(event.afterSnapshot.gross)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Deductions</p>
                    <p className="mt-1 font-semibold">−{money(event.afterSnapshot.deductions)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Destination</p>
                    <p className="mt-1 font-semibold">{event.afterSnapshot.bank}</p>
                  </div>
                </div>
                {event.afterSnapshot.amount !== net || event.afterSnapshot.bank !== event.bank ? <p className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">Live payout data changed after submission. The approval must be invalidated and resubmitted.</p> : <p className="mt-4 rounded-lg bg-success/10 p-3 text-sm text-success">Live payout data still matches the locked snapshot.</p>}
              </CardContent>
            </Card>
          )}
          {mode === "monthly" &&
            (isFinalView ? event.monthlyFinalSnapshot : latest?.snapshot) &&
            (() => {
              const snapshot = isFinalView ? event.monthlyFinalSnapshot! : latest!.snapshot!;
              const matches = snapshot.amount === (isFinalView ? Math.abs(finalTrueUpBalance(event)) : latest!.advance) && snapshot.bank === event.bank;
              const returned = isFinalView ? event.monthlyStatus === "true-up-returned" : latest?.status === "returned";
              const approved = isFinalView ? Boolean(event.monthlyApprovedAt) : Boolean(latest?.approvedAt);
              return (
                <Card className={returned ? "border-warning/30" : "border-primary/30"}>
                  <CardHeader>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <LockKeyhole className="h-5 w-5" />
                          Locked {isFinalView ? "final true-up" : "cycle"} snapshot
                        </CardTitle>
                        <CardDescription>
                          {snapshot.id} · Submitted {snapshot.submittedAt} by {snapshot.submittedBy}
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className={returned ? "border-warning/30 text-warning-foreground" : "border-primary/30 text-primary"}>
                        {returned ? "Changes requested" : approved ? "Approved" : "Awaiting review"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-4 sm:grid-cols-5">
                      <div>
                        <p className="text-xs text-muted-foreground">Snapshot amount</p>
                        <p className="mt-1 font-bold">{money(snapshot.amount)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Cleared sales</p>
                        <p className="mt-1 font-semibold">{money(snapshot.clearedSales)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Reserve</p>
                        <p className="mt-1 font-semibold">{money(snapshot.reserve)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Earlier advances</p>
                        <p className="mt-1 font-semibold">{money(snapshot.previousAdvances)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Destination</p>
                        <p className="mt-1 font-semibold">{snapshot.bank}</p>
                      </div>
                    </div>
                    {matches ? <p className="mt-4 rounded-lg bg-success/10 p-3 text-sm text-success">Live payout data still matches the locked snapshot.</p> : <p className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">Live payout data changed after submission. Approval must be invalidated and a fresh snapshot submitted.</p>}
                  </CardContent>
                </Card>
              );
            })()}

          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader>
                <CardTitle>{mode === "after-event" ? "Final settlement calculation" : isFinalView ? "Final true-up calculation" : `${monthlyView ?? "Current"} cycle calculation`}</CardTitle>
                <CardDescription>Every amount remains traceable to registrations, refunds, or policy. Select a row to inspect its source records.</CardDescription>
              </CardHeader>
              <CardContent>
                <CalculationRows event={event} mode={mode} monthlyView={monthlyView} onInspect={mode === "after-event" ? setCalculationDetail : undefined} />
              </CardContent>
            </Card>
            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Release checklist</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReadinessChecklist event={event} mode={mode} monthlyView={monthlyView} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Payout account</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="font-semibold">{event.accountName}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{event.bank}</p>
                  <div className={`mt-3 flex items-center gap-2 text-sm ${event.bankVerified ? "text-success" : "text-destructive"}`}>
                    {event.bankVerified ? <ShieldCheck className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {event.bankVerified ? "Verified 18 Sep 2026 by Finance Ops" : "Verification required before resubmission"}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Separation of duties</CardTitle>
                  <CardDescription>The preparer cannot approve their own payout.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Prepared by</span>
                    <span className="font-semibold">Nina · Finance Operator</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Approver</span>
                    <span className="font-semibold">Mek · Finance Lead</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                    <LockKeyhole className="h-4 w-4" />
                    Current persona: {actor === "approver" ? "Mek · Finance Lead" : "Nina · Finance Operator"}. Only the assigned role can perform the next action.
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {mode === "monthly" && !isFinalView && (
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Advance exposure</CardTitle>
                  <CardDescription>Projected position after the selected cycle transfer.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">Exposure against approved cap</p>
                      <p className="mt-1 text-2xl font-bold">{exposure}%</p>
                    </div>
                    <p className="text-sm">Cap {money(event.advanceCap)}</p>
                  </div>
                  <Progress value={exposure} />
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Already paid</p>
                      <p className="font-semibold">{money(advanced)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Proposed</p>
                      <p className="font-semibold">{money(proposed)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Headroom</p>
                      <p className="font-semibold">{money(Math.max(0, event.advanceCap - advanced - proposed))}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Reserve simulator</CardTitle>
                  <CardDescription>Compare the cash-flow and risk effect, then apply with a reason.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {latest && (
                    <>
                      <div className="flex items-end justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground">Proposed reserve</p>
                          <p className="mt-1 text-2xl font-bold">{reserveRate}%</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Advance after reserve</p>
                          <p className="font-bold">{money(monthlyCycleAmounts(latest, reserveRate).advance)}</p>
                        </div>
                      </div>
                      <Slider aria-label="Reserve percentage" min={10} max={30} step={5} value={[reserveRate]} onValueChange={([value]) => setReserveRate(value)} disabled={reserveLocked} />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>10%</span>
                        <span>20%</span>
                        <span>30%</span>
                      </div>
                      <Input value={reserveReason} onChange={(event) => setReserveReason(event.target.value)} placeholder="Reason for changing reserve policy" disabled={reserveLocked} />
                      <Button
                        className="w-full"
                        variant="outline"
                        disabled={reserveLocked || reserveRate === event.reserveRate || !reserveReason.trim()}
                        onClick={() =>
                          onUpdate((current) => ({
                            ...current,
                            reserveRate,
                            cycles: current.cycles.map((cycle) =>
                              cycle.id === latest.id
                                ? {
                                    ...cycle,
                                    ...monthlyCycleAmounts(cycle, reserveRate),
                                  }
                                : cycle,
                            ),
                          }))
                        }
                      >
                        Apply proposed reserve
                      </Button>
                      {reserveLocked && <p className="text-xs text-muted-foreground">Submitted and paid cycles are locked. Revise the cycle before changing its reserve, or record adjustments in a future cycle.</p>}
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {mode === "monthly" && isFinalView && finalTrueUpBalance(event) < 0 && (
            <Card className="border-warning/30 bg-warning/5">
              <CardHeader>
                <CardTitle>Organizer recovery case</CardTitle>
                <CardDescription>Overpaid advances become a controlled receivable, never a negative payout.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Balance due</p>
                    <p className="mt-1 text-xl font-bold text-destructive">{money(Math.abs(finalTrueUpBalance(event)))}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Recovered</p>
                    <p className="mt-1 text-xl font-bold">{money(event.recoveryRecoveredAmount ?? 0)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Remaining</p>
                    <p className="mt-1 text-xl font-bold">{money(Math.max(0, Math.abs(finalTrueUpBalance(event)) - (event.recoveryRecoveredAmount ?? 0)))}</p>
                  </div>
                </div>
                <Progress value={((event.recoveryRecoveredAmount ?? 0) / Math.abs(finalTrueUpBalance(event))) * 100} />
                <p className="rounded-lg bg-background p-3 text-sm text-muted-foreground">{event.recoveryPlan ?? "No repayment plan has been opened. Future payouts remain suspended until Finance creates the recovery case."}</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Registration and reconciliation health</CardTitle>
              <CardDescription>Operational counts and gateway matching for this event.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {Object.entries(event.registrations).map(([label, value]) => (
                  <div key={label} className="rounded-lg bg-muted/40 p-3">
                    <p className="text-xs capitalize text-muted-foreground">{label}</p>
                    <p className="mt-1 text-xl font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <div className={`mt-4 flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between ${event.reconciliationDifference ? "border-destructive/30 bg-destructive/5" : "border-success/30 bg-success/5"}`}>
                <div>
                  <p className="font-semibold">Payment reconciliation</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Registration system {money(event.gross)} · Gateway settled {money(event.gross - event.reconciliationDifference)}
                  </p>
                </div>
                <Badge variant="outline" className={event.reconciliationDifference ? "border-destructive/30 text-destructive" : "border-success/30 text-success"}>
                  {event.reconciliationDifference ? `${money(event.reconciliationDifference)} difference` : "Matched"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="issues" className="mt-5">
          <Card>
            <CardHeader>
              <CardTitle>Issues, refunds, and exceptions</CardTitle>
              <CardDescription>Blocking items must be resolved before approval. Warnings remain visible in the audit trail.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {scenarioIssues.length === 0 ? (
                <EmptyQueue />
              ) : (
                scenarioIssues.map((issue) => (
                  <div key={issue.id} className={`rounded-xl border p-4 ${issue.resolved ? "border-success/30 bg-success/5" : issue.severity === "blocking" ? "border-destructive/30 bg-destructive/5" : "border-warning/30 bg-warning/5"}`}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex gap-3">
                        {issue.resolved ? <CheckCircle2 className="h-5 w-5 text-success" /> : <AlertTriangle className={`h-5 w-5 ${issue.severity === "blocking" ? "text-destructive" : "text-warning-foreground"}`} />}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{issue.title}</p>
                            <Badge variant="outline">{issue.resolved ? "Resolved" : issue.severity}</Badge>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{issue.detail}</p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            Owner: {issue.owner} · Due {issue.due}
                            {issue.amount ? ` · ${money(issue.amount)}` : ""}
                          </p>
                          {issue.resolved && (
                            <div className="mt-3 rounded-lg bg-background/70 p-3 text-xs">
                              <p className="font-medium text-foreground">Resolution: {issue.resolutionNote ?? "Validated in the demo workspace."}</p>
                              <p className="mt-1 text-muted-foreground">
                                {issue.resolvedBy ?? "Nina · Finance Operator"} · {issue.resolvedAt ?? demoTimestamp}
                                {issue.evidenceName ? ` · Evidence: ${issue.evidenceName}` : ""}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                      {!issue.resolved && actor === "approver" ? (
                        <Badge variant="outline">Operator action</Badge>
                      ) : (
                        !issue.resolved && (
                          <Button size="sm" variant="outline" onClick={() => resolveOneIssue(issue.id)}>
                            Resolve with evidence
                          </Button>
                        )
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-5">
          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader>
                <CardTitle>{mode === "monthly" ? "Advance history" : "Settlement history"}</CardTitle>
              </CardHeader>
              <CardContent>
                {mode === "monthly" ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-sm">
                      <thead className="border-b text-xs text-muted-foreground">
                        <tr>
                          <th className="py-3 text-left">Cycle</th>
                          <th className="py-3 text-right">Cleared</th>
                          <th className="py-3 text-right">Reserve</th>
                          <th className="py-3 text-right">Advance</th>
                          <th className="py-3 text-left">Reference</th>
                        </tr>
                      </thead>
                      <tbody>
                        {event.cycles.map((cycle) => (
                          <tr key={cycle.id} className="border-b last:border-0">
                            <td className="py-3 font-medium">{cycle.label}</td>
                            <td className="py-3 text-right">{money(cycle.clearedSales)}</td>
                            <td className="py-3 text-right">{money(cycle.reserve)}</td>
                            <td className="py-3 text-right font-semibold">{money(cycle.advance)}</td>
                            <td className="py-3 text-muted-foreground">{cycle.reference ?? cycle.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-border p-4">
                      <p className="text-xs text-muted-foreground">Current settlement</p>
                      <p className="mt-1 font-semibold">{event.afterSnapshot?.id ?? "Draft — no locked snapshot yet"}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{event.afterStatus === "paid" ? `Paid under reference ${event.payoutReference}` : event.afterSnapshot ? `${money(event.afterSnapshot.amount)} · ${afterLabel[event.afterStatus]}` : "Complete finance review to create an approval snapshot."}</p>
                    </div>
                    {event.afterTransferProof && (
                      <div className="rounded-lg bg-muted/40 p-4 text-sm">
                        <p className="font-medium">Transfer evidence</p>
                        <p className="mt-1 text-muted-foreground">
                          {event.afterTransferProof} · {event.afterTransferDate}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Activity log
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {activity?.length ? (
                  activity.map((item) => (
                    <div key={item.id} className={`border-l-2 pl-3 ${item.tone === "destructive" ? "border-destructive" : item.tone === "warning" ? "border-warning" : item.tone === "success" ? "border-success" : "border-primary"}`}>
                      <p className="font-medium">{item.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.at} · {item.actor}
                      </p>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="border-l-2 border-primary pl-3">
                      <p className="font-medium">Finance record opened</p>
                      <p className="text-xs text-muted-foreground">21 Sep 2026, 09:42 · Nina</p>
                    </div>
                    <div className="border-l-2 border-border pl-3">
                      <p className="font-medium">Bank account verified</p>
                      <p className="text-xs text-muted-foreground">18 Sep 2026, 14:20 · Bank</p>
                    </div>
                    <div className="border-l-2 border-border pl-3">
                      <p className="font-medium">Calculation snapshot generated</p>
                      <p className="text-xs text-muted-foreground">System · Based on current demo data</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {status === "ready" && mode === "after-event" && actor === "operator" && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>Record confirmed bank transfer</CardTitle>
            <CardDescription>Only mark this settlement paid after the bank confirms the transfer. Reference, confirmation time, and evidence are required.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 lg:grid-cols-[1fr_0.8fr_auto] lg:items-end">
              <div>
                <p className="mb-2 text-sm font-medium">Bank transfer reference</p>
                <Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. SCB-210926-1842" />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Bank confirmed at</p>
                <Input type="datetime-local" value={transferDate} onChange={(event) => setTransferDate(event.target.value)} />
              </div>
              <input ref={fileInputRef} type="file" className="hidden" accept="image/*,.pdf" onChange={(event) => setProofName(event.target.files?.[0]?.name ?? "")} />
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                <FileCheck2 className="mr-2 h-4 w-4" />
                {proofName || "Attach transfer proof"}
              </Button>
            </div>
            {proofName && <p className="mt-3 text-xs text-success">Attached locally: {proofName}</p>}
          </CardContent>
        </Card>
      )}
      {["ready", "true-up-ready"].includes(status) && mode === "monthly" && actor === "operator" && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>Record confirmed bank transfer</CardTitle>
            <CardDescription>Only complete this {isFinalView ? "final true-up" : "monthly advance"} after the bank confirms it. Reference, confirmation time, and evidence are required.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 lg:grid-cols-[1fr_0.8fr_auto] lg:items-end">
              <div>
                <p className="mb-2 text-sm font-medium">Bank transfer reference</p>
                <Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. SCB-210926-1842" />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Bank confirmed at</p>
                <Input type="datetime-local" value={transferDate} onChange={(event) => setTransferDate(event.target.value)} />
              </div>
              <input ref={fileInputRef} type="file" className="hidden" accept="image/*,.pdf" onChange={(event) => setProofName(event.target.files?.[0]?.name ?? "")} />
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                <FileCheck2 className="mr-2 h-4 w-4" />
                {proofName || "Attach transfer proof"}
              </Button>
            </div>
            {proofName && <p className="mt-3 text-xs text-success">Attached locally: {proofName}</p>}
          </CardContent>
        </Card>
      )}

      {isComplete && <OrganizerStatement event={event} mode={mode} monthlyView={monthlyView} />}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{primary?.label}?</DialogTitle>
            <DialogDescription>{mode === "after-event" ? `You are progressing a final settlement of ${money(net)} for ${event.organizer}.` : `You are progressing the ${monthlyView ?? latest?.label ?? "final"} payout workflow for ${event.organizer}.`} This changes demo data in this browser only.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-lg bg-muted/50 p-4 text-sm">
            <div className="flex justify-between">
              <span>Prepared by</span>
              <span className="font-semibold">Nina · Finance Operator</span>
            </div>
            <div className="flex justify-between">
              <span>Approver</span>
              <span className="font-semibold">Mek · Finance Lead</span>
            </div>
            <div className="flex justify-between">
              <span>Destination</span>
              <span className="font-semibold">{event.bank}</span>
            </div>
            <div className="flex justify-between">
              <span>Reference</span>
              <span className="font-semibold">{reference}</span>
            </div>
            {proofName && (
              <div className="flex justify-between">
                <span>Proof</span>
                <span className="font-semibold">{proofName}</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={commitPrimary}>{primary?.label}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={sendBackOpen} onOpenChange={setSendBackOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send settlement back?</DialogTitle>
            <DialogDescription>Finance Operator must address this feedback and submit a new locked snapshot before approval.</DialogDescription>
          </DialogHeader>
          <div>
            <p className="mb-2 text-sm font-medium">Reason for sending back</p>
            <Input value={sendBackReason} onChange={(event) => setSendBackReason(event.target.value)} placeholder="Describe the missing evidence or required correction" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendBackOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!sendBackReason.trim()} onClick={sendBack}>
              Send back to operator
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(calculationDetail)} onOpenChange={(open) => !open && setCalculationDetail(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{calculationDetail?.label}</DialogTitle>
            <DialogDescription>Traceable source records included in the current settlement calculation.</DialogDescription>
          </DialogHeader>
          {calculationDetail && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-xs text-muted-foreground">Amount in calculation</p>
                <p className="mt-1 text-2xl font-bold">
                  {calculationDetail.value < 0 ? "−" : ""}
                  {money(Math.abs(calculationDetail.value))}
                </p>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <p className="font-medium">Registration and payment ledger</p>
                    <p className="text-xs text-muted-foreground">Current event-level source snapshot</p>
                  </div>
                  <Badge variant="outline">Matched</Badge>
                </div>
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <p className="font-medium">Gateway settlement export</p>
                    <p className="text-xs text-muted-foreground">Reconciled 21 Sep 2026, 09:36</p>
                  </div>
                  <Badge variant="outline">Verified</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Policy and fee rule</p>
                    <p className="text-xs text-muted-foreground">Version applied to the locked calculation</p>
                  </div>
                  <Badge variant="outline">Auditable</Badge>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setCalculationDetail(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PayoutWorkflowPreview({ mode, initialEventId, initialCycle = "Sep 2026", onEventChange }: { mode: PayoutWorkflowMode; initialEventId?: string; initialCycle?: MonthlyView; onEventChange?: (eventId: string | null, cycle?: MonthlyView) => void }) {
  const [events, setEvents] = useState<PayoutDemoEvent[]>(loadDemoEvents);
  const [actor, setActor] = useState<PayoutDemoActor>("operator");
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
    persist(events.map((event) => (event.id === selectedId ? updater(event) : event)));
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
      <FinanceNotice mode={mode} actor={actor} onActorChange={setActor} onReset={reset} />
      {selected ? <EventDetail event={selected} mode={mode} actor={actor} monthlyView={mode === "monthly" ? selectedCycle : undefined} onBack={closeEvent} onUpdate={updateSelected} /> : mode === "after-event" ? <AfterEventDashboard events={events} actor={actor} onOpen={(id) => openEvent(id)} /> : <MonthlyDashboard events={events} actor={actor} onOpen={openEvent} />}
    </div>
  );
}
