// Unified lifecycle for an event across the organizer, admin and runner sides.
// draft → pending_review → (admin approves) ─┬→ live       (publish ASAP)
//                                            └→ scheduled → live (at publishAt)
// pending_review → (admin) → rejected (with reason, organizer revises & resubmits)
// Editing an approved (scheduled/live) event sends it back to pending_review.
export type EventStatus =
  | 'draft'
  | 'pending_review'
  | 'rejected'
  | 'scheduled'
  | 'live';

// Where an event's registration money sits in the payout lifecycle.
// held    — event still running / within refund-hold window, money in escrow
// payable — event finished + hold window passed, ready to transfer to organizer
// paid    — platform has transferred the net payout to the organizer
export type PayoutStatus = 'held' | 'payable' | 'paid';

export interface Event {
  id: string;
  title: string;
  titleTh: string;
  coverImage: string;
  date: string;
  endDate: string;
  province: string;
  status: EventStatus;
  // Owner of the event (maps to an AdminOrganizer). Lets the organizer dashboard
  // scope to "my events" and the admin queue attribute a submission.
  organizerId: string;
  organizerName: string;
  submittedDate?: string;
  // Set when admin rejects a submission; shown back to the organizer.
  rejectionReason?: string;
  // Publishing: organizer chooses go-live timing at creation. On admin approval,
  // 'asap' → live immediately; 'scheduled' → scheduled until publishAt, then auto-live.
  publishMode?: 'asap' | 'scheduled';
  publishAt?: string;
  // Admin can override either platform charge (THB) for this event at review;
  // unset means the event follows the platform-wide setting.
  eventCommissionOverride?: number;
  serviceFeeOverride?: number;
  // Per-runner fee tiers for this event only (admin sets it at review). Unset = platform tiers.
  feeTiersOverride?: { id: string; fromRunner: number; perHead: number }[];
  sold: number;
  capacity: number;
  revenue: number;
  // Platform economics / payout (mock). Optional so existing literals stay valid;
  // the store fills sensible defaults (grossSales ← revenue, rate ← platform default).
  grossSales?: number;
  refundedAmount?: number;
  payoutStatus?: PayoutStatus;
  payoutDate?: string;
  categories: Category[];
  description: string;
  descriptionTh: string;
  latitude: string;
  longitude: string;
  socialLinks: {
    facebook?: string;
    instagram?: string;
    website?: string;
  };
}

export interface Category {
  id: string;
  name: string;
  nameTh: string;
  raceDate: string;
  startTime: string;
  startLocationName: string;
  startLat: number;
  startLng: number;
  distance: number;
  elevation: number;
  elevationLoss: number;
  terrainType: string;
  itra: number;
  utmbIndex: number;
  cutoffTime: string;
  cutoffHours: number;
  tickets: Ticket[];
}

export interface Ticket {
  id: string;
  name: string;
  price: number;
  quantity: number;
  sold: number;
  // Sales window (datetime-local). When one tier's salesEnd passes, the next
  // (usually pricier) tier takes over. Optional so existing literals stay valid.
  salesStart?: string;
  salesEnd?: string;
}

export type OrderStatus =
  | 'submitted'
  | 'complete_stripe_wait_receipt' | 'complete_wait_receipt' | 'complete_receipt_issued'
  | 'complete_name_change_new' | 'name_change_receipt_issued'
  | 'complete_stripe_wait_trc' | 'complete_wait_trc' | 'complete_trc_issued'
  | 'complete_sponsor' | 'complete_vip'
  | 'issue_cash' | 'pending_cash'
  | 'refunded' | 'refunded_receipt_issued'
  | 'complete_wns' | 'complete_wns_receipt'
  | 'complete_wait_crn' | 'complete_crn_issued'
  | 'issue_refund' | 'pending_refund' | 'edit_trc'
  // Registration-flow statuses (orders derived from store registrations).
  // Named so the existing ORDER_FILTER buckets catch them without changes:
  // "pending_slip" contains "pending", "issue_payment_failed" starts with "issue_".
  | 'pending_slip' | 'issue_payment_failed' | 'expired' | 'cancelled';

export type PaymentMethod = 'Stripe' | 'Cash' | 'VIP' | 'Sponsor' | 'PromptPay';

export interface OrderLogEntry {
  timestamp: string;
  type: 'registration' | 'payment' | 'status_change' | 'refund_request'
       | 'distance_change' | 'document_issued' | 'slip_uploaded' | 'note';
  description: string;
  amount?: number;
  actor?: string;
}

export interface OrderSlip {
  uploaded: boolean;
  ts: string;
  bank: string;
  ref: string;
  declaredAmt: number;
}

export interface Order {
  id: string;
  buyerName: string;
  buyerEmail: string;
  amount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  timestamp: string;
  ticketType: string;
  category: string;
  note: string;
  slipUrl?: string;
  slip?: OrderSlip;
  log: OrderLogEntry[];
  // Set only on rows derived from store registrations (useOrders) — marks the
  // row as live data so the hub can re-sync it when the store changes.
  registrationId?: string;
  /** Service fees set at checkout (live registrations only; sample rows have none). */
  fees?: RegistrationFees;
  // Money cases the organizer opened on this order (prototype state, kept with the order).
  refund?: RefundCase;
  distanceChange?: DistanceChangeCase;
}

// Refunds never start on the website: the runner contacts us, the organizer approves the
// amount and enters the runner's bank account, and finance pays it back.
export type RefundCaseStatus = 'approved' | 'refunded' | 'cancelled';
export interface RefundCase {
  status: RefundCaseStatus;
  /** % of the ticket price the organizer approved. */
  percent: number;
  /** THB going back to the runner: (ticket price − processingFee) × percent. Service fees are not returned. */
  amount: number;
  /** THB kept from the ticket price in the 100% period. */
  processingFee?: number;
  /** Day the runner contacted us; decides the policy percentage. */
  contactedOn?: string;
  reason: string;
  approvedAt: string;
  /** Bank account the runner gave when they contacted us. */
  payTo: { bank: string; accountNumber: string; accountName: string };
  /** True when this order's money had already been transferred to the organizer. */
  afterPayout: boolean;
  /** Payout round (YYYY-MM-DD) the refund is deducted from. */
  deductFromRound?: string;
  /** Order status before the refund was opened — restored if the request is cancelled. */
  previousStatus?: OrderStatus;
}

// Distance change is a money action, separate from editing runner details: the organizer
// picks the new distance, the runner is emailed how to pay the difference, and the distance
// switches only once that payment is recorded. Runners cannot start or pay this on the website.
export type DistanceChangeStatus = 'awaiting_payment' | 'cancelled' | 'completed';
export interface DistanceChangeCase {
  status: DistanceChangeStatus;
  from: string;
  to: string;
  fromPrice: number;
  toPrice: number;
  /** toPrice − fromPrice. Positive = runner pays more. */
  difference: number;
  createdAt: string;
  /** Administrative fee for the period the runner contacted us in. */
  fee?: number;
  /** Positive: the runner pays this. Negative: the runner gets this back. Older saved cases have none. */
  net?: number;
  contactedOn?: string;
  /** Date given to the runner in the payment email. */
  payBy?: string;
  /** Set when the runner gets money back; finance pays it like any refund. */
  refund?: Pick<RefundCase, 'payTo' | 'afterPayout' | 'deductFromRound'> & { status: 'approved' | 'refunded' };
  /** Changes already completed on this order before this one, oldest first. */
  earlier?: DistanceChangeCase[];
}

// Lifecycle of a runner registration (order + participant in one record).
// pending_payment ─(card ok)→ confirmed
//                 ─(promptpay slip)→ awaiting_verification ─(organizer approves)→ confirmed
//                                                          ─(organizer rejects)→ cancelled
// pending_payment past expiresAt → expired (capacity hold released)
// payment declined → payment_failed · confirmed → refunded (cancel with refund %)
export type RegistrationStatus =
  | 'pending_payment'
  | 'awaiting_verification'
  | 'confirmed'
  | 'payment_failed'
  | 'expired'
  | 'cancelled'
  | 'refunded';

// Everything the registration form collects about the runner. Thai-name fields
// are optional (foreign runners); pdpaConsentAt records when consent was ticked.
export interface RunnerInfo {
  firstName: string;
  lastName: string;
  firstNameTh?: string;
  lastNameTh?: string;
  dob: string;
  gender: 'male' | 'female' | 'other';
  nationality: string;
  idNumber: string;
  phone: string;
  email: string;
  emergencyName: string;
  emergencyPhone: string;
  bloodGroup: 'A' | 'B' | 'AB' | 'O' | 'unknown';
  medicalConditions?: string;
  shirtSize: 'XS' | 'S' | 'M' | 'L' | 'XL' | '2XL';
  pdpaConsentAt: string;
}

// A runner's registration for one ticket of one event. While pending_payment it
// holds a seat until expiresAt; once confirmed it is counted in ticket/event sold.
/** Service fees fixed when the seat was taken, in THB, and who pays them. */
export interface RegistrationFees { system: number; processing: number; payer: 'runner' | 'organizer' }

