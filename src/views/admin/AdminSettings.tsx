import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEventsStore } from "@/contexts/EventsContext";
import { dataSource } from "@/lib/dataSource";
import { useToast } from "@/hooks/use-toast";
import { Save, RotateCcw, Plus, Trash2 } from "lucide-react";
import { runnerCharge, sortedTiers, systemFeeBreakdown, systemFeeTotal, type FeePayer, type FeeTier, type PlatformFeePolicy } from "@/lib/platformFee";

interface AdminSettingsProps {
  initialResetOpen?: boolean;
}

const AdminSettings = ({ initialResetOpen = false }: AdminSettingsProps) => {
  const { toast } = useToast();
  const { settings, saveSettings, resetStore } = useEventsStore();
  const fee = settings.fee;
  const tiers = sortedTiers(fee.tiers);
  const [processingRate, setProcessingRate] = useState(fee.processingRatePct.toString());
  const [payoutDayA, setPayoutDayA] = useState(String(Math.min(...fee.payoutDays)));
  const [payoutDayB, setPayoutDayB] = useState(String(Math.max(...fee.payoutDays)));
  const [newTierFrom, setNewTierFrom] = useState("");
  const [newTierPerHead, setNewTierPerHead] = useState("");
  const [resetOpen, setResetOpen] = useState(initialResetOpen);

  const saveFee = (patch: Partial<PlatformFeePolicy>) => saveSettings({ ...settings, fee: { ...fee, ...patch } });
  const updateTier = (id: string, patch: Partial<FeeTier>) =>
    saveFee({ tiers: fee.tiers.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const breakdown = (count: number) => systemFeeBreakdown(count, fee.tiers);
  const examples = [300, 301, 600, 1000, 2500];

  const handleAddTier = () => {
    const from = parseInt(newTierFrom, 10);
    const perHead = parseFloat(newTierPerHead);
    if (isNaN(from) || from < 1 || isNaN(perHead) || perHead < 0) return;
    saveFee({ tiers: [...fee.tiers, { id: `tier-${Date.now()}`, fromRunner: from, perHead }] });
    setNewTierFrom("");
    setNewTierPerHead("");
    toast({ title: "Tier added", description: `From runner ${from.toLocaleString()}: ฿${perHead} per runner.` });
  };

  const handleDeleteTier = (id: string) => {
    if (fee.tiers.length <= 1) return; // the scale must stay priceable
    saveFee({ tiers: fee.tiers.filter((t) => t.id !== id) });
    toast({ title: "Tier deleted", description: "Per-runner fee tier removed." });
  };

  const handleSaveProcessing = () => {
    const rate = parseFloat(processingRate);
    if (isNaN(rate) || rate < 0) return;
    saveFee({ processingRatePct: rate });
    toast({ title: "Settings Saved", description: `Payment processing fee set to ${rate}%.` });
  };

  const handleSaveSchedule = () => {
    const a = parseInt(payoutDayA, 10), b = parseInt(payoutDayB, 10);
    if ([a, b].some((d) => isNaN(d) || d < 1 || d > 28) || a === b) return;
    saveFee({ payoutDays: [Math.min(a, b), Math.max(a, b)] });
    toast({ title: "Settings Saved", description: `Organizers are paid on the ${Math.min(a, b)}th and ${Math.max(a, b)}th.` });
  };

  const handleResetStore = () => {
    resetStore();
    setResetOpen(false);
    toast(
      dataSource === "supabase"
        ? { title: "Data refreshed", description: "Reloaded the latest data from the server." }
        : { title: "Demo data reset", description: "Sample events, organizers and settings restored." }
    );
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-dashed border-warning/60 bg-warning/10 p-4 text-sm">
        <p className="font-medium">Draft pricing — not final</p>
        <p className="mt-1 text-xs text-muted-foreground">
          These numbers come from the 25 Dec 2026 meeting and are still open. Change them here and every organizer, admin and payout screen follows.
        </p>
      </div>

      {/* Per-runner system fee */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-card-foreground">System Fee per Runner</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Charged per paid runner. Each runner pays the rate of the tier their position falls in — a later tier never changes what earlier runners paid.
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>From runner no.</TableHead>
                <TableHead>Fee per runner (THB)</TableHead>
                <TableHead>Applies to</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tiers.map((tier, index) => (
                <TableRow key={tier.id}>
                  <TableCell>
                    <Input
                      type="number"
                      min={1}
                      value={tier.fromRunner}
                      aria-label={`Tier ${index + 1} starts at runner`}
                      onChange={(e) => updateTier(tier.id, { fromRunner: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                      className="h-8 max-w-[100px]"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      value={tier.perHead}
                      aria-label={`Tier ${index + 1} fee per runner`}
                      onChange={(e) => updateTier(tier.id, { perHead: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="h-8 max-w-[100px]"
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">Runners {breakdown(0)[index]?.range}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={fee.tiers.length <= 1}
                      title={fee.tiers.length <= 1 ? "At least one tier is required" : "Delete tier"}
                      onClick={() => handleDeleteTier(tier.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs" htmlFor="newTierFrom">From runner no.</Label>
            <Input id="newTierFrom" type="number" min={1} value={newTierFrom} onChange={(e) => setNewTierFrom(e.target.value)} placeholder="1001" className="max-w-[140px]" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs" htmlFor="newTierPerHead">Fee per runner (THB)</Label>
            <Input id="newTierPerHead" type="number" min={0} value={newTierPerHead} onChange={(e) => setNewTierPerHead(e.target.value)} placeholder="15" className="max-w-[140px]" />
          </div>
          <Button variant="outline" onClick={handleAddTier} disabled={newTierFrom === "" || newTierPerHead === ""}>
            <Plus className="mr-2 h-4 w-4" />
            Add Tier
          </Button>
        </div>

        <div className="rounded-lg bg-muted/50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">System fee per event at this scale</p>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
            {examples.map((n) => (
              <div key={n}>
                <p className="text-xs text-muted-foreground">{n.toLocaleString()} runners</p>
                <p className="font-semibold tabular-nums">฿{systemFeeTotal(n, fee.tiers).toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Processing fee + who pays */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-card-foreground">Payment Processing Fee</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            A percentage of the ticket price, for card and PromptPay QR. Whether it is charged together with the per-runner fee is still to be confirmed.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="processingRate">Processing fee (%)</Label>
            <Input id="processingRate" type="number" min={0} step={0.5} value={processingRate} onChange={(e) => setProcessingRate(e.target.value)} className="max-w-[160px]" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="feePayer">Who pays the fees</Label>
            <Select value={fee.payer} onValueChange={(v) => saveFee({ payer: v as FeePayer })}>
              <SelectTrigger id="feePayer" className="max-w-[260px] bg-background"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="runner">Runner — added at checkout</SelectItem>
                <SelectItem value="organizer">Organizer — deducted from payout</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {fee.payer === "runner"
            ? `A ฿600 ticket costs the first runner ฿${runnerCharge(600, 1, fee).total.toLocaleString()} at checkout; the organizer is paid ฿600.`
            : `A ฿600 ticket costs the runner ฿600; the organizer is paid ฿${(600 - runnerCharge(600, 1, { ...fee, payer: "runner" }).nonRefundable).toLocaleString()} for the first runner.`}
        </p>
        <Button onClick={handleSaveProcessing}>
          <Save className="mr-2 h-4 w-4" />
          Save
        </Button>
      </div>

      {/* Payout schedule */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-card-foreground">Payout Schedule</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Every organizer is paid twice a month, while registration is still open — no waiting until after the event.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label htmlFor="payoutDayA">First payout day</Label>
            <Input id="payoutDayA" type="number" min={1} max={28} value={payoutDayA} onChange={(e) => setPayoutDayA(e.target.value)} className="max-w-[120px]" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="payoutDayB">Second payout day</Label>
            <Input id="payoutDayB" type="number" min={1} max={28} value={payoutDayB} onChange={(e) => setPayoutDayB(e.target.value)} className="max-w-[120px]" />
          </div>
        </div>
        <div className="rounded-lg bg-muted/50 p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cut-off (assumed — not agreed yet)</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li>Payments on days 1–15 → paid on the {Math.max(...fee.payoutDays)}th of the same month</li>
            <li>Payments from the 16th to month-end → paid on the {Math.min(...fee.payoutDays)}th of the next month</li>
            <li>The date does not move for weekends or holidays</li>
          </ul>
        </div>
        <Button onClick={handleSaveSchedule}>
          <Save className="mr-2 h-4 w-4" />
          Save
        </Button>
      </div>

      {/* Demo utilities */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-card space-y-3">
        <div>
          <h3 className="text-lg font-semibold text-card-foreground">Demo Data</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {dataSource === "supabase"
              ? "Data lives on the server (Supabase). This reloads the latest data from the server. A full reseed is run from the command line (scripts/seed-supabase.ts)."
              : "This prototype keeps changes in your browser. Reset to reload the original sample data."}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setResetOpen(true)}
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          {dataSource === "supabase" ? "Refresh from server" : "Reset demo data"}
        </Button>
      </div>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{dataSource === "supabase" ? "Refresh server data?" : "Reset demo data?"}</DialogTitle>
            <DialogDescription>
              {dataSource === "supabase"
                ? "This reloads the latest server state and replaces unsaved values currently shown in the admin portal."
                : "This replaces all browser-side demo changes with the original sample events, organizers, and settings."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button variant={dataSource === "supabase" ? "default" : "destructive"} onClick={handleResetStore}>
              {dataSource === "supabase" ? "Confirm Refresh" : "Confirm Reset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminSettings;
