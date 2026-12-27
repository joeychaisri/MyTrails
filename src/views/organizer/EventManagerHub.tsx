import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  BarChart3,
  DollarSign,
  Users,
  Tag,
  Megaphone,
  Pencil,
  Send,
  Hash,
  Receipt,
  Sparkles,
  Landmark,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import Logo from "@/components/Logo";
import OrderTwoView from "@/views/OrderTwoView";
import StatusBadge from "@/components/StatusBadge";
import { Order, Participant, DiscountCode } from "@/data/mockData";
import { useEvent } from "@/hooks/data/useEvents";
import { useEventsStore } from "@/contexts/EventsContext";
import { useOrders } from "@/hooks/data/useOrders";
import { useParticipants } from "@/hooks/data/useParticipants";
import { useDiscountCodes } from "@/hooks/data/useDiscountCodes";
import { useEventStats } from "@/hooks/data/useEventStats";
import { useOverviewSectionState } from "./event-manager/OverviewSection";
import OverviewNewSection from "./event-manager/OverviewNewSection";
import OrdersSection, { useOrdersSectionState } from "./event-manager/OrdersSection";
import PayoutsSection from "./event-manager/PayoutsSection";
import { MONEY_CASES_KEY, applyCases } from "@/lib/moneyCases";
import { isLinkedEvent } from "@/lib/linkedEvent";
import { linkedEvent, loadLedger, saveLedger, applyFeePolicy, syncLinkedSales, useLedger } from "@/views/admin/payouts/ledgerStore";
import { eventRounds } from "./event-manager/payoutModel";
import { fromDates, fromLedger, ledgerMoneyInfo } from "./event-manager/payoutView";
import BibSection, { useBibSectionState } from "./event-manager/BibSection";
import ParticipantsSection, { useParticipantsSectionState } from "./event-manager/ParticipantsSection";
import PromotionsSection, { usePromotionsSectionState } from "./event-manager/PromotionsSection";

type HubSection = "overview3" | "orders" | "orders2" | "payouts" | "participants" | "bib" | "promotions" | "broadcast";

const sidebarItems: { id: HubSection; label: string; icon: typeof BarChart3 }[] = [
  { id: "overview3", label: "Race Operations (New)", icon: Sparkles },
  { id: "orders", label: "Orders (Finance)", icon: DollarSign },
  { id: "orders2", label: "Order (Direction 2)", icon: Receipt },
  { id: "payouts", label: "Payouts", icon: Landmark },
  { id: "participants", label: "Participants", icon: Users },
  { id: "bib", label: "BIB Assignment", icon: Hash },
  { id: "promotions", label: "Promotions", icon: Tag },
  { id: "broadcast", label: "Broadcast", icon: Megaphone },
];

const COLORS = ["#E85D04", "#F97316", "#FB923C", "#34D399", "#6EE7B7"];

// Guard wrapper: in supabase mode the store hydrates async, so a deep link can
// render before the event exists. Hooks live in HubBody so the early return
// here never changes hook order.
const EventManagerHub = () => {
  const { id, section } = useParams<{ id: string; section: string }>();
  const { data: maybeEvent } = useEvent(id);
  const { hydrated } = useEventsStore();
  // Unknown or retired sections (e.g. "overview", the obsolete "overview2") land on Race Operations.
  if (!sidebarItems.some((item) => item.id === section)) {
    return <Navigate to={`/organizer/events/${id}/overview3`} replace />;
  }
  if (!maybeEvent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">{hydrated ? "Event not found" : "Loading event…"}</p>
      </div>
    );
  }
  return <HubBody />;
};

