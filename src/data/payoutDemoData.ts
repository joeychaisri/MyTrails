export type AfterEventStatus = "upcoming" | "hold" | "blocked" | "review" | "approval" | "ready" | "paid" | "failed";
export type MonthlyPayoutStatus = "open" | "blocked" | "review" | "approval" | "ready" | "paid" | "true-up" | "true-up-approval" | "settled" | "recovery" | "recovery-open" | "recovery-partial" | "recovered";

export interface PayoutIssue {
  id: string;
  title: string;
  detail: string;
  severity: "blocking" | "warning" | "info";
  amount?: number;
  owner: string;
  due: string;
  resolved: boolean;
}

export interface MonthlyCycle {
  id: string;
  label: string;
  clearedSales: number;
  refunds: number;
  fees: number;
  reserve: number;
  advance: number;
  status: "open" | "blocked" | "review" | "approval" | "ready" | "paid";
  reference?: string;
}

export interface PayoutDemoEvent {
  id: string;
  event: string;
  organizer: string;
  eventDate: string;
  afterDueDate: string;
  afterDueDateISO?: string;
  afterHoldUntil: string;
  eventState: "upcoming" | "active" | "ended" | "cancelled";
  registrations: { total: number; paid: number; pending: number; cancelled: number; refunded: number; disputed: number };
  gross: number;
  refunded: number;
  pendingRefund: number;
  processingFees: number;
  platformFee: number;
  serviceFee: number;
  adjustment: number;
  reconciliationDifference: number;
  bank: string;
  accountName: string;
  bankVerified: boolean;
  afterStatus: AfterEventStatus;
  monthlyStatus: MonthlyPayoutStatus;
  reserveRate: number;
  advanceCap: number;
  afterIssues: PayoutIssue[];
  monthlyIssues: PayoutIssue[];
  cycles: MonthlyCycle[];
  payoutReference?: string;
  failedReason?: string;
}

