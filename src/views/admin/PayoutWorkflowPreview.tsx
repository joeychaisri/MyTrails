import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Download,
  FileCheck2,
  History,
  Landmark,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  finalNetPayout,
  payoutDemoEvents,
  totalAdvanced,
  totalReserve,
  type AfterEventStatus,
  type MonthlyPayoutStatus,
  type PayoutDemoEvent,
} from "@/data/payoutDemoData";

export type PayoutWorkflowMode = "after-event" | "monthly";
type QueueFilter = "attention" | "ready" | "hold" | "paid" | "all";

const STORAGE_KEY = "mytrails-payout-workflow-demo-v2";

const money = (amount: number) =>
  new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 0 }).format(amount);

const afterLabel: Record<AfterEventStatus, string> = {
  upcoming: "Event active",
  hold: "Refund hold",
  blocked: "Blocked",
  review: "Finance review",
  ready: "Ready to transfer",
  paid: "Paid",
  failed: "Transfer failed",
};

const monthlyLabel: Record<MonthlyPayoutStatus, string> = {
  open: "Cycle open",
  blocked: "Blocked",
  review: "Finance review",
  ready: "Ready to transfer",
  paid: "Advance paid",
  "true-up": "Final true-up",
  settled: "Settled",
  recovery: "Recovery required",
};

