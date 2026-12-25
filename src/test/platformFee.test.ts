import { describe, expect, it } from "vitest";
import { DEFAULT_FEE_POLICY, estimateEventFees, perHeadForRunner, runnerCharge, systemFeeBreakdown, systemFeeTotal } from "@/lib/platformFee";
import { buildRounds, nextPayoutAfter, nextRound, roundFor, saleAlreadyTransferred } from "@/lib/payoutRounds";

const tiers = DEFAULT_FEE_POLICY.tiers;

describe("per-runner system fee (marginal tiers)", () => {
  it("charges ฿25 for runners 1–300 and ฿20 from runner 301", () => {
    expect(perHeadForRunner(1, tiers)).toBe(25);
    expect(perHeadForRunner(300, tiers)).toBe(25);
    expect(perHeadForRunner(301, tiers)).toBe(20);
  });
  it("reaches ฿7,500 at 300 runners — the figure quoted in the meeting", () => {
    expect(systemFeeTotal(300, tiers)).toBe(7500);
  });
  it("never drops when one more runner registers", () => {
    expect(systemFeeTotal(301, tiers)).toBe(7520);
    for (let n = 1; n <= 700; n++) expect(systemFeeTotal(n, tiers)).toBeGreaterThan(systemFeeTotal(n - 1, tiers));
  });
  it("splits a 600-runner event across both tiers", () => {
    const lines = systemFeeBreakdown(600, tiers);
    expect(lines.map((l) => [l.range, l.runners, l.subtotal])).toEqual([["1–300", 300, 7500], ["301+", 300, 6000]]);
    expect(systemFeeTotal(600, tiers)).toBe(13500);
  });
  it("follows whatever tiers the admin sets", () => {
    const custom = [{ id: "a", fromRunner: 1, perHead: 30 }, { id: "b", fromRunner: 101, perHead: 10 }];
    expect(systemFeeTotal(150, custom)).toBe(100 * 30 + 50 * 10);
    expect(systemFeeTotal(10, [])).toBe(0);
  });
});

describe("what the runner pays and the organizer receives", () => {
  it("adds the system fee and 5% on top of a ฿600 ticket (ThaiRun example: 650 at ฿20)", () => {
    expect(runnerCharge(600, 1, DEFAULT_FEE_POLICY)).toMatchObject({ ticket: 600, systemFee: 25, processingFee: 30, total: 655, nonRefundable: 55 });
    expect(runnerCharge(600, 301, DEFAULT_FEE_POLICY).total).toBe(650);
  });
  it("pays the organizer the full ticket revenue when the runner pays the fees", () => {
    const est = estimateEventFees([{ price: 600, quantity: 600 }], DEFAULT_FEE_POLICY);
    expect(est.organizerReceives).toBe(360000);
    expect(est.systemFee).toBe(13500);
    expect(est.processingFee).toBe(18000);
    expect(est.platformFees).toBe(31500);
  });
  it("deducts the fees from the organizer when the payer is switched", () => {
    const policy = { ...DEFAULT_FEE_POLICY, payer: "organizer" as const };
    expect(runnerCharge(600, 1, policy).total).toBe(600);
    expect(estimateEventFees([{ price: 600, quantity: 600 }], policy).organizerReceives).toBe(360000 - 31500);
  });
});

describe("payout rounds on the 10th and 25th", () => {
  it("pays days 1–15 on the 25th and 16–month-end on the 10th of the next month", () => {
    expect(roundFor("2027-01-09")).toEqual({ payoutDate: "2027-01-25", periodStart: "2027-01-01", periodEnd: "2027-01-15" });
    expect(roundFor("2027-01-16")).toEqual({ payoutDate: "2027-02-10", periodStart: "2027-01-16", periodEnd: "2027-01-31" });
    expect(roundFor("2026-12-20").payoutDate).toBe("2027-01-10");
    expect(roundFor("2028-02-29").periodEnd).toBe("2028-02-29");
  });
  it("walks forward one round at a time", () => {
    expect(nextRound("2027-01-25").payoutDate).toBe("2027-02-10");
    expect(nextRound("2027-02-10").payoutDate).toBe("2027-02-25");
    expect(nextRound("2026-12-25").payoutDate).toBe("2027-01-10");
  });
  it("marks rounds transferred, scheduled or still collecting", () => {
    const { rounds, next, totalTransferred } = buildRounds({
      today: "2027-02-18",
      sales: [
        { id: "a", date: "2027-01-09", amount: 1800 },
        { id: "b", date: "2027-01-20", amount: 1800 },
        { id: "c", date: "2027-02-03", amount: 2500 },
        { id: "d", date: "2027-02-17", amount: 1200 },
      ],
    });
    expect(rounds.map((r) => [r.payoutDate, r.status, r.amount])).toEqual([
      ["2027-01-25", "transferred", 1800],
      ["2027-02-10", "transferred", 1800],
      ["2027-02-25", "scheduled", 2500],
      ["2027-03-10", "collecting", 1200],
    ]);
    expect(totalTransferred).toBe(3600);
    expect(next?.payoutDate).toBe("2027-02-25");
  });
  it("takes a refund out of the first payout not yet transferred, even after its cut-off", () => {
    // Today 1 Feb: the 10 Feb round is past cut-off but not paid yet, so the refund comes out of it.
    const { rounds, owed } = buildRounds({
      today: "2025-02-01",
      sales: [{ id: "a", date: "2025-01-15", amount: 2500 }, { id: "b", date: "2025-01-20", amount: 13600 }],
      refunds: [{ id: "r", date: "2025-02-01", amount: 1750, saleId: "a" }],
    });
    expect(saleAlreadyTransferred("2025-01-15", "2025-02-01")).toBe(true);
    expect(nextPayoutAfter("2025-02-01")).toBe("2025-02-10");
    expect(nextPayoutAfter("2025-02-12")).toBe("2025-02-25");
    expect(nextPayoutAfter("2025-01-28")).toBe("2025-02-10");
    expect(rounds.find((r) => r.payoutDate === "2025-02-10")).toMatchObject({ status: "scheduled", salesTotal: 13600, refundsTotal: 1750, amount: 11850 });
    expect(owed).toBe(0);
  });
  it("carries a shortfall forward and reports what the organizer owes", () => {
    const { rounds, owed } = buildRounds({
      today: "2027-02-18",
      sales: [{ id: "a", date: "2027-01-09", amount: 1800 }],
      refunds: [{ id: "r", date: "2027-02-18", amount: 1800, saleId: "a" }],
    });
    expect(rounds.at(-1)).toMatchObject({ amount: 0, carriedOut: 1800 });
    expect(owed).toBe(1800);
  });
});
