import { ReactNode, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { EventsProvider, useEventsStore } from "@/contexts/EventsContext";
import { Button } from "@/components/ui/button";
import NotFound from "./pages/NotFound";
import RefundPolicyPage from "./views/runner/RefundPolicyPage";
import AuthView from "./views/organizer/AuthView";
import DashboardView from "./views/organizer/DashboardView";
import EventManagerHub from "./views/organizer/EventManagerHub";
import EventWizard from "./views/organizer/EventWizard";
import OutboxPage from "./views/organizer/OutboxPage";
import PublicEventPage from "./views/organizer/PublicEventPage";
import AdminDashboard from "./views/AdminDashboard";
import AdminEventReview from "./views/admin/AdminEventReview";
import RunnerLandingPage from "./views/runner/RunnerLandingPage";
import PongYaengTrailPage from "./views/runner/pyt-landing/PongYaengTrailPage";
import RegisterFlow from "./views/runner/register/RegisterFlow";
import LookupPage from "./views/runner/register/LookupPage";
import PdpaPage from "./views/runner/register/PdpaPage";
import BoardListView from "./views/board/BoardListView";
import BoardThreadView from "./views/board/BoardThreadView";

const queryClient = new QueryClient();

const ProtectedRoute = ({
  children,
  allowedRole,
}: {
  children: ReactNode;
  allowedRole?: "organizer" | "admin";
}) => {
  const { role, authReady, organizerId, logout } = useAuth();
  const { organizers } = useEventsStore();
  const navigate = useNavigate();
  // Supabase restores the session async — don't bounce a deep link before we know.
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Loading…</p>
      </div>
    );
  }
  const effectiveRole = role ?? "organizer";
  if (allowedRole === "admin" && effectiveRole !== "admin") return <Navigate to="/organizer/dashboard" replace />;
  if (effectiveRole === "organizer" && organizers.find((o) => o.id === (organizerId ?? "org1"))?.status === "suspended") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-center">
        <h1 className="text-xl font-semibold text-foreground">This account is suspended</h1>
        <p className="max-w-md text-muted-foreground">You cannot use the organizer portal until MyTrails reactivates the account. Contact MyTrails if you think this is a mistake.</p>
        <Button variant="outline" onClick={() => { logout(); navigate("/organizer/login"); }}>Log out</Button>
      </div>
    );
  }
  return <>{children}</>;
};

/** A new page starts at the top; without this a link in the footer opens the next page scrolled down. */
const ScrollToTop = () => {
  const { pathname } = useLocation();
  // Braces matter: scrollTo can return a promise, and React would take that for a cleanup function.
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <EventsProvider>
        <div className="min-h-screen flex flex-col">
          <Toaster />
          <Sonner />
          <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || undefined}>
            <ScrollToTop />
            <div className="flex-grow flex flex-col">
              <Routes>
                {/* Runner (public) */}
                <Route path="/" element={<RunnerLandingPage />} />
                <Route path="/events/pong-yaeng-trail-2026" element={<PongYaengTrailPage />} />
                <Route path="/events/:id/preview" element={<PublicEventPage />} />
                <Route path="/events/:id/register" element={<RegisterFlow />} />
                <Route path="/registration/lookup" element={<LookupPage />} />
                <Route path="/pdpa" element={<PdpaPage />} />
                <Route path="/refund-policy" element={<RefundPolicyPage />} />
                <Route path="/board" element={<BoardListView />} />
                <Route path="/board/:id" element={<BoardThreadView />} />

                {/* Organizer portal */}
                <Route path="/organizer/login" element={<AuthView />} />
                <Route path="/organizer/dashboard" element={<ProtectedRoute><DashboardView /></ProtectedRoute>} />
                <Route path="/organizer/outbox" element={<ProtectedRoute><OutboxPage /></ProtectedRoute>} />
                <Route path="/organizer/events/new" element={<ProtectedRoute><EventWizard /></ProtectedRoute>} />
                <Route path="/organizer/events/:id/edit" element={<ProtectedRoute><EventWizard /></ProtectedRoute>} />
                <Route path="/organizer/events/:id/:section" element={<ProtectedRoute><EventManagerHub /></ProtectedRoute>} />
                <Route path="/organizer/events/:id" element={<Navigate to="overview3" replace />} />
                <Route path="/organizer/admin" element={<ProtectedRoute allowedRole="admin"><AdminDashboard /></ProtectedRoute>} />
                <Route path="/organizer/admin/review/:id" element={<ProtectedRoute allowedRole="admin"><AdminEventReview /></ProtectedRoute>} />

                {/* Organizer events index → dashboard */}
                <Route path="/organizer/events" element={<Navigate to="/organizer/dashboard" replace />} />

                {/* Legacy redirects */}
                <Route path="/login" element={<Navigate to="/organizer/login" replace />} />
                <Route path="/dashboard" element={<Navigate to="/organizer/dashboard" replace />} />
                <Route path="/events/*" element={<Navigate to="/organizer/dashboard" replace />} />
                <Route path="/admin" element={<Navigate to="/organizer/admin" replace />} />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
          </BrowserRouter>
        </div>
        </EventsProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
