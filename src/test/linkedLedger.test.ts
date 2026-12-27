import { describe, expect, it } from "vitest";
import { mockOrders, type Order } from "@/data/mockData";
import { applyFeePolicy, freshLedger, linkedEvent, payRunnerRefund, runAction, syncLinkedSales } from "@/views/admin/payouts/ledgerStore";
import { DEFAULT_FEE_POLICY } from "@/lib/platformFee";
import { cycleCalc } from "@/views/admin/payouts/shared";
import { fromLedger } from "@/views/organizer/event-manager/payoutView";

// The one event both sides share: what the organizer sees must equal what the admin queue pays.
const orders: Order[] = mockOrders;
const refunded = (id: string, amount: number): Order => ({ ...orders.find((o) => o.id === id)!, refund: { amount, percent: 100, reason: "test", status: "refunded", afterPayout: false } as Order["refund"] });
const both = (ledger: ReturnType<typeof freshLedger>, list: Order[] = orders) => {
  const event = linkedEvent(ledger)!, cycle = event.cycles.at(-1)!;
  return { admin: cycleCalc(event, cycle), view: fromLedger(event, ledger.now, list), event, cycle };
};

describe("linked event: organizer view follows the admin ledger", () => {
  it("starts with the same amount on both sides", () => {
    const { admin, view } = both(syncLinkedSales(freshLedger(), orders));
    expect(admin.payoutSatang).toBe(550000);
    expect(view.next?.amount).toBe(5500);
    expect(view.totalTransferred).toBe(4800);
    expect(view.owed).toBe(0);
  });

  it("a refund covered by newer sales leaves the round under review untouched", () => {
    const ledger = payRunnerRefund(syncLinkedSales(freshLedger(), orders), refunded("ORD-001", 1750));
    const { admin, view } = both(ledger);
    expect(admin.payoutSatang).toBe(550000);
    expect(view.rounds.find((r) => r.payoutDate === "2027-02-10")?.amount).toBe(8850);
  });

  it("refunds larger than everything held show the same debt on both sides, cleared by a repayment", () => {
    const amounts: Record<string, number> = { "ORD-001": 2500, "ORD-002": 3000, "ORD-003": 1500, "ORD-004": 1800, "ORD-011": 3000, "ORD-012": 2500, "ORD-013": 1800, "ORD-015": 1800, "ORD-016": 3000 };
    let ledger = syncLinkedSales(freshLedger(), orders);
    for (const [id, amount] of Object.entries(amounts)) ledger = payRunnerRefund(ledger, refunded(id, amount));
    const owing = both(ledger);
    expect(owing.cycle.status).toBe("recovery");
    expect(owing.admin.payoutSatang).toBe(0);
    expect(owing.admin.recoveryDueSatang).toBe(480000);
    expect(owing.view.owed).toBe(4800);
    expect(owing.view.next?.amount).toBe(0);

    const event = runAction(structuredClone(owing.event), { type: "add-transaction", transaction: { id: "repay-1", kind: "repayment", amountSatang: 480000, settledAt: ledger.now } }, ledger.now);
    const cleared = fromLedger(event, ledger.now, orders);
    expect(cleared.owed).toBe(0);
  });

  it("organizer pays the fees: only rounds not locked yet are charged, equally on both sides, and switching back undoes it", () => {
    const base = syncLinkedSales(freshLedger(), orders), pays = { ...DEFAULT_FEE_POLICY, payer: "organizer" as const };
    const charged = applyFeePolicy(base, pays);
    const { admin, view, event } = both(charged);
    // 2 runners × ฿25 + 5% of ฿5,500 = ฿325
    expect(admin.feeToDeductSatang).toBe(32500);
    expect(admin.payoutSatang).toBe(517500);
    expect(view.next).toMatchObject({ amount: 5175, fees: 325 });
    expect(view.totalTransferred).toBe(4800);
    // 5 runners × ฿25 + 5% of ฿10,600 = ฿655
    expect(view.rounds.at(-1)).toMatchObject({ amount: 9945, fees: 655 });
    expect(applyFeePolicy(charged, pays)).toBe(charged);

    expect(both(applyFeePolicy(charged, DEFAULT_FEE_POLICY)).admin.payoutSatang).toBe(550000);
    // An approved round keeps its amount when the payer changes afterwards.
    let locked = runAction(structuredClone(event), { type: "submit", cycleId: "2027-01-25" }, charged.now);
    locked = runAction(locked, { type: "approve", cycleId: "2027-01-25" }, charged.now);
    const after = applyFeePolicy({ ...charged, state: { ...charged.state, events: charged.state.events.map((e) => (e.id === locked.id ? locked : e)) } }, DEFAULT_FEE_POLICY);
    const kept = both(after);
    expect(kept.admin.payoutSatang).toBe(517500);
    expect(kept.view.rounds.at(-1)).toMatchObject({ amount: 10600, fees: 0 });
  });
});
