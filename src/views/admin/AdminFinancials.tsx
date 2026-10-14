import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeftRight, ArrowRight, Banknote, CalendarClock, Database, Landmark, Receipt, Search, ShieldCheck, Wallet } from "lucide-react";
import StatsCard from "@/components/StatsCard";
import { Badge } from "@/components/ui/badge";
import { Event } from "@/data/mockData";
import { AdminOrganizer, PlatformSettings } from "@/data/adminMockData";
import { eventFinance } from "@/contexts/EventsContext";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import PayoutWorkflowPreview, { type MonthlyView, type PayoutWorkflowMode } from "@/views/admin/PayoutWorkflowPreview";

import ScheduledPayoutPreview from "@/views/admin/payout-scheduled/ScheduledPayoutPreview";

interface AdminFinancialsProps {
  events: Event[];
  organizers: AdminOrganizer[];
  settings: PlatformSettings;
  onMarkPaid: (eventId: string) => void;
  initialTab?: AdminFinanceTab;
  initialConfirmEventId?: string;
  initialWorkflow?: AdminPayoutWorkflow;
  onWorkflowChange?: (workflow: AdminPayoutWorkflow) => void;
  initialPayoutEventId?: string;
  initialPayoutCycle?: MonthlyView;
  initialScheduledCycleId?: string;
  onScheduledEventChange?: (eventId: string | null, cycleId?: string) => void;
  onPayoutEventChange?: (eventId: string | null, cycle?: MonthlyView) => void;
}

export type AdminFinanceTab = "queue" | "paid" | "refunds";
export type AdminPayoutWorkflow = PayoutWorkflowMode | "scheduled" | "current" | "select";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 0 }).format(amount);

const fmtDate = (d?: string) => (d ? format(new Date(d), "MMM d, yyyy") : "—");