export interface Registration {
  id: string;
  code: string; // MT-XXXXXX — the runner's lookup/confirmation code
  eventId: string;
  categoryId: string;
  ticketId: string;
  /** Ticket price — what the organizer sells. Fees are on top, see `fees`. */
  amount: number;
  fees?: RegistrationFees;
  status: RegistrationStatus;
  createdAt: string;
  expiresAt?: string;
  paymentMethod?: 'card' | 'promptpay';
  slipDataUrl?: string;
  runner: RunnerInfo;
}

export interface Participant {
  id: string;
  bibNo: string;
  name: string;
  email: string;
  phone: string;
  distance: string;
  gender: 'M' | 'F';
  shirtSize: 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';
  nationality: string;
  age: number;
  bloodType: 'A' | 'B' | 'AB' | 'O' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'unknown';
  medicalConditions: string;
  emergencyContact: string;
  club: string;
  itraId: string;
  // Present only on rows derived from store registrations (useParticipants).
  // registrationCode doubles as the "derived row" marker (also used by CSV export).
  registrationCode?: string;
  dob?: string;
  idNumber?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  genderDetail?: 'male' | 'female' | 'other';
  category?: string;
  ticket?: string;
}

export interface DiscountCodeUsage {
  name: string;
  email: string;
  usedAt: string;
  orderId: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  discount: number;
  type: 'percentage' | 'fixed';
  usageLimit: number;
  used: number;
  validUntil: string;
  isActive: boolean;
  categories: string[];
  usages: DiscountCodeUsage[];
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  avatar: string;
}

export interface PaymentInfo {
  accountName: string;
  bank: string;
  accountNumber: string;
}

// Factory for a fully-populated race category, so mock events can be authored
// compactly without ever producing an empty/impossible category. Callers pass
// the identifying bits; everything else gets a sensible default they can override.
export function makeCategory(
  over: Partial<Category> & { id: string; name: string; distance: number }
): Category {
  return {
    nameTh: over.name,
    raceDate: "",
    startTime: "06:00",
    startLocationName: "Race Village",
    startLat: 0,
    startLng: 0,
    elevation: 1500,
    elevationLoss: 1400,
    terrainType: "Mountain Trail",
    itra: 3,
    utmbIndex: 2,
    cutoffTime: "18:00",
    cutoffHours: 12,
    tickets: [
      { id: `${over.id}-t1`, name: "Early Bird", price: 1500, quantity: 150, sold: 0 },
      { id: `${over.id}-t2`, name: "Regular", price: 1800, quantity: 200, sold: 0 },
    ],
    ...over,
  };
}

// Event capacity IS the total number of tickets offered across every category.
// Deriving it here guarantees "capacity" and "seats offered" can never disagree
// (and matches how the wizard builds capacity from ticket quantities on submit).
export function withDerivedCapacity(e: Event): Event {
  const seats = e.categories.reduce((s, c) => s + c.tickets.reduce((a, t) => a + t.quantity, 0), 0);
  return seats > 0 ? { ...e, capacity: seats } : e;
}

export const mockProfile: UserProfile = {
  name: "Trail Events Co.",
  email: "organizer@trailevents.co.th",
  phone: "+66 89 123 4567",
  avatar: "",
};

export const mockPaymentInfo: PaymentInfo = {
  accountName: "บริษัท เทรล อีเว้นท์ จำกัด",
  bank: "kbank",
  accountNumber: "123-4-56789-0",
};

/** The Pong Yaeng Trail event: linked from its landing page, so the id is part of a public URL. */
export const PYT_EVENT_ID = "pong-yaeng-trail-2026";

