import { describe, it, expect } from "vitest";
import { calculateDistanceChange, eventDistanceChange } from "../lib/distanceChangePolicy";

describe("calculateDistanceChange", () => {
  it("Upgrade ใน period 3-12 เม.ย.: ไม่มีค่าธรรมเนียม จ่ายส่วนต่าง + ออก Tax Invoice", () => {
    const result = calculateDistanceChange("50K Trail", "100K Ultra", new Date(2026, 3, 5));
    expect(result.type).toBe("upgrade");
    expect(result.allowed).toBe(true);
    expect(result.fee).toBe(0);
    expect(result.priceDiff).toBe(1200);       // 3000 - 1800
    expect(result.netAmount).toBe(1200);        // 1200 + 0 fee
    expect(result.documentType).toBe("tax_invoice");
  });

  it("Upgrade ใน period 13 เม.ย.-31 ก.ค.: ค่าธรรมเนียม ฿250 + Tax Invoice", () => {
    const result = calculateDistanceChange("25K Fun Run", "50K Trail", new Date(2026, 3, 20));
    expect(result.type).toBe("upgrade");
    expect(result.allowed).toBe(true);
    expect(result.fee).toBe(250);
    expect(result.priceDiff).toBe(600);        // 1800 - 1200
    expect(result.netAmount).toBe(850);         // 600 + 250 fee
    expect(result.documentType).toBe("tax_invoice");
  });

  it("Downgrade ใน period 3-12 เม.ย.: ฟรี คืนส่วนต่างเต็ม + Credit Note", () => {
    const result = calculateDistanceChange("100K Ultra", "50K Trail", new Date(2026, 3, 8));
    expect(result.type).toBe("downgrade");
    expect(result.allowed).toBe(true);
    expect(result.fee).toBe(0);
    expect(result.priceDiff).toBe(1200);       // 3000 - 1800
    expect(result.refundAmount).toBe(1200);
    expect(result.netAmount).toBe(1200);        // 1200 - 0 fee
    expect(result.documentType).toBe("credit_note");
  });

  it("Downgrade ใน period 1 ส.ค.-30 ก.ย.: ค่าธรรมเนียม ฿250 ไม่คืนส่วนต่าง", () => {
    const result = calculateDistanceChange("100K Ultra", "50K Trail", new Date(2026, 7, 10));
    expect(result.type).toBe("downgrade");
    expect(result.allowed).toBe(true);
    expect(result.fee).toBe(250);
    expect(result.refundAmount).toBe(0);
    expect(result.netAmount).toBe(0);
    expect(result.documentType).toBe("credit_note");
  });

  it("Upgrade หลัง 1 ต.ค.: ไม่อนุญาต", () => {
    const result = calculateDistanceChange("50K Trail", "100K Ultra", new Date(2026, 9, 5));
    expect(result.type).toBe("upgrade");
    expect(result.allowed).toBe(false);
  });

  it("ระยะเดิมและใหม่เหมือนกัน: type same", () => {
    const result = calculateDistanceChange("50K Trail", "50K Trail", new Date(2026, 3, 5));
    expect(result.type).toBe("same");
    expect(result.allowed).toBe(false);
  });
});

describe("eventDistanceChange (โป่งแยง 16 ต.ค. 2027)", () => {
  const RACE = "2027-10-16";
  it.each([
    ["ระยะแพงกว่า ช่วงแรก", 1800, 3000, "2027-04-12", 1200, true],
    ["ระยะแพงกว่า มีค่าธรรมเนียม", 1800, 3000, "2027-05-01", 1450, true],
    ["ระยะแพงกว่า ช่วง ส.ค.–ก.ย.", 1800, 3000, "2027-09-30", 1450, true],
    ["ระยะแพงกว่า หลัง 1 ต.ค. ย้ายไม่ได้", 1800, 3000, "2027-10-01", 1700, false],
    ["ระยะถูกกว่า ช่วงแรก คืนเต็มส่วนต่าง", 3000, 1800, "2027-04-12", -1200, true],
    ["ระยะถูกกว่า หักค่าธรรมเนียม", 3000, 1800, "2027-07-31", -950, true],
    ["ระยะถูกกว่า ไม่คืนส่วนต่าง จ่ายค่าธรรมเนียม", 3000, 1800, "2027-08-01", 250, true],
    ["ระยะถูกกว่า หลัง 1 ต.ค.", 3000, 1800, "2027-10-01", 500, true],
    ["ส่วนต่างน้อยกว่าค่าธรรมเนียม จ่ายเพิ่มเฉพาะที่ขาด", 1900, 1800, "2027-05-01", 150, true],
  ])("%s", (_name, from, to, day, net, allowed) => {
    expect(eventDistanceChange(from, to, RACE, day)).toMatchObject({ net, allowed });
  });
});