const HubBody = () => {
  const { id, section } = useParams<{ id: string; section: string }>();
  const navigate = useNavigate();
  const { data: maybeEvent } = useEvent(id);
  const event = maybeEvent!;
  const activeSection = section as HubSection;
  const onBack = () => navigate("/organizer/dashboard");
  const onEditWizard = () => navigate(`/organizer/events/${id}/edit`);

  const { data: liveParticipants } = useParticipants(id);
  const { data: liveOrders } = useOrders(id);
  const { data: initialDiscountCodes } = useDiscountCodes();
  const { data: stats } = useEventStats();

  // Shared domain data — lives at the hub so it persists across section switches
  const [participants, setParticipants] = useState<Participant[]>(liveParticipants);
  // Refund / distance cases opened earlier are stored per event and put back onto the orders.
  const [orders, setOrders] = useState<Order[]>(() => applyCases(liveOrders, id ?? ""));
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>(initialDiscountCodes);

  // Store registrations live-update the hub copies: rows derived from the store
  // (marked registrationCode / registrationId) are re-synced from the hooks so a
  // runner registering — or a slip approval — reflects here instantly, while
  // local edits to legacy mock rows are preserved.
  useEffect(() => {
    setParticipants((prev) => {
      const legacy = prev.filter((p) => !p.registrationCode);
      const derived = liveParticipants
        .filter((p) => p.registrationCode)
        .map((d) => prev.find((p) => p.id === d.id) ?? d); // keep local edits on known rows
      return [...derived, ...legacy];
    });
  }, [liveParticipants]);
  useEffect(() => {
    setOrders((prev) => {
      const legacy = prev.filter((o) => !o.registrationId);
      const derived = liveOrders
        .filter((o) => o.registrationId)
        .map((d) => {
          const old = prev.find((o) => o.id === d.id);
          if (!old) return d;
          // Store wins on status; keep local notes and any open refund / distance case.
          const hasCase = old.refund || old.distanceChange;
          return hasCase ? { ...d, note: old.note, refund: old.refund, distanceChange: old.distanceChange, status: old.refund ? old.status : d.status, category: old.category, amount: old.amount } : { ...d, note: old.note };
        });
      return [...derived, ...legacy];
    });
  }, [liveOrders]);

  // The linked event shares the admin payout ledger: its sales go into the ledger, and the
  // payout rounds, "today" and refund position are read back from it.
  const store = useEventsStore();
  const linkedHere = isLinkedEvent(id);
  const [ledger] = useLedger();
  const ledgerEvent = linkedHere ? linkedEvent(ledger) : undefined;
  useEffect(() => {
    if (!linkedHere) return;
    const current = loadLedger(), synced = applyFeePolicy(syncLinkedSales(current, orders), store.settings.fee);
    if (synced !== current) saveLedger(synced);
  }, [linkedHere, orders, store.settings.fee]);
  // Finance paying a refund in another tab changes the stored cases: rebuild from the source rows.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== MONEY_CASES_KEY && e.key !== null) return;
      setOrders((prev) => applyCases(liveOrders, id ?? "").map((o) => ({ ...o, note: prev.find((x) => x.id === o.id)?.note ?? o.note })));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [liveOrders, id]);
  const payoutView = ledgerEvent ? fromLedger(ledgerEvent, ledger.now, orders) : fromDates(eventRounds(orders, store.settings.fee.payoutDays), store.settings.fee);
  const linkedMoney = ledgerEvent ? { today: payoutView.today, info: (o: Order) => ledgerMoneyInfo(ledgerEvent, ledger.now, o.id) } : undefined;

  // Per-section UI state — hooks are called unconditionally at the hub level
  // (Rules of Hooks) so filter/modal state persists when switching sections.
  const overviewState = useOverviewSectionState();
  const ordersState = useOrdersSectionState();
  const participantsState = useParticipantsSectionState();
  const bibState = useBibSectionState();
  const promotionsState = usePromotionsSectionState();
  const { toast } = useToast();

  // Broadcast (mock send): confirm the audience first, then report what was sent.
  const [bcGroup, setBcGroup] = useState("all");
  const [bcSubject, setBcSubject] = useState("");
  const [bcMessage, setBcMessage] = useState("");
  const [bcChannel, setBcChannel] = useState<"email" | "sms" | null>(null);
  const bcGroupLabel: Record<string, string> = { all: "All Participants", "100k": "100K Ultra Runners", "50k": "50K Trail Runners" };
  const bcRecipients = participants.filter((p) => {
    if (bcGroup === "all") return true;
    const race = String(p.category ?? p.distance).toLowerCase();
    return race.includes(bcGroup === "100k" ? "100" : "50");
  }).length;
  const sendBroadcast = () => {
    const channel = bcChannel === "sms" ? "SMS" : "Email";
    toast({ title: `${channel} sent`, description: `Sent to ${bcRecipients} runners · ${bcGroupLabel[bcGroup]}` });
    setBcChannel(null);
    setBcSubject("");
    setBcMessage("");
  };

  const renderContent = () => {
    switch (activeSection) {
      case "overview3":
        return (
          <OverviewNewSection
            event={event!}
            participants={participants}
            orders={orders}
            stats={stats}
            state={overviewState}
          />
        );

      case "orders2":
        return (
          <OrderTwoView
            orders={orders}
            setOrders={setOrders}
            participants={participants}
          />
        );

      case "orders":
        return (
          <OrdersSection
            eventId={event.id}
            event={event}
            orders={orders}
            setOrders={setOrders}
            participants={participants}
            setParticipants={setParticipants}
            state={ordersState}
            linked={linkedMoney}
          />
        );

      case "payouts":
        return <PayoutsSection event={event} orders={orders} view={payoutView} onOpenOrders={() => navigate(`/organizer/events/${id}/orders`)} />;

      case "bib":
        return (
          <BibSection
            participants={participants}
            setParticipants={setParticipants}
            state={bibState}
          />
        );

      case "participants":
        return (
          <ParticipantsSection
            eventId={event.id}
            participants={participants}
            setParticipants={setParticipants}
            state={participantsState}
            onChangeDistance={(p) => {
              const order = orders.find((o) => o.buyerEmail === p.email) ?? orders.find((o) => o.buyerName === p.name);
              if (!order) {
                toast({ title: "No order found for this runner", description: "Open Orders (Finance) and use Change distance on the runner's order." });
                return;
              }
              ordersState.setMoneyRequest({ kind: "distance", orderId: order.id });
              navigate(`/organizer/events/${id}/orders`);
            }}
          />
        );

      case "promotions":
        return (
          <PromotionsSection
            discountCodes={discountCodes}
            setDiscountCodes={setDiscountCodes}
            state={promotionsState}
          />
        );

      case "broadcast":
        return (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-foreground">Send Broadcast Message</h3>
            <div className="max-w-2xl rounded-xl border border-border bg-card p-6 shadow-card">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Recipient Group</Label>
                  <Select value={bcGroup} onValueChange={setBcGroup}>
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover">
                      <SelectItem value="all">All Participants</SelectItem>
                      <SelectItem value="100k">100K Ultra Runners</SelectItem>
                      <SelectItem value="50k">50K Trail Runners</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Input placeholder="Important Race Day Information" value={bcSubject} onChange={(e) => setBcSubject(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Message</Label>
                  <Textarea
                    placeholder="Write your message here..."
                    rows={6}
                    value={bcMessage}
                    onChange={(e) => setBcMessage(e.target.value)}
                  />
                </div>
                <div className="flex gap-3">
                  <Button className="flex-1" disabled={!bcMessage.trim()} onClick={() => setBcChannel("email")}>
                    <Send className="mr-2 h-4 w-4" />
                    Send Email
                  </Button>
                  <Button variant="outline" className="flex-1" disabled={!bcMessage.trim()} onClick={() => setBcChannel("sms")}>
                    <Send className="mr-2 h-4 w-4" />
                    Send SMS
                  </Button>
                </div>
              </div>
            </div>

            <Dialog open={!!bcChannel} onOpenChange={(open) => { if (!open) setBcChannel(null); }}>
              <DialogContent className="max-w-sm">
                <DialogHeader><DialogTitle>Send {bcChannel === "sms" ? "SMS" : "email"} to {bcRecipients} runners?</DialogTitle></DialogHeader>
                <p className="pt-2 text-sm text-muted-foreground">
                  Recipients: <span className="font-medium text-foreground">{bcGroupLabel[bcGroup]}</span>
                  {bcChannel === "email" && bcSubject.trim() && (
                    <> · Subject: <span className="font-medium text-foreground">{bcSubject}</span></>
                  )}
                  . Messages can't be recalled once sent.
                </p>
                <div className="flex gap-2 pt-2">
                  <Button variant="outline" className="flex-1" onClick={() => setBcChannel(null)}>Cancel</Button>
                  <Button className="flex-1" onClick={sendBroadcast}>Send now</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6">
          <div className="flex shrink-0 items-center gap-4">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 sm:mr-2" />
              <span className="sr-only sm:not-sr-only">Back to Dashboard</span>
            </Button>
            <div className="hidden h-6 w-px bg-border sm:block" />
            <div className="hidden sm:block">
              <Logo size="sm" />
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <h1 className="min-w-0 truncate text-base font-semibold text-foreground sm:text-lg">{event.title}</h1>
            <StatusBadge status={event.status} />
            <Button variant="outline" size="sm" onClick={onEditWizard}>
              <Pencil className="h-4 w-4 sm:mr-2" />
              <span className="sr-only sm:not-sr-only">Edit event</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Column on phones: side by side, the section menu was squeezed to zero width. */}
      <div className="flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-r border-border bg-card lg:block">
          <nav className="p-4">
            <ul className="space-y-1">
              {sidebarItems.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => navigate(`/organizer/events/${id}/${item.id}`)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      activeSection === item.id
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        {/* Mobile Navigation */}
        <div className="lg:hidden sticky top-16 z-30 w-full border-b border-border bg-card overflow-x-auto">
          <div className="flex p-2 gap-1">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(`/organizer/events/${id}/${item.id}`)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors ${
                  activeSection === item.id
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6">{renderContent()}</main>
      </div>
    </div>
  );
};

export default EventManagerHub;