const rawMockEvents: Event[] = [
  {
    id: "1",
    title: "Doi Inthanon Trail Challenge",
    titleTh: "ดอยอินทนนท์เทรลชาเลนจ์",
    coverImage: "/covers/doi-inthanon.jpg",
    date: "2027-05-01",
    endDate: "2027-05-02",
    province: "Chiang Mai",
    status: "live",
    organizerId: "org1",
    organizerName: "Trail Events Co.",
    submittedDate: "2026-03-20",
    sold: 423,
    capacity: 600,
    revenue: 847500,
    grossSales: 847500,
    refundedAmount: 12000,
    payoutStatus: "payable",
    description: "Experience Thailand's highest peak with breathtaking views and challenging terrain. This iconic race takes you through ancient cloud forests, past waterfalls, and to the summit at 2,565 meters.",
    descriptionTh: "สัมผัสประสบการณ์ยอดเขาสูงสุดของประเทศไทย พร้อมวิวที่สวยงามและเส้นทางที่ท้าทาย",
    latitude: "18.5881",
    longitude: "98.4864",
    socialLinks: {
      facebook: "https://facebook.com/doiinthanon",
      instagram: "https://instagram.com/doiinthanon",
    },
    categories: [
      {
        id: "1a",
        name: "100K Ultra",
        nameTh: "100K อัลตร้า",
        raceDate: "2027-05-01",
        startTime: "04:00",
        startLocationName: "Doi Inthanon National Park HQ",
        startLat: 18.5881,
        startLng: 98.4864,
        distance: 100,
        elevation: 5200,
        elevationLoss: 5100,
        terrainType: "Mountain Trail",
        itra: 8,
        utmbIndex: 6,
        cutoffTime: "04:00",
        cutoffHours: 24,
        tickets: [
          { id: "t1", name: "Early Bird", price: 2500, quantity: 100, sold: 100 },
          { id: "t2", name: "Regular", price: 3000, quantity: 150, sold: 89 },
          { id: "t3", name: "Late Registration", price: 3500, quantity: 50, sold: 12 },
        ],
      },
      {
        id: "1b",
        name: "50K Trail",
        nameTh: "50K เทรล",
        raceDate: "2027-05-01",
        startTime: "05:00",
        startLocationName: "Doi Inthanon National Park HQ",
        startLat: 18.5881,
        startLng: 98.4864,
        distance: 50,
        elevation: 2600,
        elevationLoss: 2500,
        terrainType: "Mountain Trail",
        itra: 4,
        utmbIndex: 3,
        cutoffTime: "17:00",
        cutoffHours: 12,
        tickets: [
          { id: "t4", name: "Early Bird", price: 1500, quantity: 100, sold: 100 },
          { id: "t5", name: "Regular", price: 1800, quantity: 200, sold: 122 },
        ],
      },
    ],
  },
  {
    id: "2",
    title: "Khao Yai Night Trail",
    titleTh: "เขาใหญ่ไนท์เทรล",
    coverImage: "/covers/khao-yai-night.jpg",
    date: "2025-04-20",
    endDate: "2025-04-20",
    province: "Nakhon Ratchasima",
    status: "pending_review",
    organizerId: "org1",
    organizerName: "Trail Events Co.",
    submittedDate: "2026-06-28",
    sold: 0,
    capacity: 300,
    revenue: 0,
    description: "A unique night running experience through one of Thailand's oldest national parks.",
    descriptionTh: "ประสบการณ์วิ่งกลางคืนที่ไม่เหมือนใคร ผ่านอุทยานแห่งชาติที่เก่าแก่ที่สุดแห่งหนึ่งของไทย",
    latitude: "14.4364",
    longitude: "101.3747",
    socialLinks: {},
    categories: [
      {
        id: "2a",
        name: "25K Night Run",
        nameTh: "25K ไนท์รัน",
        raceDate: "2025-04-20",
        startTime: "18:00",
        startLocationName: "Khao Yai National Park Visitor Center",
        startLat: 14.4364,
        startLng: 101.3747,
        distance: 25,
        elevation: 800,
        elevationLoss: 800,
        terrainType: "Forest Trail",
        itra: 2,
        utmbIndex: 1,
        cutoffTime: "00:00",
        cutoffHours: 6,
        tickets: [
          { id: "t6", name: "Early Bird", price: 900, quantity: 150, sold: 0, salesStart: "2026-07-01T00:00", salesEnd: "2026-08-31T23:59" },
          { id: "t7", name: "Regular", price: 1100, quantity: 150, sold: 0, salesStart: "2026-09-01T00:00", salesEnd: "2026-10-31T23:59" },
        ],
      },
    ],
  },
  {
    id: "3",
    title: "Phuket Coastal Ultra",
    titleTh: "ภูเก็ตโคสทอลอัลตร้า",
    coverImage: "/covers/misty-ridge.jpg",
    date: "2025-05-10",
    endDate: "2025-05-11",
    province: "Phuket",
    status: "draft",
    organizerId: "org1",
    organizerName: "Trail Events Co.",
    sold: 0,
    capacity: 400,
    revenue: 0,
    description: "Run along stunning Andaman Sea coastlines with views of limestone cliffs.",
    descriptionTh: "วิ่งตามชายฝั่งทะเลอันดามันที่สวยงาม พร้อมวิวหน้าผาหินปูน",
    latitude: "7.9519",
    longitude: "98.3381",
    socialLinks: { facebook: "https://facebook.com/phuketcoastal" },
    categories: [
      makeCategory({ id: "3a", name: "45K Coastal", nameTh: "45K โคสทอล", distance: 45, elevation: 1600, elevationLoss: 1600, terrainType: "Coastal Trail", raceDate: "2025-05-10", startTime: "05:30", startLocationName: "Nai Harn Beach" }),
      makeCategory({ id: "3b", name: "21K", nameTh: "21K", distance: 21, elevation: 700, elevationLoss: 700, terrainType: "Coastal Trail", raceDate: "2025-05-11", startTime: "06:00", startLocationName: "Nai Harn Beach" }),
    ],
  },
  {
    id: "4",
    title: "Mae Sariang Sky Trail",
    titleTh: "แม่สะเรียงสกายเทรล",
    coverImage: "/covers/summit-dawn.jpg",
    date: "2026-11-22",
    endDate: "2026-11-23",
    province: "Tak",
    status: "scheduled",
    organizerId: "org1",
    organizerName: "Trail Events Co.",
    submittedDate: "2026-06-20",
    publishMode: "scheduled",
    publishAt: "2026-10-15T09:00",
    sold: 0,
    capacity: 350,
    revenue: 0,
    description: "A high-altitude sky race along the northern ridgelines with panoramic valley views.",
    descriptionTh: "สกายเรซบนสันเขาภาคเหนือ พร้อมวิวหุบเขาแบบพาโนรามา",
    latitude: "18.1612",
    longitude: "97.9310",
    socialLinks: { facebook: "https://facebook.com/maesariangtrail", instagram: "https://instagram.com/maesariangtrail" },
    categories: [
      makeCategory({ id: "4a", name: "42K Sky", nameTh: "42K สกาย", distance: 42, elevation: 2800, elevationLoss: 2700, raceDate: "2026-11-22", startLocationName: "Mae Sariang District Office" }),
      makeCategory({ id: "4b", name: "21K", nameTh: "21K", distance: 21, elevation: 1200, elevationLoss: 1100, raceDate: "2026-11-23", startLocationName: "Mae Sariang District Office" }),
    ],
  },
  {
    id: "5",
    title: "Krabi Jungle Trail",
    titleTh: "กระบี่จังเกิลเทรล",
    coverImage: "/covers/jungle-river.jpg",
    date: "2026-10-05",
    endDate: "2026-10-05",
    province: "Krabi",
    status: "rejected",
    organizerId: "org1",
    organizerName: "Trail Events Co.",
    submittedDate: "2026-06-15",
    rejectionReason: "The 30K category is missing ticket prices and a start time. Please complete both and resubmit.",
    sold: 0,
    capacity: 250,
    revenue: 0,
    description: "A humid jungle course through limestone karst and hidden lagoons.",
    descriptionTh: "เส้นทางป่าดิบชื้นผ่านเขาหินปูนและลากูนซ่อนเร้น",
    latitude: "8.0863",
    longitude: "98.9063",
    socialLinks: {},
    categories: [
      makeCategory({ id: "5a", name: "30K Jungle", nameTh: "30K จังเกิล", distance: 30, terrainType: "Jungle Trail", raceDate: "2026-10-05", startLocationName: "Ao Nang" }),
    ],
  },
  {
    id: "6",
    title: "Chiang Rai Highland Ultra",
    titleTh: "เชียงรายไฮแลนด์อัลตร้า",
    coverImage: "/covers/limestone-coast.jpg",
    date: "2027-08-30",
    endDate: "2027-08-31",
    province: "Chiang Rai",
    status: "live",
    organizerId: "org1",
    organizerName: "Trail Events Co.",
    submittedDate: "2026-03-10",
    sold: 210,
    capacity: 400,
    revenue: 420000,
    grossSales: 420000,
    refundedAmount: 0,
    payoutStatus: "held",
    description: "A demanding highland ultra across the Doi Tung range near the northern border.",
    descriptionTh: "อัลตร้าไฮแลนด์สุดโหดข้ามเทือกดอยตุงใกล้ชายแดนเหนือ",
    latitude: "20.2860",
    longitude: "99.8340",
    socialLinks: { website: "https://chiangraihighland.run" },
    categories: [
      makeCategory({ id: "6a", name: "60K Ultra", nameTh: "60K อัลตร้า", distance: 60, elevation: 3500, elevationLoss: 3400, raceDate: "2027-08-30", startLocationName: "Doi Tung Royal Villa" }),
      makeCategory({ id: "6b", name: "30K", nameTh: "30K", distance: 30, elevation: 1600, elevationLoss: 1600, raceDate: "2027-08-31", startLocationName: "Doi Tung Royal Villa" }),
    ],
  },
  {
    // Has its own landing page (views/runner/pyt-landing); registration runs on the shared flow.
    id: PYT_EVENT_ID,
    title: "Pong Yaeng Trail 2027",
    titleTh: "โป่งแยงเทรล 2027",
    coverImage: "/covers/doi-inthanon.jpg",
    date: "2027-10-16",
    endDate: "2027-10-17",
    province: "Chiang Mai",
    status: "live",
    organizerId: "org1",
    organizerName: "Trail Events Co.",
    submittedDate: "2026-12-01",
    sold: 3125,
    capacity: 4000,
    revenue: 7370000,
    grossSales: 7370000,
    refundedAmount: 0,
    payoutStatus: "held",
    description: "The Pong Yaeng Trail weekend in the mountains above Chiang Mai: five distances from 20K to 160K.",
    descriptionTh: "เทรลกลางขุนเขาและสายหมอกของโป่งแยง 5 ระยะ ตั้งแต่ 20K ถึง 160K",
    latitude: "18.8790",
    longitude: "98.8210",
    socialLinks: {},
    categories: ([[20, "Trail Sprint", 850, 5, 1500, 1500, 1240], [45, "Half Mountain", 2100, 12, 2200, 1000, 820], [70, "Skyline Loop", 3400, 18, 2900, 800, 540], [100, "Hundred Miler", 4800, 30, 3800, 500, 380], [160, "The Beast", 6660, 44, 4800, 200, 145]] as const)
      .map(([distance, name, elevation, cutoffHours, price, quantity, sold]) => makeCategory({
        id: `pyt-${distance}`, name: `${distance}K ${name}`, nameTh: `${distance}K ${name}`, distance, elevation, elevationLoss: elevation, cutoffHours, raceDate: "2027-10-16", startLocationName: "The Memory Hill, Pong Yaeng",
        tickets: [{ id: `pyt-${distance}-eb`, name: "Early Bird", price, quantity, sold, salesEnd: "2027-05-31T23:59" }],
      })),
  },
];

export const mockEvents: Event[] = rawMockEvents.map(withDerivedCapacity);