const statusClass = (status: AfterEventStatus | MonthlyPayoutStatus) => {
  if (status === "paid" || status === "settled") return "bg-success/10 text-success border-success/30";
  if (status === "blocked" || status === "failed" || status === "recovery") return "bg-destructive/10 text-destructive border-destructive/30";
  if (status === "ready" || status === "review" || status === "true-up") return "bg-primary/10 text-primary border-primary/30";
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

function MetricCard({ label, value, detail, icon: Icon, active, onClick }: { label: string; value: string; detail: string; icon: typeof Banknote; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted/30 ${active ? "border-primary ring-1 ring-primary" : "border-border"}`}>
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>
        <span className="rounded-lg bg-muted p-2"><Icon className="h-4 w-4" /></span>
      </div>
    </button>
  );
}

function FinanceNotice() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning-foreground" />
      <div><p className="text-sm font-semibold">Interactive proposal — no production money or data is changed</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Demo actions are saved only in this browser. Use Reset demo data to restore every event and payout cycle.</p></div>
    </div>
  );
}

function EmptyQueue() {
  return <div className="rounded-xl border border-dashed border-border py-14 text-center"><CheckCircle2 className="mx-auto h-9 w-9 text-success" /><p className="mt-3 font-semibold">Nothing needs attention in this view</p><p className="mt-1 text-sm text-muted-foreground">Change the filter to review another payout state.</p></div>;
}

function AfterEventDashboard({ events, onOpen }: { events: PayoutDemoEvent[]; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<QueueFilter>("attention");
  const [search, setSearch] = useState("");
  const blocked = events.filter((event) => event.afterStatus === "blocked" || event.afterStatus === "failed");
  const ready = events.filter((event) => event.afterStatus === "ready" || event.afterStatus === "review");
  const held = events.filter((event) => event.afterStatus === "hold");
  const paid = events.filter((event) => event.afterStatus === "paid");
  const visible = events.filter((event) => {
    const matchesText = `${event.event} ${event.organizer}`.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "all" ||
      (filter === "attention" && ["blocked", "failed", "review"].includes(event.afterStatus)) ||
      (filter === "ready" && ["ready", "review"].includes(event.afterStatus)) ||
      (filter === "hold" && event.afterStatus === "hold") ||
      (filter === "paid" && event.afterStatus === "paid");
    return matchesText && matchesFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div><Badge variant="outline">Option A · Event settlement</Badge><h2 className="mt-2 text-2xl font-bold">Event settlement dashboard</h2><p className="mt-1 text-sm text-muted-foreground">Close each event once, after its refund hold and finance checks are complete.</p></div>
        <Button variant="outline"><Download className="mr-2 h-4 w-4" />Export settlement report</Button>
      </div>

      {blocked.length > 0 && <button type="button" onClick={() => setFilter("attention")} className="flex w-full items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-left"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" /><div><p className="font-semibold">{blocked.length} settlements need immediate attention</p><p className="mt-1 text-sm text-muted-foreground">Includes unresolved disputes, reconciliation differences, and a rejected bank transfer.</p></div><ChevronRight className="ml-auto h-5 w-5" /></button>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Ready to pay" value={money(ready.reduce((sum, event) => sum + finalNetPayout(event), 0))} detail={`${ready.length} events`} icon={WalletCards} active={filter === "ready"} onClick={() => setFilter("ready")} />
        <MetricCard label="In refund hold" value={`${held.length}`} detail={held[0] ? `Next release ${held[0].holdUntil}` : "No held events"} icon={Clock3} active={filter === "hold"} onClick={() => setFilter("hold")} />
        <MetricCard label="Blocked" value={`${blocked.length}`} detail={`${blocked.reduce((sum, event) => sum + event.issues.filter((issue) => !issue.resolved).length, 0)} open issues`} icon={ShieldAlert} active={filter === "attention"} onClick={() => setFilter("attention")} />
        <MetricCard label="Paid this month" value={money(paid.reduce((sum, event) => sum + finalNetPayout(event), 0))} detail={`${paid.length} settlements`} icon={Banknote} active={filter === "paid"} onClick={() => setFilter("paid")} />
        <MetricCard label="Held funds" value={money(events.filter((event) => event.afterStatus !== "paid").reduce((sum, event) => sum + Math.max(0, finalNetPayout(event)), 0))} detail="Across open events" icon={Landmark} active={filter === "all"} onClick={() => setFilter("all")} />
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><CardTitle>Settlement work queue</CardTitle><CardDescription>One row per event. Start with items that need attention.</CardDescription></div><div className="relative w-full lg:w-80"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event or organizer" className="pl-9" /></div></div>
          <div className="flex flex-wrap gap-2">{(["attention", "ready", "hold", "paid", "all"] as QueueFilter[]).map((item) => <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)}>{item === "attention" ? "Needs attention" : item === "ready" ? "Ready to pay" : item === "hold" ? "In hold" : item === "paid" ? "Paid" : "All events"}</Button>)}</div>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? <div className="p-6"><EmptyQueue /></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1080px] text-sm"><thead className="border-y border-border bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-3 text-left font-medium">Event / Organizer</th><th className="px-4 py-3 text-right font-medium">Registrations</th><th className="px-4 py-3 text-right font-medium">Gross</th><th className="px-4 py-3 text-right font-medium">Deductions</th><th className="px-4 py-3 text-right font-medium">Final payout</th><th className="px-4 py-3 text-left font-medium">Due</th><th className="px-4 py-3 text-left font-medium">Issues</th><th className="px-4 py-3 text-left font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Next action</th></tr></thead><tbody>{visible.map((event) => {
            const openIssues = event.issues.filter((issue) => !issue.resolved).length;
            const deductions = event.refunded + event.pendingRefund + event.processingFees + event.platformFee + event.serviceFee - event.adjustment;
            const action = event.afterStatus === "paid" ? "View receipt" : event.afterStatus === "hold" ? "Review hold" : event.afterStatus === "upcoming" ? "View forecast" : openIssues ? `Resolve ${openIssues} issues` : "Review payout";
            return <tr key={event.id} className="border-b border-border last:border-0 hover:bg-muted/30"><td className="px-5 py-4"><button type="button" onClick={() => onOpen(event.id)} className="text-left"><p className="font-semibold hover:text-primary">{event.event}</p><p className="mt-1 text-xs text-muted-foreground">{event.organizer} · {event.eventDate}</p></button></td><td className="px-4 py-4 text-right">{event.registrations.paid.toLocaleString()}</td><td className="px-4 py-4 text-right">{money(event.gross)}</td><td className="px-4 py-4 text-right text-muted-foreground">−{money(deductions)}</td><td className="px-4 py-4 text-right font-bold">{money(finalNetPayout(event))}</td><td className="px-4 py-4">{event.dueDate}</td><td className="px-4 py-4">{openIssues ? <Badge variant="destructive">{openIssues} open</Badge> : <span className="text-success">No blockers</span>}</td><td className="px-4 py-4"><Badge variant="outline" className={statusClass(event.afterStatus)}>{afterLabel[event.afterStatus]}</Badge></td><td className="px-5 py-4 text-right"><Button size="sm" variant="outline" onClick={() => onOpen(event.id)}>{action}<ChevronRight className="ml-1 h-4 w-4" /></Button></td></tr>;
          })}</tbody></table></div>}
        </CardContent>
      </Card>
    </div>
  );
}

function MonthlyDashboard({ events, onOpen }: { events: PayoutDemoEvent[]; onOpen: (id: string) => void }) {
  const [filter, setFilter] = useState<QueueFilter>("attention");
  const [search, setSearch] = useState("");
  const blocked = events.filter((event) => event.monthlyStatus === "blocked" || event.monthlyStatus === "recovery");
  const ready = events.filter((event) => event.monthlyStatus === "ready" || event.monthlyStatus === "review" || event.monthlyStatus === "true-up");
  const paid = events.filter((event) => event.monthlyStatus === "paid" || event.monthlyStatus === "settled");
  const visible = events.filter((event) => {
    const matchesText = `${event.event} ${event.organizer}`.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "all" ||
      (filter === "attention" && ["blocked", "recovery", "true-up"].includes(event.monthlyStatus)) ||
      (filter === "ready" && ["ready", "review"].includes(event.monthlyStatus)) ||
      (filter === "hold" && event.monthlyStatus === "open") ||
      (filter === "paid" && ["paid", "settled"].includes(event.monthlyStatus));
    return matchesText && matchesFilter;
  });
  const currentAdvance = (event: PayoutDemoEvent) => event.cycles[event.cycles.length - 1]?.advance ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"><div><Badge variant="outline">Option B · Monthly advances</Badge><h2 className="mt-2 text-2xl font-bold">Monthly payout command center</h2><p className="mt-1 text-sm text-muted-foreground">Operate recurring advances, retain risk reserves, and reconcile every event at final true-up.</p></div><div className="flex gap-2"><Button variant="outline"><CalendarClock className="mr-2 h-4 w-4" />September 2026</Button><Button variant="outline"><Download className="mr-2 h-4 w-4" />Export batch</Button></div></div>

      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><p className="font-semibold">September cycle closes in 9 days</p><p className="mt-1 text-sm text-muted-foreground">Transactions after 30 Sep move to October. Advances remain provisional until each event's final settlement.</p></div><div className="flex flex-wrap gap-5 text-sm"><div><span className="text-muted-foreground">Eligible</span><p className="font-bold">{ready.length} events</p></div><div><span className="text-muted-foreground">Blocked</span><p className="font-bold text-destructive">{blocked.length} events</p></div><div><span className="text-muted-foreground">Proposed</span><p className="font-bold">{money(ready.reduce((sum, event) => sum + currentAdvance(event), 0))}</p></div></div></div></div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Payable this cycle" value={money(ready.reduce((sum, event) => sum + currentAdvance(event), 0))} detail={`${ready.length} batches`} icon={CircleDollarSign} active={filter === "ready"} onClick={() => setFilter("ready")} />
        <MetricCard label="Reserve retained" value={money(events.reduce((sum, event) => sum + totalReserve(event), 0))} detail="Across all cycles" icon={ShieldCheck} />
        <MetricCard label="Blocked advances" value={`${blocked.length}`} detail="Risk or reconciliation" icon={ShieldAlert} active={filter === "attention"} onClick={() => setFilter("attention")} />
        <MetricCard label="Advanced to date" value={money(events.reduce((sum, event) => sum + totalAdvanced(event), 0))} detail="All organizers" icon={TrendingUp} active={filter === "paid"} onClick={() => setFilter("paid")} />
        <MetricCard label="Final true-ups" value={`${events.filter((event) => event.monthlyStatus === "true-up" || event.monthlyStatus === "recovery").length}`} detail="Pay or recover balance" icon={RefreshCcw} active={filter === "all"} onClick={() => setFilter("all")} />
      </div>

      <Card>
        <CardHeader className="space-y-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><CardTitle>September payout batches</CardTitle><CardDescription>One row per event cycle, with cumulative exposure alongside this month's advance.</CardDescription></div><div className="relative w-full lg:w-80"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event or organizer" className="pl-9" /></div></div><div className="flex flex-wrap gap-2">{(["attention", "ready", "hold", "paid", "all"] as QueueFilter[]).map((item) => <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)}>{item === "attention" ? "Needs attention" : item === "ready" ? "Ready for review" : item === "hold" ? "Cycle open" : item === "paid" ? "Paid / settled" : "All batches"}</Button>)}</div></CardHeader>
        <CardContent className="p-0">{visible.length === 0 ? <div className="p-6"><EmptyQueue /></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1160px] text-sm"><thead className="border-y border-border bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-5 py-3 text-left font-medium">Event / Cycle</th><th className="px-4 py-3 text-right font-medium">Cleared sales</th><th className="px-4 py-3 text-right font-medium">Previous advances</th><th className="px-4 py-3 text-right font-medium">Reserve</th><th className="px-4 py-3 text-right font-medium">This cycle</th><th className="px-4 py-3 text-left font-medium">Exposure</th><th className="px-4 py-3 text-left font-medium">Issues</th><th className="px-4 py-3 text-left font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Action</th></tr></thead><tbody>{visible.map((event) => {
          const cycle = event.cycles[event.cycles.length - 1];
          const previous = Math.max(0, totalAdvanced(event) - (cycle?.status === "paid" ? cycle.advance : 0));
          const exposure = Math.min(100, Math.round(((totalAdvanced(event) + (cycle?.status === "paid" ? 0 : cycle?.advance ?? 0)) / event.advanceCap) * 100));
          const openIssues = event.issues.filter((issue) => !issue.resolved).length;
          return <tr key={event.id} className="border-b border-border last:border-0 hover:bg-muted/30"><td className="px-5 py-4"><button type="button" onClick={() => onOpen(event.id)} className="text-left"><p className="font-semibold hover:text-primary">{event.event}</p><p className="mt-1 text-xs text-muted-foreground">{cycle?.label ?? "Final settlement"} · {event.organizer}</p></button></td><td className="px-4 py-4 text-right">{money(cycle?.clearedSales ?? 0)}</td><td className="px-4 py-4 text-right">{money(previous)}</td><td className="px-4 py-4 text-right text-warning-foreground">{money(cycle?.reserve ?? 0)}</td><td className="px-4 py-4 text-right font-bold">{money(cycle?.advance ?? Math.abs(finalNetPayout(event) - totalAdvanced(event)))}</td><td className="px-4 py-4"><div className="w-28"><div className="mb-1 flex justify-between text-[10px]"><span>{exposure}%</span><span>cap</span></div><Progress value={exposure} className="h-1.5" /></div></td><td className="px-4 py-4">{openIssues ? <Badge variant="destructive">{openIssues} open</Badge> : <span className="text-success">Eligible</span>}</td><td className="px-4 py-4"><Badge variant="outline" className={statusClass(event.monthlyStatus)}>{monthlyLabel[event.monthlyStatus]}</Badge></td><td className="px-5 py-4 text-right"><Button size="sm" variant="outline" onClick={() => onOpen(event.id)}>{event.monthlyStatus === "recovery" ? "Review recovery" : event.monthlyStatus === "settled" ? "View statement" : "Open batch"}<ChevronRight className="ml-1 h-4 w-4" /></Button></td></tr>;
        })}</tbody></table></div>}</CardContent>
      </Card>
    </div>
  );
}

function CalculationRows({ event, mode }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode }) {
  const latest = event.cycles[event.cycles.length - 1];
  const rows = mode === "after-event" ? [
    ["Gross registration sales", event.gross],
    ["Refunded", -event.refunded],
    ["Pending refund exposure", -event.pendingRefund],
    ["Payment processing fees", -event.processingFees],
    ["Platform commission", -event.platformFee],
    ["Service fee", -event.serviceFee],
    ["Manual adjustments", event.adjustment],
  ] as const : [
    ["Cleared sales this cycle", latest?.clearedSales ?? 0],
    ["Refunds this cycle", -(latest?.refunds ?? 0)],
    ["Provisional fees", -(latest?.fees ?? 0)],
    [`Risk reserve ${event.reserveRate}%`, -(latest?.reserve ?? 0)],
  ] as const;
  const total = mode === "after-event" ? finalNetPayout(event) : latest?.advance ?? 0;
  return <div className="space-y-1">{rows.map(([label, value]) => <button type="button" key={label} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-muted"><span className="text-muted-foreground">{label}</span><span className={value < 0 ? "text-muted-foreground" : "font-medium"}>{value < 0 ? "−" : value > 0 && label === "Manual adjustments" ? "+" : ""}{money(Math.abs(value))}</span></button>)}<div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-4"><span className="font-semibold">{mode === "after-event" ? "Final organizer payout" : "Monthly advance"}</span><span className="text-xl font-bold text-success">{money(total)}</span></div></div>;
}

function ReadinessChecklist({ event, mode }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode }) {
  const checks = mode === "after-event" ? [
    ["Event has ended", event.eventState === "ended"],
    ["Refund hold completed", event.afterStatus !== "upcoming" && event.afterStatus !== "hold"],
    ["Payment reconciliation matched", event.reconciliationDifference === 0 || event.issues.find((issue) => issue.id.includes("reconcile"))?.resolved],
    ["Payout account verified", event.bankVerified],
    ["No unresolved blocking issue", !event.issues.some((issue) => !issue.resolved && issue.severity === "blocking")],
  ] : [
    ["Cycle sales are cleared", event.monthlyStatus !== "open"],
    ["Payout account verified", event.bankVerified],
    ["Refund rate within policy", event.registrations.refunded / event.registrations.total < 0.1],
    ["Advance remains below cap", totalAdvanced(event) < event.advanceCap],
    ["No unresolved blocking issue", !event.issues.some((issue) => !issue.resolved && issue.severity === "blocking")],
  ];
  return <div className="space-y-3">{checks.map(([label, passed]) => <div key={String(label)} className="flex items-center gap-2 text-sm">{passed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <XCircle className="h-4 w-4 shrink-0 text-destructive" />}<span>{label}</span></div>)}</div>;
}

function OrganizerStatement({ event, mode }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode }) {
  const latest = event.cycles[event.cycles.length - 1];
  const amount = mode === "after-event" ? finalNetPayout(event) : event.monthlyStatus === "settled" ? finalNetPayout(event) - totalAdvanced(event) + totalReserve(event) : latest?.advance ?? 0;
  return <Card className="border-success/30 bg-success/5"><CardHeader><div className="flex items-start justify-between gap-3"><div><Badge className="bg-success text-success-foreground">Organizer view</Badge><CardTitle className="mt-3 flex items-center gap-2"><ReceiptText className="h-5 w-5" />{mode === "after-event" ? "Final payout receipt" : event.monthlyStatus === "settled" ? "Final settlement statement" : "Monthly advance statement"}</CardTitle><CardDescription>Preview of the document available to {event.organizer}.</CardDescription></div><Button variant="outline" size="sm"><Download className="mr-2 h-4 w-4" />Download PDF</Button></div></CardHeader><CardContent><div className="grid gap-4 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">Amount</p><p className="mt-1 text-2xl font-bold">{money(amount)}</p></div><div><p className="text-xs text-muted-foreground">Paid to</p><p className="mt-1 font-semibold">{event.bank}</p><p className="text-xs text-muted-foreground">{event.accountName}</p></div><div><p className="text-xs text-muted-foreground">Reference</p><p className="mt-1 font-semibold">{event.payoutReference ?? latest?.reference ?? "DEMO-TRANSFER-2026"}</p></div></div>{mode === "monthly" && <p className="mt-4 rounded-lg bg-background p-3 text-xs text-muted-foreground">This advance is provisional. The final registration bracket, refunds, reserves, and earlier advances will be reconciled after the event.</p>}</CardContent></Card>;
}

function EventDetail({ event, mode, onBack, onUpdate }: { event: PayoutDemoEvent; mode: PayoutWorkflowMode; onBack: () => void; onUpdate: (updater: (event: PayoutDemoEvent) => PayoutDemoEvent) => void }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reference, setReference] = useState("SCB-210926-1842");
  const openIssues = event.issues.filter((issue) => !issue.resolved);
  const latest = event.cycles[event.cycles.length - 1];
  const net = finalNetPayout(event);
  const advanced = totalAdvanced(event);
  const proposed = latest?.status === "paid" ? 0 : latest?.advance ?? 0;
  const exposure = Math.min(100, Math.round(((advanced + proposed) / event.advanceCap) * 100));
  const status = mode === "after-event" ? event.afterStatus : event.monthlyStatus;
  const isComplete = mode === "after-event" ? event.afterStatus === "paid" : event.monthlyStatus === "paid" || event.monthlyStatus === "settled";

  const resolveIssues = () => onUpdate((current) => ({ ...current, issues: current.issues.map((issue) => ({ ...issue, resolved: true })), reconciliationDifference: 0, afterStatus: mode === "after-event" ? "review" : current.afterStatus, monthlyStatus: mode === "monthly" ? "review" : current.monthlyStatus }));

  const primary = useMemo(() => {
    if (mode === "after-event") {
      if (event.afterStatus === "upcoming") return { label: "Event has not ended", disabled: true, next: event.afterStatus };
      if (event.afterStatus === "hold") return { label: "Simulate hold complete", disabled: false, next: "review" as AfterEventStatus };
      if (event.afterStatus === "blocked" || event.afterStatus === "failed") return { label: "Resolve demo blockers", disabled: false, next: "review" as AfterEventStatus };
      if (event.afterStatus === "review") return { label: "Approve final payout", disabled: openIssues.some((issue) => issue.severity === "blocking"), next: "ready" as AfterEventStatus };
      if (event.afterStatus === "ready") return { label: "Record transfer", disabled: !reference.trim(), next: "paid" as AfterEventStatus };
      return null;
    }
    if (event.monthlyStatus === "open") return { label: "Close September cycle", disabled: false, next: "review" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "blocked") return { label: "Resolve demo blockers", disabled: false, next: "review" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "review") return { label: "Approve monthly advance", disabled: openIssues.some((issue) => issue.severity === "blocking"), next: "ready" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "ready") return { label: "Record monthly transfer", disabled: !reference.trim(), next: "paid" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "true-up") return { label: "Approve final true-up", disabled: false, next: "settled" as MonthlyPayoutStatus };
    if (event.monthlyStatus === "recovery") return { label: "Create recovery case", disabled: false, next: "settled" as MonthlyPayoutStatus };
    return null;
  }, [event, mode, openIssues, reference]);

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
      else next.monthlyStatus = primary.next as MonthlyPayoutStatus;
      if (primary.next === "paid" || primary.next === "settled") next.payoutReference = reference;
      if (mode === "monthly" && primary.next === "paid") next.cycles = current.cycles.map((cycle, index) => index === current.cycles.length - 1 ? { ...cycle, status: "paid", reference } : cycle);
      return next;
    });
    setConfirmOpen(false);
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-2 h-4 w-4" />Back to {mode === "after-event" ? "settlements" : "monthly batches"}</Button>
      <div className="sticky top-16 z-20 rounded-xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur"><div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{event.event}</h2><Badge variant="outline" className={statusClass(status)}>{mode === "after-event" ? afterLabel[event.afterStatus] : monthlyLabel[event.monthlyStatus]}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{event.organizer} · {event.eventDate} · {mode === "after-event" ? `Due ${event.dueDate}` : latest?.label}</p></div><div className="flex flex-wrap items-center gap-4"><div className="text-right"><p className="text-xs text-muted-foreground">{mode === "after-event" ? "Final payout" : event.monthlyStatus === "true-up" ? "Final balance" : "This cycle"}</p><p className="text-xl font-bold">{money(mode === "after-event" ? net : event.monthlyStatus === "true-up" ? net - advanced + totalReserve(event) : latest?.advance ?? 0)}</p></div>{primary && <Button disabled={primary.disabled} onClick={() => setConfirmOpen(true)}>{primary.label}<ArrowRight className="ml-2 h-4 w-4" /></Button>}</div></div>{primary?.disabled && <p className="mt-3 text-right text-xs text-destructive">Resolve blocking issues or complete the required transfer reference before continuing.</p>}</div>

      {!isComplete && <div className={`rounded-xl border p-4 ${openIssues.some((issue) => issue.severity === "blocking") ? "border-destructive/30 bg-destructive/5" : "border-success/30 bg-success/5"}`}><div className="flex items-start gap-3">{openIssues.some((issue) => issue.severity === "blocking") ? <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" /> : <ShieldCheck className="mt-0.5 h-5 w-5 text-success" />}<div><p className="font-semibold">{openIssues.some((issue) => issue.severity === "blocking") ? `Payout blocked by ${openIssues.filter((issue) => issue.severity === "blocking").length} issue(s)` : mode === "after-event" && event.afterStatus === "hold" ? `Funds remain protected until ${event.holdUntil}` : "Financial review can continue"}</p><p className="mt-1 text-sm text-muted-foreground">{openIssues[0]?.detail ?? (mode === "monthly" ? "This is an advance and will be reconciled after the event." : "Review the calculation and release checklist before approval.")}</p></div></div></div>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Registrations paid</p><p className="mt-1 text-xl font-bold">{event.registrations.paid.toLocaleString()}</p><p className="text-xs text-muted-foreground">of {event.registrations.total.toLocaleString()} total</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Refunded / disputed</p><p className="mt-1 text-xl font-bold">{event.registrations.refunded} / {event.registrations.disputed}</p><p className="text-xs text-muted-foreground">{money(event.refunded + event.pendingRefund)} exposure</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Open issues</p><p className="mt-1 text-xl font-bold">{openIssues.length}</p><p className="text-xs text-muted-foreground">{openIssues.filter((issue) => issue.severity === "blocking").length} blocking</p></CardContent></Card><Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Payout account</p><p className="mt-1 font-bold">{event.bank}</p><p className="text-xs text-success">{event.bankVerified ? "Verified" : "Verification required"}</p></CardContent></Card></div>

      <Tabs defaultValue="overview"><TabsList className="h-auto flex-wrap"><TabsTrigger value="overview">Financial overview</TabsTrigger><TabsTrigger value="issues">Issues & refunds ({openIssues.length})</TabsTrigger><TabsTrigger value="history">Payout history & audit</TabsTrigger></TabsList>
        <TabsContent value="overview" className="mt-5 space-y-5">
          <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]"><Card><CardHeader><CardTitle>{mode === "after-event" ? "Final settlement calculation" : "Current-cycle calculation"}</CardTitle><CardDescription>Every amount remains traceable to registrations, refunds, or policy.</CardDescription></CardHeader><CardContent><CalculationRows event={event} mode={mode} /></CardContent></Card><div className="space-y-5"><Card><CardHeader><CardTitle className="text-lg">Release checklist</CardTitle></CardHeader><CardContent><ReadinessChecklist event={event} mode={mode} /></CardContent></Card><Card><CardHeader><CardTitle className="text-lg">Payout account</CardTitle></CardHeader><CardContent><p className="font-semibold">{event.accountName}</p><p className="mt-1 text-sm text-muted-foreground">{event.bank}</p><div className="mt-3 flex items-center gap-2 text-sm text-success"><ShieldCheck className="h-4 w-4" />Verified 18 Sep 2026 by Finance Ops</div></CardContent></Card></div></div>

          {mode === "monthly" && <div className="grid gap-5 lg:grid-cols-2"><Card><CardHeader><CardTitle>Advance exposure</CardTitle><CardDescription>Projected position after the proposed September transfer.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex items-end justify-between"><div><p className="text-xs text-muted-foreground">Exposure against approved cap</p><p className="mt-1 text-2xl font-bold">{exposure}%</p></div><p className="text-sm">Cap {money(event.advanceCap)}</p></div><Progress value={exposure} /><div className="grid grid-cols-3 gap-2 text-sm"><div><p className="text-xs text-muted-foreground">Already paid</p><p className="font-semibold">{money(advanced)}</p></div><div><p className="text-xs text-muted-foreground">Proposed</p><p className="font-semibold">{money(proposed)}</p></div><div><p className="text-xs text-muted-foreground">Headroom</p><p className="font-semibold">{money(Math.max(0, event.advanceCap - advanced - proposed))}</p></div></div></CardContent></Card><Card><CardHeader><CardTitle>Event risk snapshot</CardTitle><CardDescription>Signals that influence advance eligibility.</CardDescription></CardHeader><CardContent className="grid grid-cols-2 gap-4"><div><p className="text-xs text-muted-foreground">Refund rate</p><p className="mt-1 text-xl font-bold">{((event.registrations.refunded / event.registrations.total) * 100).toFixed(1)}%</p></div><div><p className="text-xs text-muted-foreground">Days to event</p><p className="mt-1 text-xl font-bold">27</p></div><div><p className="text-xs text-muted-foreground">Reserve policy</p><p className="mt-1 text-xl font-bold">{event.reserveRate}%</p></div><div><p className="text-xs text-muted-foreground">Payment disputes</p><p className="mt-1 text-xl font-bold">{event.registrations.disputed}</p></div></CardContent></Card></div>}

          <Card><CardHeader><CardTitle>Registration and reconciliation health</CardTitle><CardDescription>Operational counts and gateway matching for this event.</CardDescription></CardHeader><CardContent><div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(event.registrations).map(([label, value]) => <div key={label} className="rounded-lg bg-muted/40 p-3"><p className="text-xs capitalize text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold">{value}</p></div>)}</div><div className={`mt-4 flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between ${event.reconciliationDifference ? "border-destructive/30 bg-destructive/5" : "border-success/30 bg-success/5"}`}><div><p className="font-semibold">Payment reconciliation</p><p className="mt-1 text-sm text-muted-foreground">Registration system {money(event.gross)} · Gateway settled {money(event.gross - event.reconciliationDifference)}</p></div><Badge variant="outline" className={event.reconciliationDifference ? "border-destructive/30 text-destructive" : "border-success/30 text-success"}>{event.reconciliationDifference ? `${money(event.reconciliationDifference)} difference` : "Matched"}</Badge></div></CardContent></Card>
        </TabsContent>

        <TabsContent value="issues" className="mt-5"><Card><CardHeader><CardTitle>Issues, refunds, and exceptions</CardTitle><CardDescription>Blocking items must be resolved before approval. Warnings remain visible in the audit trail.</CardDescription></CardHeader><CardContent className="space-y-3">{event.issues.length === 0 ? <EmptyQueue /> : event.issues.map((issue) => <div key={issue.id} className={`rounded-xl border p-4 ${issue.resolved ? "border-success/30 bg-success/5" : issue.severity === "blocking" ? "border-destructive/30 bg-destructive/5" : "border-warning/30 bg-warning/5"}`}><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="flex gap-3">{issue.resolved ? <CheckCircle2 className="h-5 w-5 text-success" /> : <AlertTriangle className={`h-5 w-5 ${issue.severity === "blocking" ? "text-destructive" : "text-warning-foreground"}`} />}<div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{issue.title}</p><Badge variant="outline">{issue.resolved ? "Resolved" : issue.severity}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{issue.detail}</p><p className="mt-2 text-xs text-muted-foreground">Owner: {issue.owner} · Due {issue.due}{issue.amount ? ` · ${money(issue.amount)}` : ""}</p></div></div>{!issue.resolved && <Button size="sm" variant="outline" onClick={() => onUpdate((current) => ({ ...current, issues: current.issues.map((item) => item.id === issue.id ? { ...item, resolved: true } : item), reconciliationDifference: issue.id.includes("reconcile") ? 0 : current.reconciliationDifference }))}>Resolve in demo</Button>}</div></div>)}</CardContent></Card></TabsContent>

        <TabsContent value="history" className="mt-5"><div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]"><Card><CardHeader><CardTitle>{mode === "monthly" ? "Advance history" : "Settlement history"}</CardTitle></CardHeader><CardContent>{mode === "monthly" ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="py-3 text-left">Cycle</th><th className="py-3 text-right">Cleared</th><th className="py-3 text-right">Reserve</th><th className="py-3 text-right">Advance</th><th className="py-3 text-left">Reference</th></tr></thead><tbody>{event.cycles.map((cycle) => <tr key={cycle.id} className="border-b last:border-0"><td className="py-3 font-medium">{cycle.label}</td><td className="py-3 text-right">{money(cycle.clearedSales)}</td><td className="py-3 text-right">{money(cycle.reserve)}</td><td className="py-3 text-right font-semibold">{money(cycle.advance)}</td><td className="py-3 text-muted-foreground">{cycle.reference ?? cycle.status}</td></tr>)}</tbody></table></div> : <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{event.afterStatus === "paid" ? `Paid under reference ${event.payoutReference}` : "The final payout record will appear here after transfer."}</div>}</CardContent></Card><Card><CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Activity log</CardTitle></CardHeader><CardContent className="space-y-4 text-sm"><div className="border-l-2 border-primary pl-3"><p className="font-medium">Finance record opened</p><p className="text-xs text-muted-foreground">21 Sep 2026, 09:42 · Nina</p></div><div className="border-l-2 border-border pl-3"><p className="font-medium">Bank account verified</p><p className="text-xs text-muted-foreground">18 Sep 2026, 14:20 · Bank</p></div><div className="border-l-2 border-border pl-3"><p className="font-medium">Calculation snapshot generated</p><p className="text-xs text-muted-foreground">System · Based on current demo data</p></div></CardContent></Card></div></TabsContent>
      </Tabs>

      {(status === "ready" || status === "review") && <Card className="border-primary/30"><CardHeader><CardTitle>Transfer evidence</CardTitle><CardDescription>Reference is required before the demo can record a transfer.</CardDescription></CardHeader><CardContent><div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><div><p className="mb-2 text-sm font-medium">Bank transfer reference</p><Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. SCB-210926-1842" /></div><Button variant="outline"><FileCheck2 className="mr-2 h-4 w-4" />Attach proof (mock)</Button></div></CardContent></Card>}

      {isComplete && <OrganizerStatement event={event} mode={mode} />}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}><DialogContent><DialogHeader><DialogTitle>{primary?.label}?</DialogTitle><DialogDescription>{mode === "after-event" ? `You are progressing a final settlement of ${money(net)} for ${event.organizer}.` : `You are progressing the ${latest?.label ?? "final"} payout workflow for ${event.organizer}.`} This changes demo data in this browser only.</DialogDescription></DialogHeader><div className="rounded-lg bg-muted/50 p-4 text-sm"><div className="flex justify-between"><span>Destination</span><span className="font-semibold">{event.bank}</span></div><div className="mt-2 flex justify-between"><span>Reference</span><span className="font-semibold">{reference}</span></div></div><DialogFooter><Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button><Button onClick={commitPrimary}>{primary?.label}</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}

export default function PayoutWorkflowPreview({ mode }: { mode: PayoutWorkflowMode }) {
  const [events, setEvents] = useState<PayoutDemoEvent[]>(loadDemoEvents);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = events.find((event) => event.id === selectedId);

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
  };

  return (
    <div className="space-y-6 overflow-x-hidden text-foreground">
      <FinanceNotice />
      <div className="flex justify-end"><Button variant="ghost" size="sm" onClick={reset}><RefreshCcw className="mr-2 h-4 w-4" />Reset demo data</Button></div>
      {selected ? <EventDetail event={selected} mode={mode} onBack={() => setSelectedId(null)} onUpdate={updateSelected} /> : mode === "after-event" ? <AfterEventDashboard events={events} onOpen={setSelectedId} /> : <MonthlyDashboard events={events} onOpen={setSelectedId} />}
    </div>
  );
}