const LiveFinancials = ({
  events,
  organizers,
  settings,
  onMarkPaid,
  initialTab = "queue",
  initialConfirmEventId,
}: Omit<AdminFinancialsProps, "initialWorkflow" | "onWorkflowChange">) => {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  // Marking a payout transferred records that real money was sent and can't be
  // undone in-app — so confirm first (same pattern as Force Unpublish).
  const [activeTab, setActiveTab] = useState<AdminFinanceTab>(initialTab);
  const [confirmEvent, setConfirmEvent] = useState<Event | null>(
    () => events.find((event) => event.id === initialConfirmEventId) ?? null
  );

  const payoutAccountFor = (organizerId: string) =>
    organizers.find((o) => o.id === organizerId)?.payoutAccount ?? "—";

  const matchesSearch = (e: Event) =>
    e.title.toLowerCase().includes(search.toLowerCase()) ||
    e.organizerName.toLowerCase().includes(search.toLowerCase());

  // An event carries registration money once it's live and has sales.
  const withMoney = events.filter((e) => (e.grossSales ?? 0) > 0);
  const payableEvents = withMoney.filter((e) => e.payoutStatus === "payable").filter(matchesSearch);
  const paidEvents = withMoney.filter((e) => e.payoutStatus === "paid").filter(matchesSearch);
  const refundEvents = withMoney.filter((e) => (e.refundedAmount ?? 0) > 0).filter(matchesSearch);

  // Escrow rollup across all events (search-independent).
  const sumNet = (list: Event[]) => list.reduce((s, e) => s + eventFinance(e, organizers, settings).netPayout, 0);
  const heldTotal = sumNet(withMoney.filter((e) => e.payoutStatus === "held"));
  const payableTotal = sumNet(withMoney.filter((e) => e.payoutStatus === "payable"));
  const paidTotal = sumNet(withMoney.filter((e) => e.payoutStatus === "paid"));
  const commissionTotal = withMoney
    .filter((e) => e.payoutStatus !== undefined)
    .reduce((s, e) => s + eventFinance(e, organizers, settings).totalCommission, 0);

  const handleMarkPaid = () => {
    if (!confirmEvent) return;
    const event = confirmEvent;
    onMarkPaid(event.id);
    const { netPayout } = eventFinance(event, organizers, settings);
    toast({ title: "Payout Transferred", description: `${formatCurrency(netPayout)} marked as sent to ${event.organizerName}.` });
    setConfirmEvent(null);
  };

  return (
    <div className="space-y-6">
      {/* Escrow rollup */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard title="Held in Escrow" value={formatCurrency(heldTotal)} icon={Landmark} subtitle="Events in progress" />
        <StatsCard title="Payable Now" value={formatCurrency(payableTotal)} icon={Wallet} subtitle="Ready to transfer" />
        <StatsCard title="Paid Out" value={formatCurrency(paidTotal)} icon={Banknote} subtitle="Transferred to organizers" />
        <StatsCard title="Fees Earned" value={formatCurrency(commissionTotal)} icon={Receipt} subtitle="Platform take" />
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search events..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as AdminFinanceTab)}>
        <TabsList>
          <TabsTrigger value="queue">Payout Queue ({payableEvents.length})</TabsTrigger>
          <TabsTrigger value="paid">Paid ({paidEvents.length})</TabsTrigger>
          <TabsTrigger value="refunds">Refunds ({refundEvents.length})</TabsTrigger>
        </TabsList>

        {/* Payout Queue — completed events past their hold window */}
        <TabsContent value="queue">
          <div className="rounded-xl border border-border bg-card shadow-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event / Organizer</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Refunds</TableHead>
                  <TableHead className="text-right">Fees</TableHead>
                  <TableHead className="text-right">Net Payout</TableHead>
                  <TableHead>Payout To</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payableEvents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      No payouts due
                    </TableCell>
                  </TableRow>
                ) : (
                  payableEvents.map((event) => {
                    const f = eventFinance(event, organizers, settings);
                    return (
                      <TableRow key={event.id}>
                        <TableCell>
                          <p className="font-medium">{event.title}</p>
                          <p className="text-xs text-muted-foreground">{event.organizerName} · {fmtDate(event.date)}</p>
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(f.gross)}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{f.refunded ? `−${formatCurrency(f.refunded)}` : "—"}</TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          −{formatCurrency(f.totalCommission)}
                          <span className="block text-[10px]">evt {formatCurrency(f.eventCommission)} · service {formatCurrency(f.serviceFee)}</span>
                        </TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(f.netPayout)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{payoutAccountFor(event.organizerId)}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" onClick={() => setConfirmEvent(event)}>
                            <Banknote className="mr-1.5 h-3.5 w-3.5" />
                            Mark Transferred
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Paid history */}
        <TabsContent value="paid">
          <div className="rounded-xl border border-border bg-card shadow-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event / Organizer</TableHead>
                  <TableHead className="text-right">Net Payout</TableHead>
                  <TableHead className="text-right">Fees</TableHead>
                  <TableHead>Paid On</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paidEvents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      No payouts transferred yet
                    </TableCell>
                  </TableRow>
                ) : (
                  paidEvents.map((event) => {
                    const f = eventFinance(event, organizers, settings);
                    return (
                      <TableRow key={event.id}>
                        <TableCell>
                          <p className="font-medium">{event.title}</p>
                          <p className="text-xs text-muted-foreground">{event.organizerName}</p>
                        </TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(f.netPayout)}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{formatCurrency(f.totalCommission)}</TableCell>
                        <TableCell>{fmtDate(event.payoutDate)}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Refund ledger */}
        <TabsContent value="refunds">
          <div className="rounded-xl border border-border bg-card shadow-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event / Organizer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Runners</TableHead>
                  <TableHead className="text-right">Refunded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refundEvents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      No refunds on record
                    </TableCell>
                  </TableRow>
                ) : (
                  refundEvents.map((event) => {
                    const refunded = event.refundedAmount ?? 0;
                    return (
                      <TableRow key={event.id}>
                        <TableCell>
                          <p className="font-medium">{event.title}</p>
                          <p className="text-xs text-muted-foreground">{event.organizerName}</p>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">Partial refunds</TableCell>
                        <TableCell className="text-right">{event.sold}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{formatCurrency(refunded)}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Confirm before recording a transfer — it's an irreversible money action. */}
      <Dialog open={!!confirmEvent} onOpenChange={(open) => { if (!open) setConfirmEvent(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Mark payout as transferred?</DialogTitle>
            <DialogDescription>
              {confirmEvent
                ? `Confirm you've sent ${formatCurrency(eventFinance(confirmEvent, organizers, settings).netPayout)} to ${confirmEvent.organizerName} (${payoutAccountFor(confirmEvent.organizerId)}) for "${confirmEvent.title}". This records the payout as paid and can't be undone here.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmEvent(null)}>Cancel</Button>
            <Button onClick={handleMarkPaid}>Confirm Transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const workflowChoices: Array<{
  id: PayoutWorkflowMode | "scheduled";
  title: string;
  description: string;
  badge: string;
  icon: typeof Banknote;
  timeline: string[];
  benefits: string[];
}> = [
  {
    id: "after-event",
    title: "Option A · After event",
    description: "Final payout after the event and refund hold",
    badge: "Recommended MVP",
    icon: Banknote,
    timeline: ["Event ends", "14-day hold", "Finance review", "One final transfer"],
    benefits: ["Lowest refund and overpayment risk", "One payout record per event", "Simpler finance operation"],
  },
  {
    id: "monthly",
    title: "Option B · Monthly",
    description: "Advances with reserve and final true-up",
    badge: "Higher complexity",
    icon: ArrowLeftRight,
    timeline: ["Month closes", "Advance paid", "Repeat monthly", "Final true-up"],
    benefits: ["Faster organizer cash flow", "Reserve manages refund exposure", "Recurring payout history"],
  },
];

workflowChoices.push({ id: "scheduled", title: "Option C · Scheduled full payouts", description: "Collected balance after per-person fees · inspired by Runlah", badge: "Draft experiment", icon: CalendarClock, timeline: ["Cutoff", "Deduct outstanding fees", "Approve and transfer", "Repeat / close"], benefits: ["One monthly payout on day 7 or 22", "฿15 per participant, minimum 500", "Full remaining balance, no reserve"] });

const AdminFinancials = ({
  events,
  organizers,
  settings,
  onMarkPaid,
  initialTab = "queue",
  initialConfirmEventId,
  initialWorkflow = "select",
  onWorkflowChange,
  initialPayoutEventId,
  initialPayoutCycle,
  initialScheduledCycleId,
  onScheduledEventChange,
  onPayoutEventChange,
}: AdminFinancialsProps) => {
  const [workflow, setWorkflow] = useState<AdminPayoutWorkflow>(initialWorkflow);
  const [liveConfirmOpen, setLiveConfirmOpen] = useState(false);

  useEffect(() => setWorkflow(initialWorkflow), [initialWorkflow]);

  const selectWorkflow = (nextWorkflow: AdminPayoutWorkflow) => {
    setWorkflow(nextWorkflow);
    onWorkflowChange?.(nextWorkflow);
  };

  const requestWorkflow = (nextWorkflow: AdminPayoutWorkflow) => {
    if (nextWorkflow === "current" && workflow !== "current") {
      setLiveConfirmOpen(true);
      return;
    }
    selectWorkflow(nextWorkflow);
  };

  const liveConfirmation = (
    <Dialog open={liveConfirmOpen} onOpenChange={setLiveConfirmOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle>Open live Financials?</DialogTitle><DialogDescription>You are leaving the interactive proposal and entering the data-backed financial workspace. Actions there can record a real payout.</DialogDescription></DialogHeader>
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm"><p className="font-semibold text-destructive">Live data and live actions</p><p className="mt-1 text-muted-foreground">Use the A/B/C previews for the PO walkthrough. Continue only when you intend to work with current operational records.</p></div>
        <DialogFooter><Button variant="outline" onClick={() => setLiveConfirmOpen(false)}>Stay in demo</Button><Button variant="destructive" onClick={() => { setLiveConfirmOpen(false); selectWorkflow("current"); }}>Open live Financials</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );

  if (workflow === "select") {
    return (
      <div className="mx-auto max-w-6xl space-y-8 py-2">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">PO decision preview</Badge><Badge variant="secondary">Interactive mock data</Badge></div>
          <h2 className="mt-4 text-3xl font-bold tracking-tight">Choose an organizer payout model</h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">Compare payout timing and fee models. A/B retain MyTrails fees; C uses a separate per-person fee model inspired by Runlah, with clearly labelled demo assumptions.</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {workflowChoices.map((choice) => {
            const Icon = choice.icon;
            return (
              <Card key={choice.id} className="overflow-hidden transition-shadow hover:shadow-lg">
                <CardHeader className="border-b border-border bg-muted/20">
                  <div className="flex items-start justify-between gap-4"><span className="rounded-xl bg-primary/10 p-3 text-primary"><Icon className="h-6 w-6" /></span><Badge className={choice.id === "after-event" ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground"}>{choice.badge}</Badge></div>
                  <CardTitle className="mt-4 text-2xl">{choice.title}</CardTitle>
                  <CardDescription className="text-sm leading-6">{choice.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Operating timeline</p><div className="mt-3 flex items-center gap-1 overflow-x-auto pb-1">{choice.timeline.map((item, index) => <div key={item} className="flex shrink-0 items-center gap-1"><span className="rounded-lg border border-border bg-card px-2.5 py-2 text-xs font-medium">{item}</span>{index < choice.timeline.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />}</div>)}</div></div>
                  <div className="space-y-3">{choice.benefits.map((benefit) => <div key={benefit} className="flex items-center gap-2 text-sm"><ShieldCheck className="h-4 w-4 shrink-0 text-success" />{benefit}</div>)}</div>
                  <Button className="w-full" size="lg" onClick={() => requestWorkflow(choice.id)}>Explore {choice.title}<ArrowRight className="ml-2 h-4 w-4" /></Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card><CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"><div><p className="text-xs text-muted-foreground">Primary work unit</p><p className="mt-1 font-semibold">Event vs monthly cycle</p></div><div><p className="text-xs text-muted-foreground">Transfer frequency</p><p className="mt-1 font-semibold">Once vs recurring</p></div><div><p className="text-xs text-muted-foreground">Refund risk</p><p className="mt-1 font-semibold">Hold / reserve / full balance</p></div><div><p className="text-xs text-muted-foreground">Final reconciliation</p><p className="mt-1 font-semibold">Final settlement or ledger closing</p></div></CardContent></Card>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-5 text-center sm:flex-row sm:text-left"><div className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="h-4 w-4" />Demo data is saved in this browser only. No Supabase records are changed.</div><Button variant="ghost" size="sm" onClick={() => requestWorkflow("current")}><Database className="mr-2 h-4 w-4" />Open current Financials</Button></div>
        {liveConfirmation}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="payout-workflow-heading">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Payout policy</p>
              <Badge variant="outline">PO scenario</Badge>
            </div>
            <h2 id="payout-workflow-heading" className="mt-1 text-lg font-semibold">{workflow === "after-event" ? "Pay after each event" : workflow === "monthly" ? "Monthly advances with final settlement" : workflow === "scheduled" ? "Scheduled full payouts after registration fees" : "Current financial operations"}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {workflow !== "after-event" && <Button variant="outline" size="sm" onClick={() => requestWorkflow("after-event")}><Banknote className="mr-2 h-4 w-4" />View after-event policy</Button>}
            {workflow !== "monthly" && <Button variant="outline" size="sm" onClick={() => requestWorkflow("monthly")}><ArrowLeftRight className="mr-2 h-4 w-4" />View monthly policy</Button>}
            {workflow !== "scheduled" && <Button variant="outline" size="sm" onClick={() => requestWorkflow("scheduled")}><CalendarClock className="mr-2 h-4 w-4" />View scheduled policy</Button>}
            <Button variant={workflow === "current" ? "destructive" : "ghost"} size="sm" onClick={() => requestWorkflow("current")}><Database className="mr-2 h-4 w-4" />{workflow === "current" ? "Live UI" : "Current UI"}</Button>
            <Button variant="ghost" size="sm" onClick={() => selectWorkflow("select")}>Compare policies</Button>
          </div>
        </div>
      </section>

      {workflow === "scheduled" ? (
        <ScheduledPayoutPreview initialEventId={initialPayoutEventId} initialCycleId={initialScheduledCycleId} onEventChange={onScheduledEventChange} />
      ) : workflow === "current" ? (
        <LiveFinancials
          events={events}
          organizers={organizers}
          settings={settings}
          onMarkPaid={onMarkPaid}
          initialTab={initialTab}
          initialConfirmEventId={initialConfirmEventId}
        />
      ) : (
        <PayoutWorkflowPreview key={workflow} mode={workflow} initialEventId={initialPayoutEventId} initialCycle={initialPayoutCycle} onEventChange={onPayoutEventChange} />
      )}
      {liveConfirmation}
    </div>
  );
};

export default AdminFinancials;