export const payoutDemoEvents: PayoutDemoEvent[] = [
  {
    id: "samoeng-loop",
    event: "Samoeng Loop Trail Festival",
    organizer: "Mountain Runners TH",
    eventDate: "20 Sep 2026",
    afterDueDate: "4 Oct 2026",
    afterDueDateISO: "2026-10-04",
    afterHoldUntil: "4 Oct 2026",
    eventState: "ended",
    registrations: { total: 842, paid: 811, pending: 3, cancelled: 12, refunded: 15, disputed: 1 },
    gross: 870400,
    refunded: 15300,
    pendingRefund: 4500,
    processingFees: 18000,
    platformFee: 49908,
    serviceFee: 1500,
    adjustment: 4000,
    reconciliationDifference: 0,
    bank: "SCB ···441-2",
    accountName: "Mountain Runners Thailand Co., Ltd.",
    bankVerified: true,
    afterStatus: "hold",
    monthlyStatus: "true-up",
    reserveRate: 20,
    advanceCap: 800000,
    afterIssues: [
      { id: "sm-refund", title: "3 refunds still processing", detail: "Refunds were submitted after race day and remain inside the gateway SLA.", severity: "warning", amount: 4500, owner: "Nina · Finance Ops", due: "23 Sep", resolved: false },
    ],
    monthlyIssues: [
      { id: "sm-refund-monthly", title: "3 refunds still processing", detail: "Refunds remain inside the gateway SLA and are already included in the final true-up exposure.", severity: "warning", amount: 4500, owner: "Nina · Finance Ops", due: "23 Sep", resolved: false },
    ],
    cycles: [
      { id: "sm-jul", label: "Jul 2026", clearedSales: 180000, refunds: 2000, fees: 14500, reserve: 32700, advance: 130800, status: "paid", reference: "SCB-310726-0812" },
      { id: "sm-aug", label: "Aug 2026", clearedSales: 320000, refunds: 6000, fees: 25120, reserve: 57776, advance: 231104, status: "paid", reference: "SCB-310826-1024" },
      { id: "sm-sep", label: "Sep 2026", clearedSales: 245000, refunds: 7300, fees: 19788, reserve: 43582, advance: 174330, status: "paid", reference: "SCB-190926-1842" },
    ],
  },
  {
    id: "chiang-dao",
    event: "Chiang Dao Skyline Ultra",
    organizer: "Mountain Runners TH",
    eventDate: "18 Oct 2026",
    afterDueDate: "3 Nov 2026",
    afterDueDateISO: "2026-11-03",
    afterHoldUntil: "1 Nov 2026",
    eventState: "active",
    registrations: { total: 615, paid: 589, pending: 14, cancelled: 7, refunded: 5, disputed: 0 },
    gross: 642000,
    refunded: 8000,
    pendingRefund: 0,
    processingFees: 13200,
    platformFee: 36120,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "SCB ···441-2",
    accountName: "Mountain Runners Thailand Co., Ltd.",
    bankVerified: true,
    afterStatus: "upcoming",
    monthlyStatus: "ready",
    reserveRate: 20,
    advanceCap: 600000,
    afterIssues: [],
    monthlyIssues: [],
    cycles: [
      { id: "cd-aug", label: "Aug 2026", clearedSales: 210000, refunds: 2000, fees: 16500, reserve: 38300, advance: 153200, status: "paid", reference: "SCB-310826-0721" },
      { id: "cd-sep", label: "Sep 2026", clearedSales: 265000, refunds: 3500, fees: 20900, reserve: 48120, advance: 192480, status: "ready" },
    ],
  },
  {
    id: "doi-inthanon",
    event: "Doi Inthanon Mountain Race",
    organizer: "Northern Peaks Club",
    eventDate: "12 Sep 2026",
    afterDueDate: "26 Sep 2026",
    afterDueDateISO: "2026-09-26",
    afterHoldUntil: "26 Sep 2026",
    eventState: "ended",
    registrations: { total: 1032, paid: 984, pending: 0, cancelled: 22, refunded: 21, disputed: 5 },
    gross: 1280000,
    refunded: 42600,
    pendingRefund: 18700,
    processingFees: 28400,
    platformFee: 74600,
    serviceFee: 1500,
    adjustment: -2500,
    reconciliationDifference: 7600,
    bank: "KBank ···092-8",
    accountName: "Northern Peaks Sports Co., Ltd.",
    bankVerified: true,
    afterStatus: "blocked",
    monthlyStatus: "blocked",
    reserveRate: 25,
    advanceCap: 950000,
    afterIssues: [
      { id: "di-reconcile", title: "Gateway total differs by ฿7,600", detail: "Five card transactions have no matching registration record.", severity: "blocking", amount: 7600, owner: "Bank · Finance Ops", due: "Today", resolved: false },
      { id: "di-dispute", title: "5 active payment disputes", detail: "The acquiring bank has not completed its chargeback review.", severity: "blocking", amount: 18700, owner: "Nina · Finance Ops", due: "24 Sep", resolved: false },
    ],
    monthlyIssues: [
      { id: "di-reconcile-monthly", title: "Gateway total differs by ฿7,600", detail: "Five card transactions have no matching registration record for the September cycle.", severity: "blocking", amount: 7600, owner: "Bank · Finance Ops", due: "Today", resolved: false },
      { id: "di-dispute-monthly", title: "5 active payment disputes", detail: "The acquiring bank has not completed its chargeback review; the monthly advance remains blocked.", severity: "blocking", amount: 18700, owner: "Nina · Finance Ops", due: "24 Sep", resolved: false },
    ],
    cycles: [
      { id: "di-jul", label: "Jul 2026", clearedSales: 340000, refunds: 9000, fees: 26900, reserve: 76025, advance: 228075, status: "paid", reference: "KBNK-310726-9910" },
      { id: "di-aug", label: "Aug 2026", clearedSales: 465000, refunds: 14000, fees: 36800, reserve: 103550, advance: 310650, status: "paid", reference: "KBNK-310826-2201" },
      { id: "di-sep", label: "Sep 2026", clearedSales: 310000, refunds: 19600, fees: 24500, reserve: 66475, advance: 199425, status: "blocked" },
    ],
  },
  {
    id: "khao-yai",
    event: "Khao Yai Night Trail",
    organizer: "Wild Path Events",
    eventDate: "5 Sep 2026",
    afterDueDate: "20 Sep 2026",
    afterDueDateISO: "2026-09-20",
    afterHoldUntil: "19 Sep 2026",
    eventState: "ended",
    registrations: { total: 456, paid: 438, pending: 0, cancelled: 8, refunded: 10, disputed: 0 },
    gross: 474000,
    refunded: 11200,
    pendingRefund: 0,
    processingFees: 9900,
    platformFee: 27140,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "BBL ···315-0",
    accountName: "Wild Path Events Partnership",
    bankVerified: true,
    afterStatus: "ready",
    monthlyStatus: "paid",
    reserveRate: 15,
    advanceCap: 400000,
    afterIssues: [],
    monthlyIssues: [],
    cycles: [
      { id: "ky-aug", label: "Aug 2026", clearedSales: 390000, refunds: 8000, fees: 31000, reserve: 52650, advance: 298350, status: "paid", reference: "BBL-310826-3381" },
    ],
  },
  {
    id: "mae-hong-son",
    event: "Mae Hong Son Ridge Run",
    organizer: "Mae Hong Son Outdoor",
    eventDate: "22 Nov 2026",
    afterDueDate: "6 Dec 2026",
    afterDueDateISO: "2026-12-06",
    afterHoldUntil: "6 Dec 2026",
    eventState: "upcoming",
    registrations: { total: 284, paid: 251, pending: 22, cancelled: 7, refunded: 4, disputed: 0 },
    gross: 301200,
    refunded: 4200,
    pendingRefund: 0,
    processingFees: 6500,
    platformFee: 17200,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "Krungthai ···730-4",
    accountName: "Mae Hong Son Outdoor Club",
    bankVerified: true,
    afterStatus: "upcoming",
    monthlyStatus: "open",
    reserveRate: 20,
    advanceCap: 260000,
    afterIssues: [],
    monthlyIssues: [],
    cycles: [{ id: "mhs-sep", label: "Sep 2026", clearedSales: 142000, refunds: 2100, fees: 11100, reserve: 25760, advance: 103040, status: "open" }],
  },
  {
    id: "phuket-jungle",
    event: "Phuket Jungle Trail",
    organizer: "Andaman Endurance",
    eventDate: "24 Aug 2026",
    afterDueDate: "7 Sep 2026",
    afterDueDateISO: "2026-09-07",
    afterHoldUntil: "7 Sep 2026",
    eventState: "ended",
    registrations: { total: 392, paid: 380, pending: 0, cancelled: 5, refunded: 7, disputed: 0 },
    gross: 405000,
    refunded: 7700,
    pendingRefund: 0,
    processingFees: 8500,
    platformFee: 23400,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "SCB ···880-1",
    accountName: "Andaman Endurance Co., Ltd.",
    bankVerified: true,
    afterStatus: "paid",
    monthlyStatus: "settled",
    reserveRate: 15,
    advanceCap: 350000,
    afterIssues: [],
    monthlyIssues: [],
    cycles: [
      { id: "pj-jul", label: "Jul 2026", clearedSales: 195000, refunds: 3000, fees: 15300, reserve: 26505, advance: 150195, status: "paid", reference: "SCB-310726-6150" },
      { id: "pj-aug", label: "Aug 2026", clearedSales: 190000, refunds: 4700, fees: 14900, reserve: 25560, advance: 144840, status: "paid", reference: "SCB-310826-7228" },
    ],
    payoutReference: "SCB-070926-1108",
  },
  {
    id: "pai-canyon",
    event: "Pai Canyon Challenge",
    organizer: "Northwest Trail Collective",
    eventDate: "30 Aug 2026",
    afterDueDate: "13 Sep 2026",
    afterDueDateISO: "2026-09-13",
    afterHoldUntil: "13 Sep 2026",
    eventState: "ended",
    registrations: { total: 338, paid: 324, pending: 0, cancelled: 6, refunded: 8, disputed: 0 },
    gross: 358000,
    refunded: 9200,
    pendingRefund: 0,
    processingFees: 7600,
    platformFee: 20500,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "KBank ···100-9",
    accountName: "Northwest Trail Collective",
    bankVerified: true,
    afterStatus: "failed",
    monthlyStatus: "ready",
    reserveRate: 20,
    advanceCap: 300000,
    afterIssues: [{ id: "pc-transfer", title: "Bank transfer was rejected", detail: "The receiving bank returned transfer code AC04. Confirm the account before retrying.", severity: "blocking", owner: "Bank · Finance Ops", due: "Today", resolved: false }],
    monthlyIssues: [],
    cycles: [{ id: "pc-aug", label: "Aug 2026", clearedSales: 315000, refunds: 7200, fees: 24800, reserve: 56600, advance: 226400, status: "ready" }],
    failedReason: "Receiving account closed (AC04)",
  },
  {
    id: "krabi-coast",
    event: "Krabi Coast Ultra",
    organizer: "Andaman Endurance",
    eventDate: "15 Nov 2026",
    afterDueDate: "Refund review 30 Sep",
    afterDueDateISO: "2026-09-30",
    afterHoldUntil: "Pending refund completion",
    eventState: "cancelled",
    registrations: { total: 517, paid: 488, pending: 0, cancelled: 29, refunded: 214, disputed: 2 },
    gross: 512000,
    refunded: 228000,
    pendingRefund: 42000,
    processingFees: 10800,
    platformFee: 12000,
    serviceFee: 0,
    adjustment: -3500,
    reconciliationDifference: 0,
    bank: "SCB ···880-1",
    accountName: "Andaman Endurance Co., Ltd.",
    bankVerified: true,
    afterStatus: "blocked",
    monthlyStatus: "recovery",
    reserveRate: 25,
    advanceCap: 380000,
    afterIssues: [
      { id: "kc-cancel-refunds", title: "Cancelled event refund reconciliation", detail: "Confirm attendee refunds, disputes, and the remaining organizer balance before releasing any settlement.", severity: "blocking", amount: 42000, owner: "Nina · Finance Ops", due: "30 Sep", resolved: false },
    ],
    monthlyIssues: [
      { id: "kc-cancel-recovery", title: "Cancelled event requires advance recovery", detail: "Monthly advances exceed the revised organizer entitlement after mass refunds.", severity: "blocking", amount: 75300, owner: "Mek · Finance Lead", due: "30 Sep", resolved: false },
    ],
    cycles: [
      { id: "kc-jul", label: "Jul 2026", clearedSales: 270000, refunds: 6000, fees: 21000, reserve: 60750, advance: 182250, status: "paid", reference: "SCB-310726-3077" },
      { id: "kc-aug", label: "Aug 2026", clearedSales: 170000, refunds: 12000, fees: 13000, reserve: 36250, advance: 108750, status: "paid", reference: "SCB-310826-4098" },
    ],
  },
];

