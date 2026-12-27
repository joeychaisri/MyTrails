import { fmtTHB } from "./RegisterFlow";
import type { RegistrationFees } from "@/data/mockData";
import { paidByRunner } from "@/lib/platformFee";

/** Ticket + service fees = total. Used before paying, on the confirmation and in the lookup. */
const FeeSummary = ({ amount, fees, totalLabel = "Total to pay" }: { amount: number; fees?: RegistrationFees; totalLabel?: string }) => {
  const charged = fees?.payer === "runner";
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Ticket</dt><dd className="tabular-nums">{fmtTHB(amount)}</dd></div>
      {charged && (
        <>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">System fee</dt><dd className="tabular-nums">{fmtTHB(fees.system)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Payment processing</dt><dd className="tabular-nums">{fmtTHB(fees.processing)}</dd></div>
        </>
      )}
      <div className="flex justify-between gap-4 border-t border-border pt-2"><dt className="font-medium text-foreground">{totalLabel}</dt><dd className="text-lg font-bold tabular-nums text-foreground">{fmtTHB(paidByRunner({ amount, fees }))}</dd></div>
      {charged && <p className="text-xs text-muted-foreground">Service fees are not refunded if you cancel.</p>}
    </dl>
  );
};

export default FeeSummary;
