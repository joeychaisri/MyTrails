export type AfterEventStatus = "upcoming" | "hold" | "blocked" | "review" | "approval" | "returned" | "ready" | "paid" | "failed";
export type MonthlyCycleStatus = "open" | "blocked" | "review" | "approval" | "returned" | "ready" | "failed" | "paid";
export type MonthlyPayoutStatus = "open" | "blocked" | "review" | "approval" | "ready" | "paid" | "true-up" | "true-up-approval" | "true-up-returned" | "true-up-ready" | "true-up-failed" | "settled" | "recovery" | "recovery-open" | "recovery-partial" | "recovered";
export type PayoutDemoActor = "operator" | "approver";

export interface PayoutActivity {
  id: string;
  title: string;
  detail: string;
  actor: string;
  at: string;
  tone?: "default" | "success" | "warning" | "destructive";
}

export interface AfterEventSnapshot {
  id: string;
  amount: number;
  gross: number;
  deductions: number;
  bank: string;
  submittedAt: string;
  submittedBy: string;
}

export interface MonthlyPayoutSnapshot {
  id: string;
  amount: number;
  clearedSales: number;
  refunds: number;
  fees: number;
  reserve: number;
  previousAdvances: number;
  bank: string;
  submittedAt: string;
  submittedBy: string;
}

export interface PayoutIssue {
  id: string;
  title: string;
  detail: string;
  severity: "blocking" | "warning" | "info";
  scope?: "Jul 2026" | "Aug 2026" | "Sep 2026" | "Final settlement";
  amount?: number;
  owner: string;
  due: string;
  resolved: boolean;
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  evidenceName?: string;
}