export const mockOrders: Order[] = [
  {
    id: "ORD-001", buyerName: "Somchai Jaidee", buyerEmail: "somchai@email.com",
    amount: 2500, status: "complete_trc_issued", paymentMethod: "Stripe",
    timestamp: "2027-01-15 09:23:45", ticketType: "Early Bird", category: "100K Ultra", note: "",
    log: [
      { timestamp: "2027-01-15 09:23:45", type: "registration", description: "ลงทะเบียน 100K Ultra (Early Bird)" },
      { timestamp: "2027-01-15 09:23:50", type: "payment", description: "ชำระเงิน ฿2,500 via Stripe", amount: 2500 },
      { timestamp: "2027-01-15 14:00:00", type: "document_issued", description: "ออก TRC แล้ว" },
    ],
  },
  {
    id: "ORD-002", buyerName: "Sarah Johnson", buyerEmail: "sarah.j@email.com",
    amount: 3000, status: "complete_receipt_issued", paymentMethod: "Stripe",
    timestamp: "2027-01-15 10:15:32", ticketType: "Regular", category: "100K Ultra", note: "",
    log: [
      { timestamp: "2027-01-15 10:15:32", type: "registration", description: "ลงทะเบียน 100K Ultra (Regular)" },
      { timestamp: "2027-01-15 10:15:38", type: "payment", description: "ชำระเงิน ฿3,000 via Stripe", amount: 3000 },
      { timestamp: "2027-01-16 09:00:00", type: "document_issued", description: "เปิดใบรับมัดจำแล้ว" },
    ],
  },
  {
    id: "ORD-003", buyerName: "Tanaka Yuki", buyerEmail: "yuki.t@email.jp",
    amount: 1500, status: "complete_crn_issued", paymentMethod: "Stripe",
    timestamp: "2027-01-16 14:45:00", ticketType: "Early Bird", category: "50K Trail", note: "",
    log: [
      { timestamp: "2027-01-16 14:45:00", type: "registration", description: "ลงทะเบียน 50K Trail (Early Bird)" },
      { timestamp: "2027-01-16 14:45:05", type: "payment", description: "ชำระเงิน ฿1,500 via Stripe", amount: 1500 },
      { timestamp: "2027-01-17 10:00:00", type: "document_issued", description: "ออก CrN แล้ว" },
    ],
  },
  {
    id: "ORD-004", buyerName: "Prasert Wongsawat", buyerEmail: "prasert@email.com",
    amount: 1800, status: "complete_wait_trc", paymentMethod: "Stripe",
    timestamp: "2027-01-17 08:30:00", ticketType: "Regular", category: "50K Trail", note: "",
    log: [
      { timestamp: "2027-01-17 08:30:00", type: "registration", description: "ลงทะเบียน 50K Trail (Regular)" },
      { timestamp: "2027-01-17 08:30:06", type: "payment", description: "ชำระเงิน ฿1,800 via Stripe", amount: 1800 },
    ],
  },
  {
    id: "ORD-005", buyerName: "Emma Wilson", buyerEmail: "emma.w@email.com",
    amount: 2500, status: "refunded", paymentMethod: "Stripe",
    timestamp: "2027-01-14 16:20:00", ticketType: "Early Bird", category: "100K Ultra",
    note: "Cancelled due to injury",
    log: [
      { timestamp: "2027-01-14 16:20:00", type: "registration", description: "ลงทะเบียน 100K Ultra (Early Bird)" },
      { timestamp: "2027-01-14 16:20:05", type: "payment", description: "ชำระเงิน ฿2,500 via Stripe", amount: 2500 },
      { timestamp: "2027-01-18 11:00:00", type: "refund_request", description: "ยื่นคำขอคืนเงิน ฿1,663 (70%) — วันที่ขอ 18/01/2027", amount: -1663 },
      { timestamp: "2027-01-21 09:00:00", type: "status_change", description: "สถานะเปลี่ยนเป็น Refunded" },
    ],
  },
  {
    id: "ORD-006", buyerName: "David Chen", buyerEmail: "david.c@email.com",
    amount: 3000, status: "complete_vip", paymentMethod: "VIP",
    timestamp: "2027-01-18 11:00:00", ticketType: "VIP", category: "100K Ultra", note: "",
    log: [
      { timestamp: "2027-01-18 11:00:00", type: "registration", description: "ลงทะเบียน 100K Ultra (VIP)" },
      { timestamp: "2027-01-18 11:00:00", type: "payment", description: "VIP — ไม่เสียค่าสมัคร", amount: 0 },
    ],
  },
  {
    id: "ORD-007", buyerName: "Natthaporn Sae-tang", buyerEmail: "natthaporn@email.com",
    amount: 1800, status: "pending_cash", paymentMethod: "Cash",
    timestamp: "2027-01-18 15:30:00", ticketType: "Regular", category: "50K Trail",
    note: "Waiting for cash payment confirmation",
    slip: { uploaded: true, ts: "2027-01-18 15:35:00", bank: "ธนาคารกสิกรไทย (KBANK)", ref: "REF20270118001", declaredAmt: 1800 },
    log: [
      { timestamp: "2027-01-18 15:30:00", type: "registration", description: "Order created — แจ้งชำระเงินสด ฿1,800", actor: "system" },
      { timestamp: "2027-01-18 15:35:00", type: "slip_uploaded", description: "อัปโหลดสลิปโอนเงิน — KBANK REF20270118001 · ฿1,800", actor: "Natthaporn (ผู้สมัคร)" },
      { timestamp: "2027-01-18 15:36:00", type: "status_change", description: "รอตรวจ · เงินสด — รอทีมยืนยัน", actor: "system" },
      { timestamp: "2027-01-18 16:00:00", type: "note", description: "Note: Waiting for cash payment confirmation", actor: "นภา (บัญชี)" },
    ],
  },
  {
    id: "ORD-008", buyerName: "Marcus Weber", buyerEmail: "marcus.w@email.de",
    amount: 2500, status: "issue_cash", paymentMethod: "Cash",
    timestamp: "2027-01-19 09:00:00", ticketType: "Early Bird", category: "100K Ultra",
    note: "Amount mismatch",
    slipUrl: "https://example.com/slip-ord-008.jpg",
    slip: { uploaded: true, ts: "2027-01-19 09:10:00", bank: "ธนาคารไทยพาณิชย์ (SCB)", ref: "REF20270119003", declaredAmt: 2000 },
    log: [
      { timestamp: "2027-01-19 09:00:00", type: "registration", description: "Order created — แจ้งชำระเงินสด ฿2,500", actor: "system" },
      { timestamp: "2027-01-19 09:10:00", type: "slip_uploaded", description: "อัปโหลดสลิป — SCB REF20270119003 · ฿2,000 (ยอดไม่ตรง ต้องชำระ ฿2,500)", actor: "Marcus (ผู้สมัคร)" },
      { timestamp: "2027-01-19 10:00:00", type: "note", description: "ยอดในสลิปไม่ตรงกับค่าสมัคร — ฿2,000 vs ฿2,500 ที่ต้องชำระ", actor: "นภา (บัญชี)" },
      { timestamp: "2027-01-19 10:01:00", type: "status_change", description: "มีปัญหา · เงินสด — ยอดไม่ตรง รอแก้ไข", actor: "นภา (บัญชี)" },
    ],
  },
  {
    id: "ORD-009", buyerName: "Krit Pongpanich", buyerEmail: "krit.p@email.com",
    amount: 1200, status: "submitted", paymentMethod: "Stripe",
    timestamp: "2027-01-19 11:45:00", ticketType: "Early Bird", category: "25K Fun Run", note: "",
    log: [
      { timestamp: "2027-01-19 11:45:00", type: "registration", description: "ลงทะเบียน 25K Fun Run (Early Bird)" },
      { timestamp: "2027-01-19 11:45:05", type: "payment", description: "ชำระเงิน ฿1,200 via Stripe — รอยืนยัน", amount: 1200 },
    ],
  },
  {
    id: "ORD-010", buyerName: "Lisa Anderson", buyerEmail: "lisa.a@email.com",
    amount: 1800, status: "pending_refund", paymentMethod: "Stripe",
    timestamp: "2027-01-20 08:10:00", ticketType: "Regular", category: "50K Trail", note: "",
    log: [
      { timestamp: "2027-01-20 08:10:00", type: "registration", description: "ลงทะเบียน 50K Trail (Regular)" },
      { timestamp: "2027-01-20 08:10:05", type: "payment", description: "ชำระเงิน ฿1,800 via Stripe", amount: 1800 },
      { timestamp: "2027-01-23 14:00:00", type: "refund_request", description: "ยื่นคำขอคืนเงิน ฿1,197 (70%) — วันที่ขอ 23/01/2027", amount: -1197 },
    ],
  },
  {
    id: "ORD-011", buyerName: "Akira Tanaka", buyerEmail: "akira.t@email.jp",
    amount: 3000, status: "complete_stripe_wait_receipt", paymentMethod: "Stripe",
    timestamp: "2027-01-20 13:22:00", ticketType: "Regular", category: "100K Ultra", note: "",
    log: [
      { timestamp: "2027-01-20 13:22:00", type: "registration", description: "ลงทะเบียน 100K Ultra (Regular)" },
      { timestamp: "2027-01-20 13:22:05", type: "payment", description: "ชำระเงิน ฿3,000 via Stripe", amount: 3000 },
    ],
  },
  {
    id: "ORD-012", buyerName: "Wanchai Saengkaew", buyerEmail: "wanchai@email.com",
    amount: 2500, status: "complete_wns", paymentMethod: "Stripe",
    timestamp: "2027-01-21 10:05:00", ticketType: "Early Bird", category: "100K Ultra",
    note: "DNS - notified organizer",
    log: [
      { timestamp: "2027-01-21 10:05:00", type: "registration", description: "ลงทะเบียน 100K Ultra (Early Bird)" },
      { timestamp: "2027-01-21 10:05:05", type: "payment", description: "ชำระเงิน ฿2,500 via Stripe", amount: 2500 },
      { timestamp: "2027-01-24 09:00:00", type: "note", description: "แจ้ง WNS — DNS, notified organizer" },
    ],
  },
  {
    id: "ORD-013", buyerName: "Chanya Moonmuang", buyerEmail: "chanya@email.com",
    amount: 1800, status: "edit_trc", paymentMethod: "Stripe",
    timestamp: "2027-01-21 14:50:00", ticketType: "Regular", category: "50K Trail", note: "",
    log: [
      { timestamp: "2027-01-21 14:50:00", type: "registration", description: "ลงทะเบียน 50K Trail (Regular)" },
      { timestamp: "2027-01-21 14:50:05", type: "payment", description: "ชำระเงิน ฿1,800 via Stripe", amount: 1800 },
      { timestamp: "2027-01-22 10:00:00", type: "document_issued", description: "ออก TRC แล้ว" },
      { timestamp: "2027-01-24 11:00:00", type: "status_change", description: "แก้ไข TRC — ข้อมูลไม่ถูกต้อง" },
    ],
  },
  {
    id: "ORD-014", buyerName: "James Harrington", buyerEmail: "james.h@email.com",
    amount: 0, status: "complete_sponsor", paymentMethod: "Sponsor",
    timestamp: "2027-01-22 09:30:00", ticketType: "Sponsor", category: "100K Ultra",
    note: "Sponsor - Race Thailand 2025",
    log: [
      { timestamp: "2027-01-22 09:30:00", type: "registration", description: "ลงทะเบียน 100K Ultra (Sponsor)" },
      { timestamp: "2027-01-22 09:30:00", type: "payment", description: "Sponsor — ได้รับสิทธิ์ฟรี", amount: 0 },
    ],
  },
  // Two earlier registrations (late Dec 2026) so the sample has a payout round that was already transferred (10 Jan 2027).
  {
    id: "ORD-015", buyerName: "Kittipong Rakdee", buyerEmail: "kittipong@email.com",
    amount: 1800, status: "complete_receipt_issued", paymentMethod: "Stripe",
    timestamp: "2026-12-20 11:05:00", ticketType: "Early Bird", category: "50K Trail", note: "",
    log: [
      { timestamp: "2026-12-20 11:05:00", type: "registration", description: "ลงทะเบียน 50K Trail (Early Bird)" },
      { timestamp: "2026-12-20 11:05:06", type: "payment", description: "ชำระเงิน ฿1,800 via Stripe", amount: 1800 },
    ],
  },
  {
    id: "ORD-016", buyerName: "Emma Lindqvist", buyerEmail: "emma.l@email.com",
    amount: 3000, status: "complete_wait_receipt", paymentMethod: "PromptPay",
    timestamp: "2026-12-28 19:40:00", ticketType: "Regular", category: "100K Ultra", note: "",
    log: [
      { timestamp: "2026-12-28 19:40:00", type: "registration", description: "ลงทะเบียน 100K Ultra (Regular)" },
      { timestamp: "2026-12-28 19:42:10", type: "payment", description: "ชำระเงิน ฿3,000 via PromptPay", amount: 3000 },
    ],
  },
];

