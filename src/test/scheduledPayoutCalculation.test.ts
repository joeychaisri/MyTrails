import { describe, expect, it } from "vitest";
import { calculateScheduled } from "@/lib/payout-scheduled/calculation";
import { scheduledWindow } from "@/lib/payout-scheduled/schedule";
import type { ScheduledTransaction } from "@/lib/payout-scheduled/types";

const policy = { payDay: 7 as const, feePerParticipantSatang: 1500, minimumParticipants: 500, countBasis: "ever-paid" as const };
const sales = (count: number, start = 0, date = "2026-09-01T03:00:00Z"): ScheduledTransaction[] => Array.from({ length: count }, (_, i) => ({ id: `s${start+i}`, registrationId: `r${start+i}`, kind: "sale", amountSatang: 100000, settledAt: date }));
const calculate = (transactions: ScheduledTransaction[], committedCycles = []) => calculateScheduled({ policy, transactions, committedCycles, cutoffAt: "2026-10-31T16:59:59.999Z" });

describe("scheduled full payout calculation", () => {
  it.each([[10,750000],[500,750000],[600,900000],[1000,1500000]])("prices %i paid participants at %i satang", (count, fee) => expect(calculate(sales(count)).feeDueSatang).toBe(fee));
  it("deducts only the additional fee after growth beyond the minimum", () => {
    const first = calculate(sales(300));
    expect(first.payoutSatang).toBe(29250000);
    const result = calculateScheduled({ policy, transactions: [...sales(300), ...sales(300,300,"2026-10-01T03:00:00Z")], cutoffAt:"2026-10-31T16:59:59.999Z", committedCycles:[{ id:"first",cutoffAt:"2026-09-30T16:59:59.999Z",feeDeductedSatang:750000,transferredSatang:29250000 }] });
    expect(result.feeToDeductSatang).toBe(150000);
    expect(result.payoutSatang).toBe(29850000);
  });
  it("carries an unpaid fee without generating a negative transfer", () => {
    const result=calculate(sales(5));
    expect(result.feeToDeductSatang).toBe(500000);
    expect(result.feeOutstandingSatang).toBe(250000);
    expect(result.payoutSatang).toBe(0);
    const next=calculateScheduled({policy, transactions:sales(15), cutoffAt:"2026-10-31T16:59:59.999Z", committedCycles:[{id:"first",cutoffAt:"2026-09-30T16:59:59.999Z",feeDeductedSatang:500000,transferredSatang:0}]});
    expect(next.payoutSatang).toBe(750000);
    expect(next.feeToDeductSatang).toBe(250000);
  });
  it("tracks recovery and partial repayment after a transferred balance is refunded", () => {
    const input={ policy, cutoffAt:"2026-10-31T16:59:59.999Z", committedCycles:[{id:"paid",cutoffAt:"2026-09-30T16:59:59.999Z",feeDeductedSatang:750000,transferredSatang:29250000}], transactions:[...sales(300), {id:"refund",kind:"refund" as const,amountSatang:5000000,settledAt:"2026-10-01T03:00:00Z"}] };
    expect(calculateScheduled(input).recoveryDueSatang).toBe(5000000);
    expect(calculateScheduled({...input,transactions:[...input.transactions,{id:"repay",kind:"repayment",amountSatang:2000000,settledAt:"2026-10-02T03:00:00Z"}]}).recoveryDueSatang).toBe(3000000);
  });
  it("includes cutoff-boundary transactions exactly once", () => {
    const transactions=[{...sales(1)[0],settledAt:"2026-09-30T16:59:59.999Z"},{...sales(1,1)[0],settledAt:"2026-09-30T17:00:00.000Z"}];
    const r=calculateScheduled({policy,transactions,committedCycles:[],cutoffAt:"2026-09-30T16:59:59.999Z"});
    expect(r.paidParticipants).toBe(1); expect(r.salesSatang).toBe(100000);
  });
  it("counts one registration once and rejects duplicate financial IDs", () => {
    expect(calculate([{...sales(1)[0]}, {...sales(1,1)[0],registrationId:"r0"}]).paidParticipants).toBe(1);
    expect(()=>calculate([...sales(1),...sales(1)])).toThrow(/duplicate/i);
  });
  it.each([NaN,Infinity,-1,1.5,Number.MAX_SAFE_INTEGER+1])("rejects invalid money %s",amountSatang=>expect(()=>calculate([{...sales(1)[0],amountSatang}])).toThrow());
  it("rejects missing participant identifiers and invalid dates",()=>{
    expect(()=>calculate([{...sales(1)[0],registrationId:undefined}])).toThrow();
    expect(()=>calculate([{...sales(1)[0],settledAt:"not-a-date"}])).toThrow();
  });
  it("rejects unsafe aggregate amounts",()=>expect(()=>calculate([{...sales(1)[0],amountSatang:Number.MAX_SAFE_INTEGER},{...sales(1,1)[0],amountSatang:1}])).toThrow());
});
describe("Thai payout schedule",()=>{
  it.each([
    ["2026-10",7,"2026-09-30T16:59:59.999Z","2026-10-07"],
    ["2026-10",22,"2026-10-15T16:59:59.999Z","2026-10-22"],
    ["2026-03",7,"2026-02-28T16:59:59.999Z","2026-03-07"],
    ["2028-03",7,"2028-02-29T16:59:59.999Z","2028-03-07"],
    ["2026-02",7,"2026-01-31T16:59:59.999Z","2026-02-07"],
  ])("schedules %s / %i",(month,day,cutoff,date)=>expect(scheduledWindow(month,day as 7|22)).toEqual({cutoffAt:cutoff,payoutDate:date}));
  it.each(["2026-00","2026-13","2026-1","wrong"])("rejects invalid month %s", month=>expect(()=>scheduledWindow(month,7)).toThrow());
});
