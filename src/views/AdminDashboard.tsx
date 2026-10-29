import { useCallback, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  ClipboardCheck,
  Banknote,
  Users,
  Settings,
  LogOut,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Logo from "@/components/Logo";
import AdminOverview from "@/views/admin/AdminOverview";
import AdminEventApprovals from "@/views/admin/AdminEventApprovals";
import AdminFinancials, { type AdminPayoutWorkflow } from "@/views/admin/AdminFinancials";
import type { MonthlyView } from "@/views/admin/PayoutWorkflowPreview";
import AdminUserManagement from "@/views/admin/AdminUserManagement";
import AdminSettings from "@/views/admin/AdminSettings";
import PayoutsModule, { payoutsExceptionCount, payoutsSections, payoutsTitle } from "@/views/admin/payouts/PayoutsModule";
import { useEventsStore } from "@/contexts/EventsContext";
import { cn } from "@/lib/utils";

export type AdminPage = "overview" | "approvals" | "financials" | "users" | "settings";

const isAdminPage = (page: string | null | undefined): page is AdminPage =>
  page === "overview" || page === "approvals" || page === "financials" || page === "users" || page === "settings";

const isPayoutWorkflow = (workflow: string | null): workflow is AdminPayoutWorkflow =>
  workflow === "after-event" || workflow === "monthly" || workflow === "scheduled" || workflow === "current";

const payoutCycleFromQuery = (cycle: string | null): MonthlyView =>
  cycle === "jul-2026" ? "Jul 2026" : cycle === "aug-2026" ? "Aug 2026" : cycle === "final" ? "Final settlement" : "Sep 2026";

const payoutCycleToQuery = (cycle: MonthlyView) =>
  cycle === "Jul 2026" ? "jul-2026" : cycle === "Aug 2026" ? "aug-2026" : cycle === "Final settlement" ? "final" : "sep-2026";

const sidebarItems: { id: AdminPage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "approvals", label: "Event Approvals", icon: ClipboardCheck },
  { id: "financials", label: "Financials", icon: Banknote },
  { id: "users", label: "User Management", icon: Users },
  { id: "settings", label: "Settings", icon: Settings },
];