export interface MonthlyCycle {
  id: string;
  label: string;
  clearedSales: number;
  refunds: number;
  fees: number;
  reserve: number;
  advance: number;
  status: MonthlyCycleStatus;
  dueDate?: string;
  reference?: string;
  snapshot?: MonthlyPayoutSnapshot;
  returnReason?: string;
  approvedAt?: string;
  transferProof?: string;
  transferDate?: string;
  failedReason?: string;
  activity?: PayoutActivity[];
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
  afterSnapshot?: AfterEventSnapshot;
  afterReturnReason?: string;
  afterApprovedAt?: string;
  afterTransferProof?: string;
  afterTransferDate?: string;
  organizerNotifiedAt?: string;
  afterActivity?: PayoutActivity[];
  monthlyFinalSnapshot?: MonthlyPayoutSnapshot;
  monthlyReturnReason?: string;
  monthlyApprovedAt?: string;
  monthlyFinalReference?: string;
  monthlyTransferProof?: string;
  monthlyTransferDate?: string;
  monthlyOrganizerNotifiedAt?: string;
  monthlyActivity?: PayoutActivity[];
  recoveryPlan?: string;
  recoveryRecoveredAmount?: number;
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
      { id: "sm-refund-monthly", title: "3 refunds still processing", detail: "Refunds remain inside the gateway SLA and are already included in the final true-up exposure.", severity: "warning", scope: "Final settlement", amount: 4500, owner: "Nina · Finance Ops", due: "23 Sep", resolved: false },
    ],
    cycles: [
      { id: "sm-jul", label: "Jul 2026", clearedSales: 180000, refunds: 2000, fees: 14500, reserve: 32700, advance: 130800, status: "paid", reference: "SCB-310726-0812" },
      { id: "sm-aug", label: "Aug 2026", clearedSales: 320000, refunds: 6000, fees: 25120, reserve: 57776, advance: 231104, status: "paid", reference: "SCB-310826-1024" },
      { id: "sm-sep", label: "Sep 2026", clearedSales: 245000, refunds: 7300, fees: 19788, reserve: 43582, advance: 174330, status: "paid", dueDate: "30 Sep 2026", reference: "SCB-190926-1842", snapshot: { id: "ADV-SM-SEP-01", amount: 174330, clearedSales: 245000, refunds: 7300, fees: 19788, reserve: 43582, previousAdvances: 361904, bank: "SCB ···441-2", submittedAt: "18 Sep 2026, 09:10", submittedBy: "Nina · Finance Operator" }, approvedAt: "18 Sep 2026, 14:06", transferProof: "SCB-advance-sep.pdf", transferDate: "19 Sep 2026, 18:42", activity: [{ id: "sm-sep-paid", title: "Monthly advance transferred", detail: "SCB-190926-1842 confirmed with bank evidence.", actor: "Nina · Finance Operator", at: "19 Sep 2026, 18:42", tone: "success" }] },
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
      { id: "cd-sep", label: "Sep 2026", clearedSales: 265000, refunds: 3500, fees: 20900, reserve: 48120, advance: 192480, status: "ready", dueDate: "30 Sep 2026", snapshot: { id: "ADV-CD-SEP-01", amount: 192480, clearedSales: 265000, refunds: 3500, fees: 20900, reserve: 48120, previousAdvances: 153200, bank: "SCB ···441-2", submittedAt: "21 Sep 2026, 08:45", submittedBy: "Nina · Finance Operator" }, approvedAt: "21 Sep 2026, 11:18", activity: [{ id: "cd-sep-approved", title: "Monthly advance approved", detail: "ADV-CD-SEP-01 approved for transfer.", actor: "Mek · Finance Lead", at: "21 Sep 2026, 11:18", tone: "success" }] },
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
      { id: "di-reconcile-monthly", title: "Gateway total differs by ฿7,600", detail: "Five card transactions have no matching registration record for the September cycle.", severity: "blocking", scope: "Sep 2026", amount: 7600, owner: "Bank · Finance Ops", due: "Today", resolved: false },
      { id: "di-dispute-monthly", title: "5 active payment disputes", detail: "The acquiring bank has not completed its chargeback review; the monthly advance remains blocked.", severity: "blocking", scope: "Sep 2026", amount: 18700, owner: "Nina · Finance Ops", due: "24 Sep", resolved: false },
    ],
    cycles: [
      { id: "di-jul", label: "Jul 2026", clearedSales: 340000, refunds: 9000, fees: 26900, reserve: 76025, advance: 228075, status: "paid", reference: "KBNK-310726-9910" },
      { id: "di-aug", label: "Aug 2026", clearedSales: 465000, refunds: 14000, fees: 36800, reserve: 103550, advance: 310650, status: "paid", reference: "KBNK-310826-2201" },
      { id: "di-sep", label: "Sep 2026", clearedSales: 310000, refunds: 19600, fees: 24500, reserve: 66475, advance: 199425, status: "blocked", dueDate: "30 Sep 2026" },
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
    afterSnapshot: { id: "SET-KY-2026-01", amount: 424260, gross: 474000, deductions: 49740, bank: "BBL ···315-0", submittedAt: "20 Sep 2026, 10:16", submittedBy: "Nina · Finance Operator" },
    afterApprovedAt: "20 Sep 2026, 15:42",
    afterActivity: [
      { id: "ky-approved", title: "Final payout approved", detail: "Settlement snapshot SET-KY-2026-01 approved for transfer.", actor: "Mek · Finance Lead", at: "20 Sep 2026, 15:42", tone: "success" },
      { id: "ky-submitted", title: "Submitted for approval", detail: "Calculation snapshot locked at ฿424,260.", actor: "Nina · Finance Operator", at: "20 Sep 2026, 10:16" },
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
    cycles: [{ id: "mhs-sep", label: "Sep 2026", clearedSales: 142000, refunds: 2100, fees: 11100, reserve: 25760, advance: 103040, status: "open", dueDate: "30 Sep 2026" }],
  },
  {
    id: "huai-nam-dang",
    event: "Huai Nam Dang Trail Challenge",
    organizer: "Northern Peaks Club",
    eventDate: "6 Sep 2026",
    afterDueDate: "22 Sep 2026",
    afterDueDateISO: "2026-09-22",
    afterHoldUntil: "20 Sep 2026",
    eventState: "ended",
    registrations: { total: 524, paid: 501, pending: 0, cancelled: 11, refunded: 12, disputed: 0 },
    gross: 589000,
    refunded: 12200,
    pendingRefund: 0,
    processingFees: 12400,
    platformFee: 34300,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "KBank ···092-8",
    accountName: "Northern Peaks Sports Co., Ltd.",
    bankVerified: true,
    afterStatus: "review",
    monthlyStatus: "paid",
    reserveRate: 20,
    advanceCap: 500000,
    afterIssues: [],
    monthlyIssues: [],
    cycles: [
      { id: "hn-aug", label: "Aug 2026", clearedSales: 420000, refunds: 9000, fees: 33000, reserve: 75600, advance: 302400, status: "paid", reference: "KBNK-310826-5421" },
      { id: "hn-sep", label: "Sep 2026", clearedSales: 100000, refunds: 3200, fees: 7800, reserve: 17800, advance: 71200, status: "review", dueDate: "30 Sep 2026", activity: [{ id: "hn-sep-closed", title: "September cycle closed", detail: "Cleared gateway transactions were frozen for finance review.", actor: "System", at: "21 Sep 2026, 00:05", tone: "success" }] },
    ],
    afterActivity: [
      { id: "hn-hold", title: "Refund hold completed", detail: "The 14-day protection period ended with no new blocking refunds.", actor: "System", at: "20 Sep 2026, 00:01", tone: "success" },
    ],
  },
  {
    id: "doi-tung",
    event: "Doi Tung Sky Race",
    organizer: "Highland Race Works",
    eventDate: "7 Sep 2026",
    afterDueDate: "22 Sep 2026",
    afterDueDateISO: "2026-09-22",
    afterHoldUntil: "21 Sep 2026",
    eventState: "ended",
    registrations: { total: 668, paid: 641, pending: 0, cancelled: 13, refunded: 14, disputed: 0 },
    gross: 735000,
    refunded: 17600,
    pendingRefund: 0,
    processingFees: 15600,
    platformFee: 43100,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "Krungthai ···817-6",
    accountName: "Highland Race Works Co., Ltd.",
    bankVerified: true,
    afterStatus: "approval",
    monthlyStatus: "paid",
    reserveRate: 20,
    advanceCap: 650000,
    afterIssues: [],
    monthlyIssues: [],
    cycles: [
      { id: "dt-aug", label: "Aug 2026", clearedSales: 510000, refunds: 11000, fees: 40200, reserve: 91760, advance: 367040, status: "paid", reference: "KTB-310826-4470" },
      { id: "dt-sep", label: "Sep 2026", clearedSales: 160000, refunds: 4200, fees: 12600, reserve: 28640, advance: 114560, status: "approval", dueDate: "30 Sep 2026", snapshot: { id: "ADV-DT-SEP-01", amount: 114560, clearedSales: 160000, refunds: 4200, fees: 12600, reserve: 28640, previousAdvances: 367040, bank: "Krungthai ···817-6", submittedAt: "21 Sep 2026, 09:32", submittedBy: "Nina · Finance Operator" }, activity: [{ id: "dt-sep-submitted", title: "Monthly advance submitted", detail: "ADV-DT-SEP-01 locked at ฿114,560.", actor: "Nina · Finance Operator", at: "21 Sep 2026, 09:32" }] },
    ],
    afterSnapshot: { id: "SET-DT-2026-01", amount: 657200, gross: 735000, deductions: 77800, bank: "Krungthai ···817-6", submittedAt: "21 Sep 2026, 09:20", submittedBy: "Nina · Finance Operator" },
    afterActivity: [
      { id: "dt-submitted", title: "Submitted for approval", detail: "Calculation snapshot SET-DT-2026-01 locked at ฿657,200.", actor: "Nina · Finance Operator", at: "21 Sep 2026, 09:20" },
    ],
  },
  {
    id: "kanchanaburi-river",
    event: "Kanchanaburi River Trail",
    organizer: "Wild Path Events",
    eventDate: "8 Sep 2026",
    afterDueDate: "23 Sep 2026",
    afterDueDateISO: "2026-09-23",
    afterHoldUntil: "22 Sep 2026",
    eventState: "ended",
    registrations: { total: 418, paid: 402, pending: 0, cancelled: 7, refunded: 9, disputed: 0 },
    gross: 426000,
    refunded: 9700,
    pendingRefund: 0,
    processingFees: 8900,
    platformFee: 24700,
    serviceFee: 1500,
    adjustment: 0,
    reconciliationDifference: 0,
    bank: "BBL ···315-0",
    accountName: "Wild Path Events Partnership",
    bankVerified: true,
    afterStatus: "returned",
    monthlyStatus: "paid",
    reserveRate: 15,
    advanceCap: 380000,
    afterIssues: [],
    monthlyIssues: [],
    cycles: [
      { id: "kr-aug", label: "Aug 2026", clearedSales: 330000, refunds: 7200, fees: 26100, reserve: 44505, advance: 252195, status: "paid", reference: "BBL-310826-7714" },
      { id: "kr-sep", label: "Sep 2026", clearedSales: 78000, refunds: 2000, fees: 6100, reserve: 10485, advance: 59415, status: "returned", dueDate: "30 Sep 2026", snapshot: { id: "ADV-KR-SEP-01", amount: 59415, clearedSales: 78000, refunds: 2000, fees: 6100, reserve: 10485, previousAdvances: 252195, bank: "BBL ···315-0", submittedAt: "21 Sep 2026, 08:52", submittedBy: "Nina · Finance Operator" }, returnReason: "Attach the reserve exception note before resubmitting this advance.", activity: [{ id: "kr-sep-returned", title: "Monthly advance sent back", detail: "Reserve exception note was missing from the approval packet.", actor: "Mek · Finance Lead", at: "21 Sep 2026, 10:40", tone: "warning" }] },
    ],
    afterSnapshot: { id: "SET-KR-2026-01", amount: 381200, gross: 426000, deductions: 44800, bank: "BBL ···315-0", submittedAt: "21 Sep 2026, 08:40", submittedBy: "Nina · Finance Operator" },
    afterReturnReason: "Attach the gateway reconciliation export and confirm the adjustment is zero before resubmitting.",
    afterActivity: [
      { id: "kr-returned", title: "Sent back to preparer", detail: "Gateway evidence is missing from the approval packet.", actor: "Mek · Finance Lead", at: "21 Sep 2026, 11:05", tone: "warning" },
      { id: "kr-submitted", title: "Submitted for approval", detail: "Calculation snapshot SET-KR-2026-01 locked at ฿381,200.", actor: "Nina · Finance Operator", at: "21 Sep 2026, 08:40" },
    ],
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
    afterSnapshot: { id: "SET-PJ-2026-01", amount: 363900, gross: 405000, deductions: 41100, bank: "SCB ···880-1", submittedAt: "6 Sep 2026, 10:04", submittedBy: "Nina · Finance Operator" },
    afterApprovedAt: "6 Sep 2026, 14:18",
    afterTransferProof: "SCB-transfer-070926.pdf",
    afterTransferDate: "7 Sep 2026, 11:08",
    organizerNotifiedAt: "7 Sep 2026, 11:10",
    afterActivity: [
      { id: "pj-notified", title: "Organizer notified", detail: "Receipt and final settlement statement delivered.", actor: "System", at: "7 Sep 2026, 11:10", tone: "success" },
      { id: "pj-paid", title: "Transfer confirmed", detail: "SCB reference SCB-070926-1108 recorded with evidence.", actor: "Nina · Finance Operator", at: "7 Sep 2026, 11:08", tone: "success" },
      { id: "pj-approved", title: "Final payout approved", detail: "Settlement snapshot SET-PJ-2026-01 approved.", actor: "Mek · Finance Lead", at: "6 Sep 2026, 14:18" },
    ],
    monthlyFinalSnapshot: { id: "TRUE-PJ-2026-01", amount: 68865, clearedSales: 405000, refunds: 7700, fees: 33400, reserve: 52065, previousAdvances: 295035, bank: "SCB ···880-1", submittedAt: "6 Sep 2026, 09:32", submittedBy: "Nina · Finance Operator" },
    monthlyApprovedAt: "6 Sep 2026, 13:55",
    monthlyFinalReference: "SCB-070926-FINAL",
    monthlyTransferProof: "SCB-final-true-up.pdf",
    monthlyTransferDate: "7 Sep 2026, 10:48",
    monthlyOrganizerNotifiedAt: "7 Sep 2026, 10:50",
    monthlyActivity: [
      { id: "pj-final-paid", title: "Final true-up transferred", detail: "The remaining ฿68,865 was paid after reconciling both monthly advances.", actor: "Nina · Finance Operator", at: "7 Sep 2026, 10:48", tone: "success" },
      { id: "pj-final-approved", title: "Final true-up approved", detail: "TRUE-PJ-2026-01 approved by Finance Lead.", actor: "Mek · Finance Lead", at: "6 Sep 2026, 13:55", tone: "success" },
    ],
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
    bankVerified: false,
    afterStatus: "failed",
    monthlyStatus: "ready",
    reserveRate: 20,
    advanceCap: 300000,
    afterIssues: [{ id: "pc-transfer", title: "Bank transfer was rejected", detail: "The receiving bank returned transfer code AC04. Confirm the account before retrying.", severity: "blocking", owner: "Bank · Finance Ops", due: "Today", resolved: false }],
    monthlyIssues: [{ id: "pc-transfer-monthly", title: "September advance transfer was rejected", detail: "The receiving bank returned AC04. Verify the replacement account before retrying this monthly advance.", severity: "blocking", scope: "Sep 2026", owner: "Bank · Finance Ops", due: "Today", resolved: false }],
    cycles: [
      { id: "pc-aug", label: "Aug 2026", clearedSales: 315000, refunds: 7200, fees: 24800, reserve: 56600, advance: 226400, status: "paid", reference: "KBNK-310826-2810" },
      { id: "pc-sep", label: "Sep 2026", clearedSales: 43000, refunds: 2000, fees: 3400, reserve: 7520, advance: 30080, status: "failed", dueDate: "30 Sep 2026", snapshot: { id: "ADV-PC-SEP-01", amount: 30080, clearedSales: 43000, refunds: 2000, fees: 3400, reserve: 7520, previousAdvances: 226400, bank: "KBank ···100-9", submittedAt: "20 Sep 2026, 09:18", submittedBy: "Nina · Finance Operator" }, approvedAt: "20 Sep 2026, 13:02", failedReason: "Receiving account closed (AC04)", activity: [{ id: "pc-sep-failed", title: "Monthly transfer rejected", detail: "The receiving bank returned AC04: account closed.", actor: "Bank", at: "21 Sep 2026, 10:22", tone: "destructive" }] },
    ],
    failedReason: "Receiving account closed (AC04)",
    afterSnapshot: { id: "SET-PC-2026-01", amount: 319200, gross: 358000, deductions: 38800, bank: "KBank ···100-9", submittedAt: "12 Sep 2026, 09:14", submittedBy: "Nina · Finance Operator" },
    afterApprovedAt: "12 Sep 2026, 13:30",
    afterActivity: [
      { id: "pc-failed", title: "Bank transfer rejected", detail: "The receiving bank returned AC04: account closed.", actor: "Bank", at: "13 Sep 2026, 10:22", tone: "destructive" },
      { id: "pc-approved", title: "Final payout approved", detail: "Settlement snapshot SET-PC-2026-01 approved.", actor: "Mek · Finance Lead", at: "12 Sep 2026, 13:30" },
    ],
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
      { id: "kc-cancel-recovery", title: "Cancelled event requires advance recovery", detail: "Monthly advances exceed the revised organizer entitlement after mass refunds.", severity: "blocking", scope: "Final settlement", amount: 75300, owner: "Mek · Finance Lead", due: "30 Sep", resolved: false },
    ],
    cycles: [
      { id: "kc-jul", label: "Jul 2026", clearedSales: 270000, refunds: 6000, fees: 21000, reserve: 60750, advance: 182250, status: "paid", reference: "SCB-310726-3077" },
      { id: "kc-aug", label: "Aug 2026", clearedSales: 170000, refunds: 12000, fees: 13000, reserve: 36250, advance: 108750, status: "paid", reference: "SCB-310826-4098" },
    ],
    recoveryPlan: "Recover ฿25,100 per month over three installments; suspend future payouts until the balance is cleared.",
    recoveryRecoveredAmount: 0,
    monthlyActivity: [
      { id: "kc-recovery-required", title: "Recovery required", detail: "Final entitlement is ฿75,300 below advances already paid.", actor: "System", at: "21 Sep 2026, 07:00", tone: "destructive" },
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
