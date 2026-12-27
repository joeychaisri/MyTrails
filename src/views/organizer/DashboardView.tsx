import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus, Calendar, Users, DollarSign, LogOut, User, ChevronDown, CreditCard, Shield, Bell, Mail } from "lucide-react";
import Logo from "@/components/Logo";
import EventCard from "@/components/EventCard";
import StatsCard from "@/components/StatsCard";
import ProfileModal from "@/components/ProfileModal";
import PaymentModal from "@/components/PaymentModal";
import AccountSecurityModal from "@/components/account/AccountSecurityModal";
import EventActionDialog, { EventActionMode } from "@/components/event/EventActionDialog";
import DateRangeFilter, { DateFilterOption } from "@/components/DateRangeFilter";
import { Event, UserProfile, PaymentInfo } from "@/data/mockData";
import { useEventsStore } from "@/contexts/EventsContext";
import { bankLabel, changeLinkedBank, loadLedger, saveLedger } from "@/views/admin/payouts/ledgerStore";
import { useNotifications, type Notification } from "@/hooks/data/useNotifications";
import { useOrganizerProfile } from "@/hooks/data/useOrganizerProfile";
import { useToast } from "@/hooks/use-toast";

interface DashboardViewProps {
  /** Story/seed only — pins the initially-selected event tab. Defaults to the live app's "all". */
  initialTab?: string;
  /** Story/seed only — opens the Edit Profile modal on mount. Defaults to closed. */
  initialProfileModalOpen?: boolean;
  /** Story/seed only — opens the Payment modal on mount. Defaults to closed. */
  initialPaymentModalOpen?: boolean;
  /** Story/seed only — opens the notification bell dropdown on mount. Defaults to closed. */
  initialNotificationsOpen?: boolean;
}

