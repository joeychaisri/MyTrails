import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { stageMeta, statusMeta } from "./shared";

const groups = [
  { id: "before", title: "Before payout day" },
  { id: "flow", title: "Payout day · normal flow" },
  { id: "problem", title: "Problems — fix before paying" },
  { id: "after", title: "After the event" },
] as const;
const order = ["setup", "open", "review", "ready", "paid", "fee-only", "no-payout", "returned", "failed", "recovery", "closed"] as const;
const pill = (label: string, tone: string) => <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold", tone)}>{label}</span>;

export default function StatusGuide() {
  return <Sheet>
    <SheetTrigger asChild><Button size="sm" variant="ghost" className="text-muted-foreground"><Info className="mr-1.5 h-4 w-4" />Status guide</Button></SheetTrigger>
    <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
      <SheetHeader><SheetTitle>Status guide</SheetTitle><SheetDescription>What each status means and what the admin does next.</SheetDescription></SheetHeader>
      <div className="mt-5 space-y-6 text-sm">
        <div className="rounded-lg bg-muted p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Normal path for one event</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">{(["open", "review", "ready", "paid"] as const).map((k, i) => <span key={k} className="flex items-center gap-1.5">{i > 0 && <span className="text-muted-foreground">→</span>}{pill(statusMeta[k].label, statusMeta[k].tone)}</span>)}</div>
          <p className="mt-2 text-xs text-muted-foreground">Repeats on every 10th and 25th until the event ends, then the account is closed.</p></div>
        {groups.map(g => <section key={g.id}><h3 className="mb-2 font-semibold">{g.title}</h3><div className="divide-y divide-border rounded-lg border border-border">
          {order.filter(k => statusMeta[k].group === g.id).map(k => <div key={k} className="space-y-1.5 p-3">{pill(statusMeta[k].label, statusMeta[k].tone)}<p>{statusMeta[k].meaning}</p><p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Admin:</span> {statusMeta[k].action}</p></div>)}
        </div></section>)}
        <section><h3 className="mb-2 font-semibold">Payout run (top card)</h3><div className="divide-y divide-border rounded-lg border border-border">
          {Object.values(stageMeta).map(m => <div key={m.label} className="space-y-1.5 p-3">{pill(m.label, m.tone)}<p>{m.meaning}</p></div>)}
        </div></section>
        <p className="text-xs text-muted-foreground">⚠ next to a status means an open item in Exceptions (e.g. an unmatched bank credit) that must be cleared before approving.</p>
      </div>
    </SheetContent>
  </Sheet>;
}
