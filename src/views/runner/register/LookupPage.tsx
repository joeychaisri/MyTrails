import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Logo from "@/components/Logo";
import { useEventsStore } from "@/contexts/EventsContext";
import { Registration, RegistrationStatus } from "@/data/mockData";
import { dataSource } from "@/lib/dataSource";
import { loadCases } from "@/lib/moneyCases";
import { getSupabase } from "@/lib/supabaseClient";
import { rpcLookupRegistration } from "@/lib/supabaseAdapter";
import FeeSummary from "./FeeSummary";
import ContactNote from "./ContactNote";
import { completedChanges } from "@/lib/runnerPayments";

// Runner-facing copy + badge style per registration status (same badge pattern
// as components/StatusBadge, which is EventStatus-only so not reused directly).
const STATUS_COPY: Record<RegistrationStatus, { label: string; className: string }> = {
  confirmed: { label: "Confirmed", className: "bg-success text-success-foreground" },
  awaiting_verification: { label: "Awaiting slip verification", className: "bg-warning text-warning-foreground" },
  pending_payment: { label: "Awaiting payment", className: "bg-warning text-warning-foreground" },
  payment_failed: { label: "Payment failed", className: "bg-destructive text-destructive-foreground" },
  expired: { label: "Expired", className: "bg-muted text-muted-foreground" },
  cancelled: { label: "Cancelled", className: "bg-muted text-muted-foreground" },
  refunded: { label: "Refunded", className: "bg-primary text-primary-foreground" },
};

// "mt-a1b2c3", "A1B2C3", " MT-A1B2C3 " all normalize to "MT-A1B2C3".
const normalizeCode = (raw: string) => `MT-${raw.trim().toUpperCase().replace(/^MT-/, "")}`;

// Public lookup: email + MT-XXXXXX code → current registration status.
const LookupPage = () => {
  const navigate = useNavigate();
  const { registrations, getEvent } = useEventsStore();

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  // Set on submit; the match itself is derived at render so status stays live.
  const [query, setQuery] = useState<{ email: string; code: string } | null>(null);
  // Supabase mode only: anon can't select registrations, so a fresh browser
  // resolves the lookup through the security-definer RPC instead of the store.
  const [remoteHit, setRemoteHit] = useState<{ registration: Registration; eventTitle: string } | null>(null);

  const localMatch = query
    ? registrations.find(
        (r) => r.runner.email.trim().toLowerCase() === query.email && r.code === query.code
      )
    : undefined;
  const registration = localMatch ?? (dataSource === "supabase" ? remoteHit?.registration : undefined);
  const event = registration ? getEvent(registration.eventId) : undefined;
  const cases = registration ? loadCases(registration.eventId)[registration.code] : undefined;
  const bought = event?.categories.find((c) => c.id === registration?.categoryId);
  // The organizer may have moved the runner to another distance since checkout.
  const movedTo = completedChanges(cases?.distanceChange).at(-1)?.to;
  const category = (movedTo && event?.categories.find((c) => c.name === movedTo)) || bought;
  const ticket = bought?.tickets.find((t) => t.id === registration?.ticketId);
  // An approved refund that finance has not paid yet is kept with the organizer's order cases.
  const refundCase = registration?.status === "confirmed" ? cases?.refund : undefined;
  const refunding = refundCase?.status === "approved";
  const status = registration
    ? refunding ? { label: "Refund in progress", className: "bg-warning text-warning-foreground" } : STATUS_COPY[registration.status]
    : undefined;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = { email: email.trim().toLowerCase(), code: normalizeCode(code) };
    // Resolve the RPC before exposing the query so "not found" never flashes.
    if (dataSource === "supabase") setRemoteHit(await rpcLookupRegistration(getSupabase(), q.email, q.code));
    setQuery(q);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo size="sm" />
          <Button variant="outline" onClick={() => navigate("/")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to events
          </Button>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <p className="text-sm text-muted-foreground mb-1">Registration lookup</p>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Find my registration</h1>
        </div>

        {/* Lookup form */}
        <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lookup-email">Email</Label>
              <Input
                id="lookup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="bg-background"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lookup-code">Registration code</Label>
              <Input
                id="lookup-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="MT-XXXXXX"
                className="bg-background font-mono"
              />
            </div>
          </div>
          <Button type="submit">
            <Search className="mr-2 h-4 w-4" />
            Look up
          </Button>
        </form>

        {/* Result */}
        {query && !registration && (
          <p className="mt-4 text-sm text-muted-foreground">
            No registration found for that email and code.
          </p>
        )}

        {registration && status && (
          <div className="mt-6 rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                  Registration code
                </p>
                <p className="font-mono text-2xl font-bold tracking-widest text-foreground">
                  {registration.code}
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}
              >
                {status.label}
              </span>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm space-y-1">
              <p className="font-medium text-foreground">
                {event?.title ?? remoteHit?.eventTitle ?? "Unknown event"}
              </p>
              {category && ticket && (
                <p className="text-muted-foreground">
                  {category.name} ({category.distance}K) · {ticket.name}
                </p>
              )}
              <p className="text-muted-foreground">
                {registration.runner.firstName} {registration.runner.lastName}
              </p>
              <div className="border-t border-border pt-3"><FeeSummary amount={registration.amount} fees={registration.fees} totalLabel="Total" /></div>
            </div>
            <ContactNote />
          </div>
        )}
      </main>
    </div>
  );
};

export default LookupPage;