export const finalNetPayout = (event: PayoutDemoEvent) =>
  event.gross - event.refunded - event.pendingRefund - event.processingFees - event.platformFee - event.serviceFee + event.adjustment;

export const afterEventDeductions = (event: PayoutDemoEvent) =>
  event.refunded + event.pendingRefund + event.processingFees + event.platformFee + event.serviceFee - event.adjustment;

export const totalAdvanced = (event: PayoutDemoEvent) =>
  event.cycles.filter((cycle) => cycle.status === "paid").reduce((sum, cycle) => sum + cycle.advance, 0);

export const totalReserve = (event: PayoutDemoEvent) =>
  event.cycles.reduce((sum, cycle) => sum + cycle.reserve, 0);

export const finalTrueUpBalance = (event: PayoutDemoEvent) =>
  finalNetPayout(event) - totalAdvanced(event);

export const monthlyCycleAmounts = (cycle: MonthlyCycle, reserveRate: number) => {
  const available = cycle.clearedSales - cycle.refunds - cycle.fees;
  const reserve = Math.round(available * (reserveRate / 100));
  return { reserve, advance: available - reserve };
};

const DEMO_TODAY = new Date("2026-09-21T00:00:00Z");

export const payoutIssues = (event: PayoutDemoEvent, mode: "after-event" | "monthly") =>
  mode === "after-event" ? event.afterIssues : event.monthlyIssues;

export const overdueDays = (event: PayoutDemoEvent) => {
  if (!event.afterDueDateISO || event.afterStatus === "paid" || event.afterStatus === "upcoming" || event.afterStatus === "hold") return 0;
  const due = new Date(`${event.afterDueDateISO}T00:00:00Z`);
  return Math.max(0, Math.floor((DEMO_TODAY.getTime() - due.getTime()) / 86_400_000));
};