export const mockParticipants: Participant[] = [
  // 100K Ultra (34 runners)
  { id:"p1",  bibNo:"001", name:"Somchai Jaidee",        email:"somchai@email.com",      phone:"+66 81 234 5678",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"TH", age:34, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 81 234 0000",  club:"BKK Trail Runners",         itraId:"ITRA-12345" },
  { id:"p2",  bibNo:"002", name:"Sarah Johnson",          email:"sarah.j@email.com",      phone:"+1 555 123 4567",   distance:"100K", gender:"F", shirtSize:"S",  nationality:"US", age:28, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+1 555 987 6543",  club:"",                          itraId:"ITRA-67890" },
  { id:"p4",  bibNo:"004", name:"David Chen",             email:"david.c@email.com",      phone:"+65 9123 4567",     distance:"100K", gender:"M", shirtSize:"XL", nationality:"SG", age:36, bloodType:"AB+", medicalConditions:"",                         emergencyContact:"+65 9876 5432",    club:"SG Ultra",                  itraId:"ITRA-11223" },
  { id:"p6",  bibNo:"006", name:"Marcus Weber",           email:"marcus.w@email.de",      phone:"+49 170 1234567",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"DE", age:45, bloodType:"A-",  medicalConditions:"Hypertension (controlled)",emergencyContact:"+49 171 9876543",  club:"Berlin Ultrarunners",       itraId:"ITRA-33445" },
  { id:"p8",  bibNo:"",    name:"Krit Pongpanich",        email:"krit.p@email.com",        phone:"+66 82 345 6789",   distance:"100K", gender:"M", shirtSize:"M",  nationality:"TH", age:38, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 82 987 6543",  club:"Trail TH",                  itraId:"" },
  { id:"p11", bibNo:"011", name:"Wichai Promphan",        email:"wichai.p@email.com",     phone:"+66 83 111 2222",   distance:"100K", gender:"M", shirtSize:"XL", nationality:"TH", age:44, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+66 83 333 4444",  club:"Chiang Mai Trail",          itraId:"" },
  { id:"p13", bibNo:"013", name:"Surachai Tantipornsuk",  email:"surachai.t@email.com",   phone:"+66 84 555 6666",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"TH", age:39, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 84 777 8888",  club:"",                          itraId:"ITRA-44556" },
  { id:"p17", bibNo:"017", name:"Prayut Suwannarat",      email:"prayut.s@email.com",     phone:"+66 85 111 3333",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"TH", age:48, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 85 444 5555",  club:"",                          itraId:"" },
  { id:"p21", bibNo:"021", name:"Ekachai Phanomchai",     email:"ekachai.p@email.com",    phone:"+66 86 222 4444",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"TH", age:51, bloodType:"B+",  medicalConditions:"Knee surgery history",     emergencyContact:"+66 86 555 6666",  club:"BKK Trail Runners",         itraId:"ITRA-77889" },
  { id:"p23", bibNo:"023", name:"Boonchai Rattanakul",    email:"boonchai.r@email.com",   phone:"+66 87 333 5555",   distance:"100K", gender:"M", shirtSize:"XL", nationality:"TH", age:43, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 87 666 7777",  club:"",                          itraId:"" },
  { id:"p27", bibNo:"027", name:"Chaiyaphon Sittiwong",   email:"chaiyaphon@email.com",   phone:"+66 88 444 6666",   distance:"100K", gender:"M", shirtSize:"M",  nationality:"TH", age:35, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 88 777 8888",  club:"Trail TH",                  itraId:"ITRA-99001" },
  { id:"p29", bibNo:"029", name:"Thanaboon Rattanasorn",  email:"thanaboon@email.com",    phone:"+66 89 555 7777",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"TH", age:40, bloodType:"AB+", medicalConditions:"",                         emergencyContact:"+66 89 888 9999",  club:"",                          itraId:"" },
  { id:"p32", bibNo:"032", name:"Vorapol Sawangchit",     email:"vorapol.s@email.com",    phone:"+66 90 666 8888",   distance:"100K", gender:"M", shirtSize:"XL", nationality:"TH", age:44, bloodType:"O-",  medicalConditions:"",                         emergencyContact:"+66 90 999 0000",  club:"",                          itraId:"" },
  { id:"p34", bibNo:"034", name:"Yamamoto Kenji",         email:"kenji.y@email.jp",       phone:"+81 90 2345 6789",  distance:"100K", gender:"M", shirtSize:"M",  nationality:"JP", age:38, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+81 90 9876 5432", club:"Osaka Ultra",               itraId:"ITRA-23456" },
  { id:"p36", bibNo:"036", name:"Nakamura Hiroshi",       email:"hiroshi.n@email.jp",     phone:"+81 80 3456 7890",  distance:"100K", gender:"M", shirtSize:"L",  nationality:"JP", age:45, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+81 80 8765 4321", club:"",                          itraId:"ITRA-34567" },
  { id:"p38", bibNo:"038", name:"Suzuki Takeshi",         email:"takeshi.s@email.jp",     phone:"+81 70 4567 8901",  distance:"100K", gender:"M", shirtSize:"L",  nationality:"JP", age:52, bloodType:"A+",  medicalConditions:"Diabetes (type 2, controlled)", emergencyContact:"+81 70 7654 3210", club:"Tokyo Mountain Runners", itraId:"ITRA-45678" },
  { id:"p42", bibNo:"042", name:"Sato Masaki",            email:"masaki.s@email.jp",      phone:"+81 90 5678 9012",  distance:"100K", gender:"M", shirtSize:"L",  nationality:"JP", age:40, bloodType:"AB-", medicalConditions:"",                         emergencyContact:"+81 90 6543 2109", club:"",                          itraId:"" },
  { id:"p45", bibNo:"045", name:"Tanaka Hiroki",          email:"hiroki.t@email.jp",      phone:"+81 80 6789 0123",  distance:"100K", gender:"M", shirtSize:"M",  nationality:"JP", age:43, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+81 80 5432 1098", club:"Kyoto Trail Club",          itraId:"ITRA-56789" },
  { id:"p46", bibNo:"046", name:"Michael Thompson",       email:"michael.t@email.com",    phone:"+1 555 234 5678",   distance:"100K", gender:"M", shirtSize:"XL", nationality:"US", age:34, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+1 555 876 5432",  club:"Colorado Ultra",            itraId:"ITRA-67891" },
  { id:"p48", bibNo:"048", name:"Robert Davis",           email:"robert.d@email.com",     phone:"+1 555 345 6789",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"US", age:47, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+1 555 765 4321",  club:"",                          itraId:"ITRA-78902" },
  { id:"p50", bibNo:"050", name:"Chris Martinez",         email:"chris.m@email.com",      phone:"+1 555 456 7890",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"US", age:39, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+1 555 654 3210",  club:"",                          itraId:"" },
  { id:"p56", bibNo:"056", name:"Raj Kumar",              email:"raj.k@email.sg",         phone:"+65 8234 5678",     distance:"100K", gender:"M", shirtSize:"L",  nationality:"SG", age:40, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+65 8765 4321",    club:"SG Ultra",                  itraId:"ITRA-89013" },
  { id:"p59", bibNo:"059", name:"Ahmad Fauzi",            email:"ahmad.f@email.sg",       phone:"+65 8345 6789",     distance:"100K", gender:"M", shirtSize:"L",  nationality:"SG", age:42, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+65 8654 3210",    club:"",                          itraId:"" },
  { id:"p60", bibNo:"060", name:"Klaus Müller",           email:"klaus.m@email.de",       phone:"+49 171 2345678",   distance:"100K", gender:"M", shirtSize:"XL", nationality:"DE", age:49, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+49 172 9876543",  club:"Munich Trail",              itraId:"ITRA-90124" },
  { id:"p65", bibNo:"065", name:"James O'Brien",          email:"james.ob@email.au",      phone:"+61 411 234 567",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"AU", age:41, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+61 411 765 432",  club:"Sydney Trailheads",         itraId:"ITRA-01235" },
  { id:"p71", bibNo:"071", name:"Park Jaeho",             email:"jaeho.p@email.kr",       phone:"+82 10 1234 5678",  distance:"100K", gender:"M", shirtSize:"L",  nationality:"KR", age:35, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+82 10 8765 4321", club:"Seoul Trail",               itraId:"ITRA-12346" },
  { id:"p74", bibNo:"074", name:"Pierre Dupont",          email:"pierre.d@email.fr",      phone:"+33 6 12 34 56 78", distance:"100K", gender:"M", shirtSize:"L",  nationality:"FR", age:43, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+33 6 87 65 43 21",club:"UTMB Crew",               itraId:"ITRA-23457" },
  { id:"p78", bibNo:"078", name:"Tom Baker",              email:"tom.b@email.co.uk",      phone:"+44 7700 900123",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"GB", age:40, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+44 7700 900456",  club:"UK Ultra Runners",          itraId:"ITRA-34568" },
  { id:"p82", bibNo:"082", name:"Zhang Wei",              email:"zhang.w@email.cn",       phone:"+86 138 1234 5678", distance:"100K", gender:"M", shirtSize:"L",  nationality:"CN", age:38, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+86 138 8765 4321",club:"Beijing Trail",            itraId:"ITRA-45679" },
  { id:"p88", bibNo:"088", name:"Ben Fletcher",           email:"ben.f@email.nz",         phone:"+64 21 234 5678",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"NZ", age:39, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+64 21 876 5432",  club:"",                          itraId:"" },
  { id:"p89", bibNo:"089", name:"Eric Morrison",          email:"eric.m@email.ca",        phone:"+1 604 234 5678",   distance:"100K", gender:"M", shirtSize:"XL", nationality:"CA", age:45, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+1 604 876 5432",  club:"Vancouver Mountain Runners",itraId:"ITRA-56790" },
  { id:"p91", bibNo:"091", name:"Sompong Weerachai",      email:"sompong@email.com",      phone:"+66 81 900 1111",   distance:"100K", gender:"M", shirtSize:"L",  nationality:"TH", age:53, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 81 111 2222",  club:"",                          itraId:"ITRA-67892" },
  { id:"p94", bibNo:"094", name:"Prasit Thepthong",       email:"prasit.t@email.com",     phone:"+66 82 900 2222",   distance:"100K", gender:"M", shirtSize:"XL", nationality:"TH", age:46, bloodType:"B+",  medicalConditions:"High cholesterol",         emergencyContact:"+66 82 222 3333",  club:"",                          itraId:"" },
  { id:"p97", bibNo:"",    name:"Akira Tanaka",           email:"akira.t@email.jp",       phone:"+81 90 7890 1234",  distance:"100K", gender:"M", shirtSize:"M",  nationality:"JP", age:39, bloodType:"AB+", medicalConditions:"",                         emergencyContact:"+81 90 4321 0987", club:"",                          itraId:"" },
  // 50K Trail (45 runners)
  { id:"p3",  bibNo:"003", name:"Tanaka Yuki",            email:"yuki.t@email.jp",        phone:"+81 90 1234 5678",  distance:"50K",  gender:"M", shirtSize:"M",  nationality:"JP", age:41, bloodType:"B+",  medicalConditions:"Asthma (mild)",            emergencyContact:"+81 90 8765 4321", club:"Tokyo Mountain Runners",    itraId:"" },
  { id:"p5",  bibNo:"005", name:"Natthaporn Sae-tang",    email:"natthaporn@email.com",   phone:"+66 89 876 5432",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"TH", age:29, bloodType:"O-",  medicalConditions:"",                         emergencyContact:"+66 89 111 2222",  club:"Chiang Mai Trail",          itraId:"" },
  { id:"p7",  bibNo:"007", name:"Lisa Anderson",          email:"lisa.a@email.com",        phone:"+61 400 123 456",   distance:"50K",  gender:"F", shirtSize:"S",  nationality:"AU", age:52, bloodType:"B-",  medicalConditions:"",                         emergencyContact:"+61 400 654 321",  club:"",                          itraId:"ITRA-55667" },
  { id:"p9",  bibNo:"009", name:"Narong Wutthichai",      email:"narong.w@email.com",     phone:"+66 83 234 5678",   distance:"50K",  gender:"M", shirtSize:"L",  nationality:"TH", age:32, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 83 876 5432",  club:"",                          itraId:"" },
  { id:"p12", bibNo:"012", name:"Siriporn Charoenwong",   email:"siriporn.c@email.com",   phone:"+66 84 345 6789",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"TH", age:31, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 84 765 4321",  club:"",                          itraId:"" },
  { id:"p14", bibNo:"014", name:"Malee Uthaiwan",         email:"malee.u@email.com",      phone:"+66 85 456 7890",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"TH", age:35, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+66 85 654 3210",  club:"BKK Trail Runners",         itraId:"" },
  { id:"p16", bibNo:"016", name:"Nanthita Kerdkaew",      email:"nanthita.k@email.com",   phone:"+66 86 567 8901",   distance:"50K",  gender:"F", shirtSize:"S",  nationality:"TH", age:42, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 86 543 2109",  club:"",                          itraId:"" },
  { id:"p18", bibNo:"018", name:"Patchara Meechok",       email:"patchara.m@email.com",   phone:"+66 87 678 9012",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"TH", age:33, bloodType:"A-",  medicalConditions:"",                         emergencyContact:"+66 87 432 1098",  club:"",                          itraId:"" },
  { id:"p19", bibNo:"019", name:"Teerasak Buarapha",      email:"teerasak.b@email.com",   phone:"+66 88 789 0123",   distance:"50K",  gender:"M", shirtSize:"L",  nationality:"TH", age:36, bloodType:"AB+", medicalConditions:"",                         emergencyContact:"+66 88 321 0987",  club:"Trail TH",                  itraId:"" },
  { id:"p24", bibNo:"024", name:"Duangjai Thongsuk",      email:"duangjai.t@email.com",   phone:"+66 89 890 1234",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"TH", age:38, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 89 210 9876",  club:"",                          itraId:"" },
  { id:"p25", bibNo:"025", name:"Pornchai Wongpradit",    email:"pornchai.w@email.com",   phone:"+66 90 901 2345",   distance:"50K",  gender:"M", shirtSize:"M",  nationality:"TH", age:30, bloodType:"B-",  medicalConditions:"",                         emergencyContact:"+66 90 109 8765",  club:"",                          itraId:"" },
  { id:"p26", bibNo:"",    name:"Suchada Lertpimolchai",  email:"suchada.l@email.com",    phone:"+66 81 012 3456",   distance:"50K",  gender:"F", shirtSize:"L",  nationality:"TH", age:46, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 81 098 7654",  club:"Chiang Mai Trail",          itraId:"" },
  { id:"p30", bibNo:"030", name:"Pawinee Chandee",        email:"pawinee.c@email.com",    phone:"+66 82 123 4567",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"TH", age:33, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 82 987 6543",  club:"",                          itraId:"" },
  { id:"p31", bibNo:"031", name:"Suriya Petchkrua",       email:"suriya.p@email.com",     phone:"+66 83 234 5679",   distance:"50K",  gender:"M", shirtSize:"M",  nationality:"TH", age:37, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+66 83 876 5431",  club:"BKK Trail Runners",         itraId:"" },
  { id:"p35", bibNo:"035", name:"Kimura Yui",             email:"yui.k@email.jp",         phone:"+81 80 1234 5679",  distance:"50K",  gender:"F", shirtSize:"S",  nationality:"JP", age:32, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+81 80 9876 5431", club:"",                          itraId:"" },
  { id:"p39", bibNo:"039", name:"Yoshida Nana",           email:"nana.y@email.jp",        phone:"+81 70 2345 6780",  distance:"50K",  gender:"F", shirtSize:"M",  nationality:"JP", age:35, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+81 70 8765 4320", club:"Osaka Ultra",               itraId:"" },
  { id:"p40", bibNo:"040", name:"Watanabe Ryo",           email:"ryo.w@email.jp",         phone:"+81 90 3456 7891",  distance:"50K",  gender:"M", shirtSize:"M",  nationality:"JP", age:33, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+81 90 7654 3209", club:"",                          itraId:"ITRA-78903" },
  { id:"p41", bibNo:"041", name:"Kobayashi Miki",         email:"miki.k@email.jp",        phone:"+81 80 4567 8902",  distance:"50K",  gender:"F", shirtSize:"S",  nationality:"JP", age:41, bloodType:"AB+", medicalConditions:"",                         emergencyContact:"+81 80 6543 2108", club:"Tokyo Mountain Runners",    itraId:"" },
  { id:"p44", bibNo:"044", name:"Ito Kenta",              email:"kenta.i@email.jp",       phone:"+81 70 5678 9013",  distance:"50K",  gender:"M", shirtSize:"M",  nationality:"JP", age:36, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+81 70 5432 1097", club:"",                          itraId:"" },
  { id:"p47", bibNo:"047", name:"Emily White",            email:"emily.w@email.com",      phone:"+1 555 567 8901",   distance:"50K",  gender:"F", shirtSize:"S",  nationality:"US", age:31, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+1 555 543 2109",  club:"",                          itraId:"" },
  { id:"p51", bibNo:"051", name:"Jennifer Lee",           email:"jennifer.l@email.com",   phone:"+1 555 678 9012",   distance:"50K",  gender:"F", shirtSize:"S",  nationality:"US", age:35, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+1 555 432 1098",  club:"Colorado Ultra",            itraId:"" },
  { id:"p52", bibNo:"052", name:"Tyler Brooks",           email:"tyler.b@email.com",      phone:"+1 555 789 0123",   distance:"50K",  gender:"M", shirtSize:"M",  nationality:"US", age:29, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+1 555 321 0987",  club:"",                          itraId:"" },
  { id:"p53", bibNo:"053", name:"Megan Foster",           email:"megan.f@email.com",      phone:"+1 555 890 1234",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"US", age:43, bloodType:"A-",  medicalConditions:"",                         emergencyContact:"+1 555 210 9876",  club:"",                          itraId:"" },
  { id:"p54", bibNo:"054", name:"Wei Liang",              email:"wei.l@email.sg",         phone:"+65 8456 7890",     distance:"50K",  gender:"M", shirtSize:"M",  nationality:"SG", age:31, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+65 8543 2109",    club:"",                          itraId:"" },
  { id:"p57", bibNo:"057", name:"Michelle Lim",           email:"michelle.l@email.sg",    phone:"+65 8567 8901",     distance:"50K",  gender:"F", shirtSize:"S",  nationality:"SG", age:28, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+65 8432 1098",    club:"SG Runners",                itraId:"" },
  { id:"p58", bibNo:"058", name:"Kevin Tan",              email:"kevin.t@email.sg",       phone:"+65 8678 9012",     distance:"50K",  gender:"M", shirtSize:"M",  nationality:"SG", age:35, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+65 8321 0987",    club:"",                          itraId:"" },
  { id:"p61", bibNo:"061", name:"Anna Schmidt",           email:"anna.s@email.de",        phone:"+49 172 3456789",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"DE", age:36, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+49 173 9876543",  club:"",                          itraId:"" },
  { id:"p62", bibNo:"062", name:"Stefan Becker",          email:"stefan.b@email.de",      phone:"+49 173 4567890",   distance:"50K",  gender:"M", shirtSize:"L",  nationality:"DE", age:38, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+49 174 8765432",  club:"Munich Trail",              itraId:"" },
  { id:"p64", bibNo:"064", name:"Christine Wagner",       email:"christine.w@email.de",   phone:"+49 174 5678901",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"DE", age:44, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+49 175 7654321",  club:"",                          itraId:"ITRA-90125" },
  { id:"p67", bibNo:"067", name:"Matt Harrison",          email:"matt.h@email.au",        phone:"+61 422 345 678",   distance:"50K",  gender:"M", shirtSize:"L",  nationality:"AU", age:37, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+61 422 876 543",  club:"Melbourne Trailrunners",    itraId:"" },
  { id:"p69", bibNo:"069", name:"Kim Minjun",             email:"minjun.k@email.kr",      phone:"+82 10 2345 6789",  distance:"50K",  gender:"M", shirtSize:"M",  nationality:"KR", age:30, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+82 10 9876 5432", club:"",                          itraId:"" },
  { id:"p72", bibNo:"072", name:"Lee Dongwoo",            email:"dongwoo.l@email.kr",     phone:"+82 10 3456 7890",  distance:"50K",  gender:"M", shirtSize:"M",  nationality:"KR", age:42, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+82 10 8765 4321", club:"Seoul Trail",               itraId:"" },
  { id:"p73", bibNo:"073", name:"Jung Sooyeon",           email:"sooyeon.j@email.kr",     phone:"+82 10 4567 8901",  distance:"50K",  gender:"F", shirtSize:"S",  nationality:"KR", age:31, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+82 10 7654 3210", club:"",                          itraId:"" },
  { id:"p75", bibNo:"075", name:"Marie Leroy",            email:"marie.l@email.fr",       phone:"+33 6 23 45 67 89", distance:"50K",  gender:"F", shirtSize:"M",  nationality:"FR", age:35, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+33 6 76 54 32 10",club:"UTMB Crew",               itraId:"" },
  { id:"p76", bibNo:"076", name:"Antoine Bernard",        email:"antoine.b@email.fr",     phone:"+33 6 34 56 78 90", distance:"50K",  gender:"M", shirtSize:"L",  nationality:"FR", age:37, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+33 6 65 43 21 09",club:"",                        itraId:"ITRA-12347" },
  { id:"p79", bibNo:"079", name:"Charlotte Hughes",       email:"charlotte.h@email.co.uk",phone:"+44 7700 900234",   distance:"50K",  gender:"F", shirtSize:"S",  nationality:"GB", age:32, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+44 7700 900567",  club:"",                          itraId:"" },
  { id:"p80", bibNo:"080", name:"Jackson Wong",           email:"jackson.w@email.hk",     phone:"+852 9234 5678",    distance:"50K",  gender:"M", shirtSize:"M",  nationality:"HK", age:34, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+852 8765 4321",   club:"HK Trail Runners",          itraId:"" },
  { id:"p83", bibNo:"083", name:"Li Na",                  email:"li.n@email.cn",          phone:"+86 139 1234 5678", distance:"50K",  gender:"F", shirtSize:"M",  nationality:"CN", age:30, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+86 139 8765 4321",club:"",                         itraId:"" },
  { id:"p84", bibNo:"084", name:"Ahmad Razif",            email:"razif@email.my",         phone:"+60 12 345 6789",   distance:"50K",  gender:"M", shirtSize:"L",  nationality:"MY", age:36, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+60 12 876 5432",  club:"",                          itraId:"" },
  { id:"p86", bibNo:"086", name:"Juan dela Cruz",         email:"juan.dc@email.ph",       phone:"+63 917 234 5678",  distance:"50K",  gender:"M", shirtSize:"M",  nationality:"PH", age:33, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+63 917 876 5432", club:"",                          itraId:"" },
  { id:"p90", bibNo:"090", name:"James van der Berg",     email:"james.vdb@email.za",     phone:"+27 82 345 6789",   distance:"50K",  gender:"M", shirtSize:"L",  nationality:"ZA", age:41, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+27 82 876 5432",  club:"Cape Town Trail",           itraId:"" },
  { id:"p93", bibNo:"093", name:"Ratchanok Buakaew",      email:"ratchanok@email.com",    phone:"+66 83 900 3333",   distance:"50K",  gender:"F", shirtSize:"M",  nationality:"TH", age:37, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 83 333 4444",  club:"",                          itraId:"" },
  { id:"p95", bibNo:"095", name:"Yanee Wongsombat",       email:"yanee.w@email.com",      phone:"+66 84 900 4444",   distance:"50K",  gender:"F", shirtSize:"S",  nationality:"TH", age:31, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 84 444 5555",  club:"",                          itraId:"" },
  { id:"p98", bibNo:"098", name:"Park Soyeon",            email:"soyeon.p@email.kr",      phone:"+82 10 5678 9012",  distance:"50K",  gender:"F", shirtSize:"S",  nationality:"KR", age:33, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+82 10 6543 2109", club:"Seoul Trail",               itraId:"" },
  { id:"p100",bibNo:"100", name:"Thanwa Nantakrit",       email:"thanwa.n@email.com",     phone:"+66 85 900 5555",   distance:"50K",  gender:"M", shirtSize:"L",  nationality:"TH", age:42, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+66 85 555 6666",  club:"Trail TH",                  itraId:"" },
  // 25K Fun Run (21 runners)
  { id:"p10", bibNo:"010", name:"Kanokwan Srisai",        email:"kanokwan.s@email.com",   phone:"+66 86 012 3456",   distance:"25K",  gender:"F", shirtSize:"S",  nationality:"TH", age:26, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 86 234 5678",  club:"",                          itraId:"" },
  { id:"p15", bibNo:"", name:"Anuwat Polchaisri",      email:"anuwat.p@email.com",     phone:"+66 87 123 4568",   distance:"25K",  gender:"M", shirtSize:"M",  nationality:"TH", age:27, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 87 345 6789",  club:"",                          itraId:"" },
  { id:"p20", bibNo:"", name:"Warunee Kaewsri",        email:"warunee.k@email.com",    phone:"+66 88 234 5679",   distance:"25K",  gender:"F", shirtSize:"S",  nationality:"TH", age:28, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+66 88 456 7890",  club:"",                          itraId:"" },
  { id:"p22", bibNo:"", name:"Noppawan Srimuang",      email:"noppawan.s@email.com",   phone:"+66 89 345 6780",   distance:"25K",  gender:"F", shirtSize:"XS", nationality:"TH", age:24, bloodType:"O-",  medicalConditions:"",                         emergencyContact:"+66 89 567 8901",  club:"",                          itraId:"" },
  { id:"p28", bibNo:"", name:"Jutamas Boonsong",       email:"jutamas.b@email.com",    phone:"+66 90 456 7891",   distance:"25K",  gender:"F", shirtSize:"S",  nationality:"TH", age:29, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 90 678 9012",  club:"",                          itraId:"" },
  { id:"p33", bibNo:"", name:"Chatchai Mongkol",       email:"chatchai.m@email.com",   phone:"+66 81 567 8902",   distance:"25K",  gender:"M", shirtSize:"M",  nationality:"TH", age:29, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+66 81 789 0123",  club:"",                          itraId:"" },
  { id:"p37", bibNo:"", name:"Hayashi Akiko",          email:"akiko.h@email.jp",       phone:"+81 70 1234 5679",  distance:"25K",  gender:"F", shirtSize:"XS", nationality:"JP", age:28, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+81 70 9876 5430", club:"",                          itraId:"" },
  { id:"p43", bibNo:"", name:"Inoue Emi",              email:"emi.i@email.jp",         phone:"+81 80 2345 6780",  distance:"25K",  gender:"F", shirtSize:"S",  nationality:"JP", age:27, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+81 80 8765 4319", club:"",                          itraId:"" },
  { id:"p49", bibNo:"", name:"Amanda Clark",           email:"amanda.c@email.com",     phone:"+1 555 901 2345",   distance:"25K",  gender:"F", shirtSize:"M",  nationality:"US", age:26, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+1 555 109 8765",  club:"",                          itraId:"" },
  { id:"p55", bibNo:"", name:"Priya Nair",             email:"priya.n@email.sg",       phone:"+65 8789 0123",     distance:"25K",  gender:"F", shirtSize:"S",  nationality:"SG", age:33, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+65 8210 9876",    club:"",                          itraId:"" },
  { id:"p63", bibNo:"", name:"Julia Hoffmann",         email:"julia.h@email.de",       phone:"+49 175 6789012",   distance:"25K",  gender:"F", shirtSize:"S",  nationality:"DE", age:30, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+49 176 6543210",  club:"",                          itraId:"" },
  { id:"p66", bibNo:"", name:"Emma Clarke",            email:"emma.c@email.au",        phone:"+61 433 456 789",   distance:"25K",  gender:"F", shirtSize:"S",  nationality:"AU", age:33, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+61 433 987 654",  club:"",                          itraId:"" },
  { id:"p68", bibNo:"", name:"Rachel Moore",           email:"rachel.m@email.au",      phone:"+61 444 567 890",   distance:"25K",  gender:"F", shirtSize:"M",  nationality:"AU", age:45, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+61 444 098 765",  club:"",                          itraId:"" },
  { id:"p70", bibNo:"", name:"Choi Jiyeon",            email:"jiyeon.c@email.kr",      phone:"+82 10 6789 0123",  distance:"25K",  gender:"F", shirtSize:"S",  nationality:"KR", age:27, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+82 10 3210 9876", club:"",                          itraId:"" },
  { id:"p77", bibNo:"", name:"Sophie Martin",          email:"sophie.m@email.fr",      phone:"+33 6 45 67 89 01", distance:"25K",  gender:"F", shirtSize:"S",  nationality:"FR", age:29, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+33 6 54 32 10 98",club:"",                        itraId:"" },
  { id:"p81", bibNo:"", name:"Chloe Lam",              email:"chloe.l@email.hk",       phone:"+852 9345 6789",    distance:"25K",  gender:"F", shirtSize:"S",  nationality:"HK", age:28, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+852 7654 3210",   club:"",                          itraId:"" },
  { id:"p85", bibNo:"", name:"Nurul Aina",             email:"aina@email.my",          phone:"+60 12 456 7890",   distance:"25K",  gender:"F", shirtSize:"S",  nationality:"MY", age:25, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+60 12 765 4321",  club:"",                          itraId:"" },
  { id:"p87", bibNo:"", name:"Maria Santos",           email:"maria.s@email.ph",       phone:"+63 918 345 6789",  distance:"25K",  gender:"F", shirtSize:"S",  nationality:"PH", age:27, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+63 918 765 4321", club:"",                          itraId:"" },
  { id:"p92", bibNo:"", name:"Nuttapong Apirak",       email:"nuttapong.a@email.com",  phone:"+66 86 900 6666",   distance:"25K",  gender:"M", shirtSize:"M",  nationality:"TH", age:26, bloodType:"O+",  medicalConditions:"",                         emergencyContact:"+66 86 666 7777",  club:"",                          itraId:"" },
  { id:"p96", bibNo:"", name:"Kanchanok Phakdeewong",  email:"kanchanok@email.com",    phone:"+66 87 900 7777",   distance:"25K",  gender:"F", shirtSize:"M",  nationality:"TH", age:35, bloodType:"A+",  medicalConditions:"",                         emergencyContact:"+66 87 777 8888",  club:"",                          itraId:"" },
  { id:"p99", bibNo:"", name:"Napat Suksiri",          email:"napat.s@email.com",      phone:"+66 88 900 8888",   distance:"25K",  gender:"M", shirtSize:"M",  nationality:"TH", age:28, bloodType:"B+",  medicalConditions:"",                         emergencyContact:"+66 88 888 9999",  club:"",                          itraId:"" },
];

export const mockDiscountCodes: DiscountCode[] = [
  {
    id: "dc1", code: "EARLYBIRD20", discount: 20, type: "percentage", usageLimit: 100, used: 67,
    validUntil: "2026-06-30", isActive: true, categories: [],
    usages: [
      { name: "Somchai Jaidee", email: "somchai.j@email.com", usedAt: "2026-01-15", orderId: "ORD-0012" },
      { name: "Malee Srisin", email: "malee.s@email.com", usedAt: "2026-01-18", orderId: "ORD-0041" },
      { name: "Wanchai Promma", email: "wanchai.p@email.com", usedAt: "2026-01-20", orderId: "ORD-0073" },
      { name: "Nuttaporn Chai", email: "nuttaporn.c@email.com", usedAt: "2026-01-22", orderId: "ORD-0088" },
    ],
  },
  {
    id: "dc2", code: "GROUPRUN", discount: 500, type: "fixed", usageLimit: 50, used: 12,
    validUntil: "2026-07-15", isActive: true, categories: ["100K", "50K"],
    usages: [
      { name: "Nattawut Kaewmanee", email: "nattawut.k@email.com", usedAt: "2026-02-01", orderId: "ORD-0120" },
      { name: "Panida Sukhon", email: "panida.s@email.com", usedAt: "2026-02-03", orderId: "ORD-0154" },
      { name: "Theerawat Boon", email: "theerawat.b@email.com", usedAt: "2026-02-05", orderId: "ORD-0162" },
    ],
  },
  {
    id: "dc3", code: "TRAIL2025", discount: 15, type: "percentage", usageLimit: 200, used: 45,
    validUntil: "2025-12-31", isActive: false, categories: ["25K"],
    usages: [
      { name: "Apinya Wongchai", email: "apinya.w@email.com", usedAt: "2025-10-12", orderId: "ORD-0205" },
    ],
  },
];

export const shirtSizeBreakdown = {
  XS: 12,
  S: 45,
  M: 89,
  L: 67,
  XL: 34,
  XXL: 8,
};

export const finisherShirtSizeBreakdown = {
  XS: 7,
  S: 28,
  M: 54,
  L: 41,
  XL: 20,
  XXL: 5,
};

export const shuttleBusSeats = {
  departure: 156,
  return: 142,
};

export const revenueData = [
  { date: "Jan 1", revenue: 45000 },
  { date: "Jan 5", revenue: 72000 },
  { date: "Jan 10", revenue: 125000 },
  { date: "Jan 15", revenue: 198000 },
  { date: "Jan 20", revenue: 340000 },
  { date: "Jan 25", revenue: 567000 },
  { date: "Jan 30", revenue: 847500 },
];

export const revenueWeeklyData = [
  { date: "Mon", revenue: 45000 },
  { date: "Tue", revenue: 62000 },
  { date: "Wed", revenue: 38000 },
  { date: "Thu", revenue: 91000 },
  { date: "Fri", revenue: 124000 },
  { date: "Sat", revenue: 210000 },
  { date: "Sun", revenue: 155000 },
];

export const revenueMonthlyData = [
  { date: "Week 1", revenue: 245000 },
  { date: "Week 2", revenue: 398000 },
  { date: "Week 3", revenue: 512000 },
  { date: "Week 4", revenue: 847500 },
];

export const ticketSalesData = [
  { name: "100K Early Bird", value: 100, color: "#E85D04" },
  { name: "100K Regular", value: 89, color: "#F97316" },
  { name: "100K Late", value: 12, color: "#FB923C" },
  { name: "50K Early Bird", value: 100, color: "#34D399" },
  { name: "50K Regular", value: 122, color: "#6EE7B7" },
];

export const mockCategoryFillRate = [
  { name: "100K Ultra", sold: 89, capacity: 100 },
  { name: "50K Trail", sold: 122, capacity: 150 },
  { name: "25K Fun Run", sold: 45, capacity: 200 },
  { name: "10K Sprint", sold: 198, capacity: 200 },
];

export const mockRecentActivity = [
  { id: "a1", type: "registration", message: "Sarah Johnson registered for 100K Ultra", time: "2 min ago" },
  { id: "a2", type: "payment", message: "Krit Pongpanich completed payment", time: "15 min ago" },
  { id: "a3", type: "cancellation", message: "Marcus Weber cancelled registration", time: "1 hr ago" },
  { id: "a4", type: "registration", message: "Tanaka Yuki registered for 50K Trail", time: "2 hr ago" },
  { id: "a5", type: "refund", message: "Lisa Anderson requested a refund", time: "3 hr ago" },
];