const DashboardView = ({
  initialTab = "all",
  initialProfileModalOpen = false,
  initialPaymentModalOpen = false,
  initialNotificationsOpen = false,
}: DashboardViewProps = {}) => {
  const navigate = useNavigate();
  const { logout, organizerId } = useAuth();
  const onLogout = () => { logout(); navigate("/organizer/login"); };
  const onSelectEvent = (event: Event) => navigate(`/organizer/events/${event.id}/overview3`);
  const onCreateEvent = () => navigate("/organizer/events/new");
  const onEditEvent = (event: Event) => navigate(`/organizer/events/${event.id}/edit`);
  const onPreviewEvent = (event: Event) => navigate(`/events/${event.id}/preview`);
  // Each notification opens the place where the organizer acts on it.
  const onOpenNotification = (n: Notification) => {
    if (n.kind === "event_submitted") return setActiveTab("review");
    if (!n.eventId) return;
    const base = `/organizer/events/${n.eventId}`;
    if (n.kind === "event_rejected") return navigate(`${base}/edit`);
    if (n.kind === "event_scheduled" || n.kind === "event_live") return navigate(`${base}/overview3`);
    if (n.kind === "registration_confirmed") return navigate(`${base}/participants`);
    if (n.kind === "payout_transferred" || n.kind === "payout_scheduled") return navigate(`${base}/payouts`);
    navigate(`${base}/orders`); // refund_update, distance_update, slip_pending
  };
  const { data: organizerAccount } = useOrganizerProfile();
  const store = useEventsStore();
  // Scope the dashboard to the logged-in organizer's own events. Falls back to the
  // demo organizer (org1) so direct navigation without an explicit login still works,
  // matching the route's default-to-organizer behaviour.
  const scopeId = organizerId ?? "org1";
  const events = store.events.filter((e) => e.organizerId === scopeId);
  const notifications = useNotifications(scopeId);
  const [profile, setProfile] = useState<UserProfile>(organizerAccount.profile);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>(organizerAccount.paymentInfo);
  // useState seeds once on mount — but in supabase mode the real account arrives
  // after async hydration, so re-sync local copies when it loads/changes.
  useEffect(() => {
    setProfile(organizerAccount.profile);
    setPaymentInfo(organizerAccount.paymentInfo);
  }, [organizerAccount.profile, organizerAccount.paymentInfo]);
  const [profileModalOpen, setProfileModalOpen] = useState(initialProfileModalOpen);
  const [paymentModalOpen, setPaymentModalOpen] = useState(initialPaymentModalOpen);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [eventAction, setEventAction] = useState<{ event: Event; mode: EventActionMode } | null>(null);
  const { toast } = useToast();
  const [dateFilter, setDateFilter] = useState<DateFilterOption>("7days");
  const [customRange, setCustomRange] = useState<DateRange | undefined>();

  // Mock data multipliers based on date filter (simulating different date ranges)
  const statsMultiplier = useMemo(() => {
    switch (dateFilter) {
      case "7days":
        return 1;
      case "14days":
        return 1.8;
      case "month":
        return 3.2;
      case "custom":
        return 2.1;
      default:
        return 1;
    }
  }, [dateFilter]);

  const filteredEvents = events.filter((event) => {
    if (activeTab === "all") return true;
    if (activeTab === "live") return event.status === "live";
    // "Action needed" = the organizer must do something (fix & resubmit).
    if (activeTab === "action") return event.status === "rejected";
    // "In review" = waiting on the platform (admin/scheduled), nothing for the organizer to do.
    if (activeTab === "review")
      return event.status === "pending_review" || event.status === "scheduled";
    if (activeTab === "drafts") return event.status === "draft";
    return true;
  });

  // Count of events awaiting the organizer's own action (rejected → needs fixing).
  const actionNeededCount = events.filter((e) => e.status === "rejected").length;

  const baseRevenue = events.reduce((sum, e) => sum + e.revenue, 0);
  const baseSold = events.reduce((sum, e) => sum + e.sold, 0);
  const activeEvents = events.filter((e) => e.status === "live").length;
  
  // Apply multiplier for date-filtered stats
  const totalRevenue = Math.round(baseRevenue * statsMultiplier);
  const totalSold = Math.round(baseSold * statsMultiplier);

  const requestDeleteEvent = (event: Event) => setEventAction({ event, mode: "delete" });

  const confirmEventAction = (event: Event) => {
    store.deleteEvent(event.id);
    toast({ title: "Event deleted", description: `"${event.title}" has been removed.` });
    setEventAction(null);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("th-TH", {
      style: "currency",
      currency: "THB",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Navigation */}
      <nav className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Logo />

          <div className="flex items-center gap-2 sm:gap-4">
            <Button onClick={onCreateEvent}>
              <Plus className="h-4 w-4 sm:mr-2" />
              <span className="sr-only sm:not-sr-only">Create New Event</span>
            </Button>

            {/* Notification center — derived from the store, mirrored as mock
                emails on /organizer/outbox. */}
            <DropdownMenu defaultOpen={initialNotificationsOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
                  <Bell className="h-5 w-5" />
                  {notifications.length > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
                      {notifications.length}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 bg-popover">
                {notifications.length === 0 ? (
                  <DropdownMenuItem disabled className="text-muted-foreground">
                    You're all caught up
                  </DropdownMenuItem>
                ) : (
                  notifications.map((n) => (
                    <DropdownMenuItem key={n.id} className="flex flex-col items-start gap-0.5" onClick={() => onOpenNotification(n)}>
                      <span className="text-sm font-medium text-foreground">{n.title}</span>
                      <span className="w-full truncate text-xs text-muted-foreground">{n.body}</span>
                    </DropdownMenuItem>
                  ))
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/organizer/outbox")}>
                  <Mail className="mr-2 h-4 w-4" />
                  Open email outbox
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={profile.avatar} />
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {profile.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline">{profile.name}</span>
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-popover">
                <DropdownMenuItem onClick={() => setProfileModalOpen(true)}>
                  <User className="mr-2 h-4 w-4" />
                  Edit Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setAccountModalOpen(true)}>
                  <Shield className="mr-2 h-4 w-4" />
                  Account &amp; Security
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPaymentModalOpen(true)}>
                  <CreditCard className="mr-2 h-4 w-4" />
                  Payment
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-grow mx-auto w-full max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8">
        {/* Hero Stats Section */}
        <div className="mb-8">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-foreground sm:text-xl">Performance Overview</h2>
            <DateRangeFilter
              selectedOption={dateFilter}
              customRange={customRange}
              onOptionChange={setDateFilter}
              onCustomRangeChange={setCustomRange}
            />
          </div>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            <StatsCard
              title="Active Events"
              value={activeEvents}
              icon={Calendar}
              subtitle="Currently live"
            />
            <StatsCard
              title="Tickets Sold"
              value={totalSold.toLocaleString()}
              icon={Users}
              subtitle={`In selected period`}
            />
            <StatsCard
              title="Total Revenue"
              value={formatCurrency(totalRevenue)}
              icon={DollarSign}
              subtitle={`In selected period`}
            />
          </div>
        </div>

        {/* Event List Section */}
        <div>
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-2xl font-bold text-foreground">Your Events</h2>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="max-w-full justify-start overflow-x-auto">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="live">Live</TabsTrigger>
                <TabsTrigger value="action" className="gap-1.5">
                  Action Needed
                  {actionNeededCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold text-destructive-foreground">
                      {actionNeededCount}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="review">In Review</TabsTrigger>
                <TabsTrigger value="drafts">Drafts</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
              <Calendar className="mb-4 h-12 w-12 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-medium text-foreground">No events found</h3>
              <p className="mb-4 text-muted-foreground">
                {activeTab === "all"
                  ? "Create your first trail running event"
                  : activeTab === "action"
                  ? "Nothing needs your attention right now"
                  : activeTab === "review"
                  ? "No events are being reviewed"
                  : `No ${activeTab} events`}
              </p>
              <Button onClick={onCreateEvent}>
                <Plus className="mr-2 h-4 w-4" />
                Create Event
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onEdit={onEditEvent}
                  onPreview={onPreviewEvent}
                  onManage={onSelectEvent}
                  onDelete={requestDeleteEvent}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <ProfileModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
        profile={profile}
        onSave={(p) => { setProfile(p); store.updateMyAccount(scopeId, { profile: p, paymentInfo }); }}
      />

      <PaymentModal
        open={paymentModalOpen}
        onOpenChange={setPaymentModalOpen}
        paymentInfo={paymentInfo}
        onSave={(pay) => {
          setPaymentInfo(pay);
          store.updateMyAccount(scopeId, { profile, paymentInfo: pay });
          // The demo organizer's live event shares the admin payout ledger: a new account must be verified there.
          if (scopeId === "org1" && pay.bank && pay.accountNumber) {
            const ledger = loadLedger(), next = changeLinkedBank(ledger, bankLabel(pay));
            if (next !== ledger) saveLedger(next);
          }
        }}
      />

      <AccountSecurityModal
        open={accountModalOpen}
        onOpenChange={setAccountModalOpen}
        email={profile.email}
        onEmailChange={(email) => { const p = { ...profile, email }; setProfile(p); store.updateMyAccount(scopeId, { profile: p, paymentInfo }); }}
      />

      <EventActionDialog
        open={!!eventAction}
        onOpenChange={(o) => !o && setEventAction(null)}
        event={eventAction?.event ?? null}
        mode={eventAction?.mode ?? "delete"}
        onConfirm={confirmEventAction}
      />
    </div>
  );
};

export default DashboardView;