const breadcrumbLabels: Record<AdminPage, string> = {
  overview: "Dashboard Overview",
  approvals: "Event Approvals",
  financials: "Financials",
  users: "User Management",
  settings: "Settings",
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const onLogout = () => { logout(); navigate("/organizer/login"); };
  const store = useEventsStore();
  const { events, organizers, settings } = store;
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  // The query string is the shareable source of truth. Keep the old location
  // state fallback so bookmarks/history created before deep links still land on
  // the intended section.
  const queryPage = searchParams.get("page");
  const legacyPage = (location.state as { page?: AdminPage } | null)?.page;
  const activePage: AdminPage = isAdminPage(queryPage)
    ? queryPage
    : isAdminPage(legacyPage)
      ? legacyPage
      : "overview";
  const queryWorkflow = searchParams.get("workflow");
  const payoutWorkflow: AdminPayoutWorkflow = isPayoutWorkflow(queryWorkflow) ? queryWorkflow : "select";
  // Monthly payouts are the default Financials view. The previous payout models stay reachable
  // via ?workflow=legacy (A/B selection gateway) or any of their own workflow values.
  const legacyFinancials = queryWorkflow !== null;
  const payoutsView = searchParams.get("view") ?? "/queue";
  const payoutsSection = payoutsView.split("/").filter(Boolean)[0] ?? "queue";
  const [payoutExceptions, setPayoutExceptions] = useState(payoutsExceptionCount);
  const goPayouts = useCallback((path: string) => {
    setSearchParams(prev => { const next = new URLSearchParams(prev); next.set("page", "financials"); next.delete("workflow"); next.delete("event"); next.delete("cycle"); next.set("view", path); return next; });
    setSidebarOpen(false);
  }, [setSearchParams]);
  const openLegacyFinancials = () => {
    const next = new URLSearchParams(); next.set("page", "financials"); next.set("workflow", "legacy"); setSearchParams(next);
  };
  const payoutEventId = searchParams.get("event") ?? undefined;
  const payoutCycle = payoutCycleFromQuery(searchParams.get("cycle"));
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const selectPage = (page: AdminPage) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", page);
    if (page === "financials") { next.delete("workflow"); next.delete("event"); next.delete("cycle"); next.delete("view"); }
    setSearchParams(next);
    setSidebarOpen(false);
  };

  const selectPayoutWorkflow = (workflow: AdminPayoutWorkflow) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", "financials");
    if (workflow === "select") next.set("workflow", "legacy");
    else next.set("workflow", workflow);
    next.delete("event");
    next.delete("cycle");
    setSearchParams(next, { replace: true });
  };

  const selectScheduledPayoutEvent = (eventId: string | null, cycleId?: string) => {
    const next = new URLSearchParams(searchParams);
    if (eventId) next.set("event", eventId); else next.delete("event");
    if (eventId && cycleId) next.set("cycle", cycleId); else next.delete("cycle");
    setSearchParams(next, { replace: true });
  };

  const selectPayoutEvent = (eventId: string | null, cycle?: MonthlyView) => {
    const next = new URLSearchParams(searchParams);
    if (eventId) next.set("event", eventId);
    else next.delete("event");
    if (eventId && cycle) next.set("cycle", payoutCycleToQuery(cycle));
    else next.delete("cycle");
    setSearchParams(next, { replace: true });
  };

  const renderPage = () => {
    switch (activePage) {
      case "overview":
        return <AdminOverview events={events} organizers={organizers} platformSettings={settings} />;
      case "approvals":
        return (
          <AdminEventApprovals
            events={events}
            onForceUnpublish={store.forceUnpublish}
          />
        );
      case "financials":
        if (!legacyFinancials) return <PayoutsModule view={payoutsView} go={goPayouts} onExceptionCount={setPayoutExceptions} onOpenLegacy={openLegacyFinancials} />;
        return (
          <AdminFinancials
            events={events}
            organizers={organizers}
            settings={settings}
            onMarkPaid={store.markPayoutPaid}
            initialWorkflow={payoutWorkflow}
            onWorkflowChange={selectPayoutWorkflow}
            initialPayoutEventId={payoutEventId}
            initialPayoutCycle={payoutCycle}
            initialScheduledCycleId={searchParams.get("cycle") ?? undefined}
            onScheduledEventChange={selectScheduledPayoutEvent}
            onPayoutEventChange={selectPayoutEvent}
          />
        );
      case "users":
        return (
          <AdminUserManagement
            organizers={organizers}
            onCreateOrganizer={store.createOrganizer}
            onSuspendOrganizer={store.suspendOrganizer}
          />
        );
      case "settings":
        return <AdminSettings />;
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-background">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-border bg-card transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Logo size="sm" />
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                selectPage(item.id);
              }}
              aria-current={activePage === item.id ? "page" : undefined}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                activePage === item.id
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              <span className="flex-1 text-left">{item.label}</span>
              {item.id === "financials" && activePage !== "financials" && payoutExceptions > 0 && <span className="rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-destructive-foreground">{payoutExceptions}</span>}
            </button>
          )).flatMap((node, i) => sidebarItems[i].id === "financials" && activePage === "financials" && !legacyFinancials ? [node,
            <div key="payouts-sub" className="ml-5 space-y-0.5 border-l border-border pl-3">{payoutsSections.map(sub => {
              const current = (payoutsSection === "event" ? "queue" : payoutsSection) === sub.id;
              return <button key={sub.id} onClick={() => goPayouts(`/${sub.id}`)} aria-current={current ? "page" : undefined}
                className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors", current ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                <span className="flex-1 text-left">{sub.label}</span>
                {sub.id === "exceptions" && payoutExceptions > 0 && <span className="rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-destructive-foreground">{payoutExceptions}</span>}
              </button>;
            })}</div>] : [node])}
        </nav>
      </aside>

      {/* Main Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Nav */}
        <nav className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
                <Menu className="h-5 w-5" />
              </Button>
              <div className="hidden items-center gap-2 lg:flex">
                <Logo size="sm" />
                <span className="rounded bg-foreground px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-background">
                  System Admin
                </span>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-foreground text-background text-xs">A</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline text-sm">Admin</span>
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-popover">
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </nav>

        {/* Context Header */}
        <div className="border-b border-border bg-card px-4 py-4 sm:px-6">
          <p className="text-xs text-muted-foreground">
            Admin Panel &gt; {breadcrumbLabels[activePage]}{activePage === "financials" && !legacyFinancials ? <> &gt; {payoutsTitle(payoutsView)}</> : null}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">{activePage === "financials" && !legacyFinancials ? payoutsTitle(payoutsView) : breadcrumbLabels[activePage]}</h1>
        </div>

        {/* Page Content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6">{renderPage()}</main>
      </div>
    </div>
  );
};

export default AdminDashboard;
