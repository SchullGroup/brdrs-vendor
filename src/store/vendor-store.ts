import { create } from "zustand";

// MOCK: holds dummy data until a backend/API exists. Slices are added per
// screen as their data shapes are agreed.

// "declined" isn't in the designs: it's where Decline request on 11 leaves a booking.
export type BookingStatus = "requested" | "group_request" | "confirmed" | "no_show" | "declined";
export type PayoutStatus = "pending" | "processing" | "completed";

export type Session = {
  currentBranchId: string; // fixed to the main branch; no branch switcher
  user: { name: string; initials: string };
};

export type VendorType = "restaurant" | "lounge" | "event_venue";

// MOCK: placeholder lists until BRDRS defines its vendor types and categories.
// The first category is the default when the vendor type changes.
export const vendorCategories: Record<VendorType, string[]> = {
  restaurant: ["West African dining", "Continental", "Asian", "Seafood", "Grill & barbecue", "Café & brunch"],
  lounge: ["Cocktail bar", "Rooftop lounge", "Wine bar"],
  event_venue: ["Banquet hall", "Garden venue", "Private dining room"],
};

// MOCK: only Nigeria until BRDRS lists the countries it operates in.
export const countries = ["Nigeria"];

export type BusinessProfile = {
  name: string;
  vendorType: VendorType;
  category: string; // one of vendorCategories[vendorType]
  description: string;
  phone: string;
  email: string;
};

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const weekdays: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export type OpeningHours = { opensAt: string; closesAt: string }; // "11:00", 24-hour, Africa/Lagos

export type BranchStatus = "live" | "draft";

export type Amenity =
  | "step_free_access"
  | "accessible_restroom"
  | "high_chairs"
  | "outdoor_seating"
  | "wifi"
  | "parking";

export type DiscoveryTag =
  | "family_friendly"
  | "diaspora_owned"
  | "vegetarian_options"
  | "halal_options"
  | "local_cuisine"
  | "live_music";

export type Branch = {
  id: string;
  name: string;
  address: { street: string; city: string; country: string };
  coordinates: { lat: number; lng: number } | null;
  status: BranchStatus;
  hours: Record<Weekday, OpeningHours | null>; // null = closed that day
  capacityPerSlot: number; // guests
  managerId: string | null; // StaffMember.id
  verifiedOn: string | null; // ISO date BRDRS approved the documents
  amenities: Amenity[];
  tags: DiscoveryTag[];
};

// A branch's photos are in display order; its first image is the cover.
export type BranchPhoto = {
  id: string;
  branchId: string;
  kind: "image" | "video";
  caption: string;
  fileName: string | null;
  fileSize: number | null; // bytes
  fileUrl: string | null; // object URL, only for files picked this session
};

export type StaffRole = "owner" | "manager" | "front_desk";

export type StaffMember = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  status: "active" | "invited";
  branchIds: string[]; // ignored for owners, who see all branches
};

export type StaffEdits = Pick<StaffMember, "name" | "email" | "role" | "branchIds">;

export type AccessLevel = "full" | "edit" | "view" | "none";

// MOCK: BRDRS's fixed role permissions, as screen 09 shows them. Display only: nothing
// in the portal enforces them yet.
export const rolePermissions: { area: string; access: Record<StaffRole, AccessLevel> }[] = [
  { area: "Bookings & guest requests", access: { owner: "full", manager: "full", front_desk: "full" } },
  { area: "Listing & availability", access: { owner: "full", manager: "edit", front_desk: "view" } },
  { area: "Payments & reports", access: { owner: "full", manager: "view", front_desk: "none" } },
  { area: "Staff, bank & agreement", access: { owner: "full", manager: "none", front_desk: "none" } },
];

// Authorized while the booking is a request; captured when the vendor accepts;
// released when they decline. A captured payment can later be disputed by the guest.
export type PaymentStatus = "authorized" | "captured" | "released" | "disputed";

export type PaymentMethod = "brdrs_wallet" | "card";

// MOCK: the designs' illustrative BRDRS fee, as a percentage of the booking value. It is not a
// BRDRS commission policy: the real fee will come from BRDRS with each transaction. Always show
// fees worked out from it as illustrative.
export const illustrativeFeePercent = 10;

export type BookingItem = {
  name: string;
  quantity: number;
  unit: "guest" | "portion";
  unitPrice: number; // whole naira, as booked
};

export type Table = { name: string; seats: number }; // "Table 04"

// A new time the vendor offered for a request. The booking keeps its own time until the guest accepts.
export type RescheduleProposal = {
  startsAt: string;
  endsAt: string;
  tables: Table[];
  reason: string; // "" = none given
  message: string | null; // null = the guest wasn't notified
  sentAt: string;
};

// A booking made through a BRDRS Group Trip. "Group request" is its status while pending.
export type GroupDetails = {
  tripId: string; // "GT-208"
  tripName: string;
  organizer: string;
  area: string | null; // null = not assigned yet
  kitchenNote: string;
};

export type Booking = {
  id: string; // "SK-1048"
  branchId: string;
  name: string; // guest name, or the group name for group requests
  email: string;
  phone: string;
  startsAt: string; // ISO date-time, Africa/Lagos
  endsAt: string;
  partySize: number;
  status: BookingStatus;
  tables: Table[]; // [] = none assigned yet; a group can take several
  requests: { dietary: string; accessibility: string; occasion: string }; // "" = none
  items: BookingItem[]; // the payment amount is their total
  payment: PaymentStatus;
  paymentMethod: PaymentMethod;
  requestedAt: string; // ISO date-time the guest sent the request
  requestEmailDelivered: boolean;
  decidedAt: string | null; // ISO date-time the vendor accepted or declined
  proposal: RescheduleProposal | null;
  group: GroupDetails | null;
};

// Guest messages (Bookings → Policies & messages), not vendor alerts (Settings → Notifications).
export type GuestMessages = {
  confirmation: { enabled: boolean; email: boolean; inApp: boolean; message: string };
  reminder: { enabled: boolean; hoursBefore: number; email: boolean; inApp: boolean; sms: boolean; message: string };
};

export type Service = "lunch" | "dinner";

// A branch's bookable inventory. Guests per slot is the branch's capacityPerSlot.
export type Availability = {
  durationMinutes: number; // how long a reservation holds its seats
  slots: Record<Service, string[]>; // start times, "18:00", Africa/Lagos
  tables: Table[];
};

export type DateBlock = {
  id: string;
  branchId: string;
  from: string; // ISO dates, inclusive
  to: string;
  times: { from: string; to: string } | null; // null = the whole day
  reason: string;
};

// MOCK: placeholder dining areas until branches have their own.
export const diningAreas = ["Main dining room", "Outdoor terrace", "Private dining room"];

// MOCK: static example of the hotel room block screen 14 shows. Display only: BRDRS has no
// hotel vendor type yet.
export const hotelGroupExample = { roomType: "Standard double", rooms: 6, guests: 12 };

// Where a payout goes: "Access Bank · Sahara Kitchen Ltd · Account ending 8821".
export type PayoutAccount = { kind: "bank" | "mobile_money"; name: string; holder: string; last4: string };

// A batch of captured payments for the bookings in its period, paid out together (NGN).
export type Payout = {
  id: string; // "PO-1002"
  periodStart: string; // ISO dates, inclusive, by booking date
  periodEnd: string;
  gross: number; // whole naira
  fee: number; // BRDRS fee; net = gross - fee
  status: PayoutStatus;
  queuedAt: string | null; // ISO date-times; null while pending
  processingAt: string | null;
  completesOn: string | null; // ISO date: expected while processing, paid on when completed; null while pending
  account: PayoutAccount | null; // null while pending: it goes to the current NGN payout account
};

export type Currency = "NGN" | "USD";
export const currencies: Currency[] = ["NGN", "USD"];

// MOCK: placeholder lists until BRDRS lists the banks and wallets it pays out to.
export const banks = ["Access Bank", "First Bank", "GTBank", "Kuda", "UBA", "Wema Bank", "Zenith Bank"];
export const walletProviders = ["Moniepoint", "MTN MoMo", "OPay", "PalmPay"];

export type BankAccount = {
  bank: string;
  holder: string;
  accountNumber: string; // 10-digit NUBAN
  verified: boolean; // BRDRS checks a new or changed account before paying into it
};

export type MobileWallet = { provider: string; phone: string; holder: string }; // phone "+2348123456789"; NGN only

export type PayoutFrequency = "daily" | "weekly" | "monthly";

export type PayoutSchedule = {
  frequency: PayoutFrequency;
  weekday: Weekday; // for weekly payouts
  monthDay: number; // 1–28, for monthly payouts
};

export type PayoutSettings = {
  schedule: PayoutSchedule;
  bankAccounts: Partial<Record<Currency, BankAccount>>; // NGN is always linked
  mobileWallet: MobileWallet | null;
  ngnDestination: "bank" | "mobile_money"; // USD payouts always go to the USD bank account
};

// A file the vendor attached. fileUrl is an object URL, only for files picked this session.
export type CaseFile = { fileName: string; fileSize: number; fileUrl: string | null };

// A guest asks the vendor for money back on a captured payment.
export type RefundCase = {
  kind: "refund";
  id: string; // "RF-201"
  bookingId: string;
  openedAt: string; // ISO date-time
  reason: string; // one of refundReasons
  guestMessage: string;
  amount: number; // whole naira: what the guest asked for, then what was refunded
  status: "requested" | "refunded" | "declined";
};

// A guest challenges a captured charge with their bank. The payment is disputed and its net
// held out of payouts while the case is open. The whole booking value is in dispute.
export type DisputeCase = {
  kind: "dispute";
  id: string; // "DP-202"
  bookingId: string;
  openedAt: string;
  reason: string;
  respondBy: string; // ISO date
  // Under review once the vendor responds; nothing in the portal decides it. Accepted gives the guest their money back.
  status: "response_due" | "under_review" | "accepted";
  response: string; // "" until the vendor responds
  evidence: CaseFile[];
  respondedAt: string | null;
};

export type PaymentCase = RefundCase | DisputeCase;
export type CaseStatus = PaymentCase["status"];

// MOCK: placeholder refund reasons until BRDRS defines them.
export const refundReasons = ["Cancelled in time", "One meal not served", "Service issue", "Charged in error", "Goodwill gesture"];

// MOCK: weekly figures BRDRS will report per branch. Weeks run Monday to Sunday, Africa/Lagos.
export type WeeklyTrend = {
  weekStart: string; // ISO date, a Monday
  bookings: number; // completed restaurant reservations
  gross: number; // whole naira, before fees and refunds
};

export type Insights = {
  weeks: WeeklyTrend[]; // the last four complete weeks, oldest first
  // Completed bookings over those weeks by start time ("19:30") and weekday. Sums to the weeks' bookings.
  peakDemand: { time: string; bookings: Record<Weekday, number> }[];
};

export type DocumentType = "business_license" | "tax_id";
export type DocumentStatus = "not_submitted" | "pending_review" | "approved";

export type BranchDocument = {
  branchId: string;
  type: DocumentType;
  status: DocumentStatus;
  referenceNumber: string | null; // registration number / TIN entered on upload
  fileName: string | null;
  fileSize: number | null; // bytes
  fileUrl: string | null; // object URL, only for files picked this session
  uploadedOn: string | null; // ISO date
};

// Every branch needs these, in this order.
export const requiredDocuments: DocumentType[] = ["business_license", "tax_id"];

export type VerificationStatus = "approved" | "awaiting_submission" | "in_review";

// A branch's verification follows from its documents (see .scratch/listing/spec.md).
export function verificationStatus(docs: BranchDocument[]): VerificationStatus {
  if (docs.every((d) => d.status === "approved")) return "approved";
  if (docs.some((d) => d.status === "not_submitted")) return "awaiting_submission";
  return "in_review";
}

// MOCK: placeholder menu categories until BRDRS defines them.
export type MenuCategory = "starter" | "main_course" | "set_menu" | "dessert" | "drinks";
export type DietaryTag = "vegetarian" | "gluten_free" | "spicy";

// Set menus are priced and limited per guest; everything else per portion (screen 04's footnote).
export const pricedPerGuest = (category: MenuCategory) => category === "set_menu";

export type MenuItem = {
  id: string;
  branchId: string; // each item belongs to one branch
  name: string;
  category: MenuCategory;
  description: string;
  price: number; // whole naira, per guest or per portion (pricedPerGuest)
  limit: number; // guests per slot, or portions per day (pricedPerGuest)
  days: Weekday[]; // the days it's served
  preOrder: boolean;
  status: "active" | "draft"; // "Show on public menu": active = shown
  allergens: string;
  dietary: DietaryTag[];
  // Only for photos picked this session: the file stays in the browser, behind an object URL.
  photo: { fileName: string; fileSize: number; fileUrl: string } | null;
};

// MOCK: static examples of the Hotel and Tour setups screens 04 and 05 show. Display only:
// BRDRS has no hotel or tour vendor types yet (.scratch/listing-products/spec.md).
export const roomTypeExamples = [
  { name: "Standard double", nightlyRate: 85000, rooms: 8, adults: 2, details: "2 adults · Double bed · Check-in 14:00 / out 11:00." },
  { name: "Family suite", nightlyRate: 140000, rooms: 3, adults: 4, details: "4 adults · Two double beds · Check-in 14:00 / out 11:00." },
];
export const tourPackageExamples = [
  { name: "Lagos heritage walk", pricePerGuest: 25000, guestsPerSlot: 12, details: "2 hours · Departs 09:00 / 14:00 · Meet at Freedom Park. Includes a local guide." },
  { name: "Coastal day tour", pricePerGuest: 45000, guestsPerSlot: 8, details: "8 hours · Departs 08:00 · Hotel pickup in Lagos Island." },
];

// A guest's review of a branch, with the vendor's public response.
export type Review = {
  id: string;
  branchId: string;
  guestName: string;
  rating: number; // 1–5 stars
  comment: string;
  postedAt: string; // ISO date-time
  response: { text: string; respondedAt: string } | null; // null = awaiting reply
};

// Vendor alerts (Settings → Notifications), not guest messages (Bookings → Policies & messages).
export type AlertEvent =
  | "booking_request"
  | "group_request"
  | "cancellation_reply"
  | "special_request"
  | "payout_update"
  | "refund_dispute"
  | "new_review"
  | "verification_agreement";
export type AlertChannel = "inApp" | "email" | "sms";

export type VendorAlerts = {
  events: Record<AlertEvent, Record<AlertChannel, boolean>>;
  email: string;
  smsPhone: string; // "+2348005550142"; "" = none, allowed while no alert goes by SMS
  timeZone: string; // one of timeZones
  urgentImmediately: boolean;
};

// MOCK: Lagos only until BRDRS says which time zones vendors can pick.
export const timeZones = [{ id: "Africa/Lagos", label: "Africa/Lagos · WAT (UTC+1)" }];

// MOCK: BRDRS's vendor success team, as screen 24 shows it.
export const vendorSuccess = { email: "support@brdrs.com", phone: "+234 800 555 0199", hours: "Mon–Fri · 09:00–18:00 WAT" };

// MOCK: placeholder topics until BRDRS defines them.
export const supportTopics = ["Bookings", "Payments & payouts", "Listing & verification", "Staff & account", "Agreement", "Something else"];

export type SupportRequest = {
  id: string; // "VS-320"
  topic: string; // one of supportTopics
  reference: string; // a booking, transaction or payout ID; "" = none
  subject: string;
  message: string;
  attachment: CaseFile | null;
  sentAt: string; // ISO date-time
  status: "open" | "resolved"; // BRDRS resolves requests
};

export type SupportRequestInput = Pick<SupportRequest, "topic" | "reference" | "subject" | "message" | "attachment">;

// The business's signed agreement with BRDRS.
export type VendorAgreement = {
  legalName: string;
  version: string;
  signedOn: string; // ISO dates
  renewsOn: string;
  signatory: string;
  status: "active"; // the only status the designs show
};

// Charges are a percentage of the booking value; 0 = no charge.
export type BookingPolicy = {
  freeCancellationHours: number;
  lateCancellationPercent: number;
  noShowPercent: number;
  noShowGraceMinutes: number;
  customerPolicy: string; // the wording guests see
  showBeforeBooking: boolean;
  group: { freeCancellationHours: number; lateCancellationPercent: number; minGuests: number };
};

// What the vendor edits on a branch; status and verification come from BRDRS.
export type BranchEdits = Omit<Branch, "id" | "status" | "verifiedOn">;
// What the Locations form fills in for a new branch; the rest starts empty.
export type BranchInput = Omit<BranchEdits, "coordinates" | "amenities" | "tags">;

type VendorState = {
  session: Session;
  business: BusinessProfile;
  branches: Branch[];
  staff: StaffMember[];
  documents: BranchDocument[];
  photos: BranchPhoto[];
  menuItems: MenuItem[];
  reviews: Review[];
  vendorAlerts: Record<string, VendorAlerts>; // by branch id
  supportRequests: SupportRequest[]; // newest first
  agreement: VendorAgreement;
  bookingPolicy: BookingPolicy;
  bookings: Booking[];
  guestMessages: GuestMessages;
  availability: Record<string, Availability>; // by branch id
  dateBlocks: DateBlock[];
  payouts: Payout[]; // newest first
  payoutSettings: PayoutSettings;
  paymentCases: PaymentCase[];
  insights: Record<string, Insights>; // by branch id; missing = no data yet
  updateBusiness: (profile: BusinessProfile) => void;
  updateBranch: (id: string, edits: Partial<BranchEdits>) => void;
  addBranch: (input: BranchInput) => string; // returns the new branch's id
  submitDocument: (branchId: string, type: DocumentType, referenceNumber: string, file: File) => void;
  replacePhotos: (branchId: string, photos: BranchPhoto[]) => void;
  saveMenuItem: (item: MenuItem) => void; // adds it, or replaces the stored item with its id
  updateStaff: (id: string, edits: StaffEdits) => void;
  inviteStaff: (email: string, role: Exclude<StaffRole, "owner">) => void;
  deactivateStaff: (id: string) => void;
  acceptBooking: (id: string, allocation?: Partial<Pick<Booking, "tables" | "group">>) => void;
  declineBooking: (id: string) => void;
  proposeReschedule: (id: string, proposal: RescheduleProposal) => void;
  saveAvailability: (branchId: string, capacityPerSlot: number, availability: Availability) => void;
  addDateBlock: (block: Omit<DateBlock, "id">) => void;
  removeDateBlock: (id: string) => void;
  saveBookingSettings: (policy: BookingPolicy, messages: GuestMessages) => void;
  savePayoutSchedule: (schedule: PayoutSchedule) => void;
  saveBankAccount: (currency: Currency, account: BankAccount) => void;
  saveNgnDestination: (destination: PayoutSettings["ngnDestination"]) => void;
  linkMobileWallet: (wallet: MobileWallet) => void;
  issueRefund: (id: string, amount: number, reason: string) => void;
  declineRefund: (id: string) => void;
  respondToDispute: (id: string, response: string, evidence: CaseFile[]) => void;
  acceptDispute: (id: string) => void;
  respondToReview: (id: string, text: string) => void; // posts or replaces the public response
  saveVendorAlerts: (branchId: string, alerts: VendorAlerts) => void;
  sendSupportRequest: (input: SupportRequestInput) => string; // returns the new request's id
};

export const selectCurrentBranch = (s: VendorState) => s.branches.find((b) => b.id === s.session.currentBranchId);

const unsubmitted = (branchId: string, type: DocumentType): BranchDocument => ({
  branchId,
  type,
  status: "not_submitted",
  referenceNumber: null,
  fileName: null,
  fileSize: null,
  fileUrl: null,
  uploadedOn: null,
});

// Dummy dates are relative to the real today in Lagos, so the overview always has data.
export function lagosDate(offsetDays: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const at = (offsetDays: number, time: string) => `${lagosDate(offsetDays)}T${time}:00+01:00`;

// The Monday starting the week offsetWeeks from this one (Africa/Lagos), as an ISO date.
function weekStart(offsetWeeks: number) {
  const sinceMonday = (new Date(`${lagosDate(0)}T00:00:00Z`).getUTCDay() + 6) % 7;
  return lagosDate(offsetWeeks * 7 - sinceMonday);
}

const byWeekday = (counts: number[]) => Object.fromEntries(weekdays.map((d, i) => [d, counts[i]])) as Record<Weekday, number>;

// A staff member who leaves, or stops being a manager, no longer manages any branch.
const withoutManager = (branches: Branch[], staffId: string) =>
  branches.map((b) => (b.managerId === staffId ? { ...b, managerId: null } : b));

const noAvailability: Availability = { durationMinutes: 90, slots: { lunch: [], dinner: [] }, tables: [] };

const allDays = (hours: OpeningHours) =>
  Object.fromEntries(weekdays.map((d) => [d, hours])) as Branch["hours"];

export const useVendorStore = create<VendorState>()((set) => ({
  updateBusiness: (profile) => set({ business: profile }),
  updateBranch: (id, edits) =>
    set((s) => ({ branches: s.branches.map((b) => (b.id === id ? { ...b, ...edits } : b)) })),
  addBranch: (input) => {
    const id = `branch-${Date.now()}`;
    set((s) => ({
      branches: [...s.branches, { ...input, id, coordinates: null, status: "draft", verifiedOn: null, amenities: [], tags: [] }],
      documents: [...s.documents, ...requiredDocuments.map((type) => unsubmitted(id, type))],
      availability: { ...s.availability, [id]: noAvailability },
    }));
    return id;
  },
  // Nothing is uploaded: the file stays in the browser, behind an object URL.
  submitDocument: (branchId, type, referenceNumber, file) =>
    set((s) => ({
      documents: s.documents.map((d) => {
        if (d.branchId !== branchId || d.type !== type) return d;
        if (d.fileUrl) URL.revokeObjectURL(d.fileUrl); // the replaced file can't be opened any more
        return {
          ...d,
          status: "pending_review",
          referenceNumber,
          fileName: file.name,
          fileSize: file.size,
          fileUrl: URL.createObjectURL(file),
          uploadedOn: lagosDate(0),
        };
      }),
    })),
  replacePhotos: (branchId, photos) =>
    set((s) => {
      const kept = new Set(photos.map((p) => p.id));
      for (const p of s.photos) {
        // A removed photo's file can't be shown any more.
        if (p.branchId === branchId && !kept.has(p.id) && p.fileUrl) URL.revokeObjectURL(p.fileUrl);
      }
      return { photos: [...s.photos.filter((p) => p.branchId !== branchId), ...photos] };
    }),
  saveMenuItem: (item) =>
    set((s) => {
      const old = s.menuItems.find((m) => m.id === item.id);
      // A replaced photo's file can't be shown any more.
      if (old?.photo && old.photo.fileUrl !== item.photo?.fileUrl) URL.revokeObjectURL(old.photo.fileUrl);
      return { menuItems: old ? s.menuItems.map((m) => (m.id === item.id ? item : m)) : [...s.menuItems, item] };
    }),
  updateStaff: (id, edits) =>
    set((s) => ({
      staff: s.staff.map((m) => (m.id === id ? { ...m, ...edits } : m)),
      // Only managers can manage a branch (Locations lists managers only).
      branches: edits.role === "manager" ? s.branches : withoutManager(s.branches, id),
    })),
  // New staff get the current branch; their name comes from the account they create.
  inviteStaff: (email, role) =>
    set((s) => ({
      staff: [
        ...s.staff,
        { id: `staff-${crypto.randomUUID()}`, name: "", email, role, status: "invited", branchIds: [s.session.currentBranchId] },
      ],
    })),
  deactivateStaff: (id) =>
    set((s) => ({ staff: s.staff.filter((m) => m.id !== id), branches: withoutManager(s.branches, id) })),
  // Deciding at the booked time ends any open reschedule proposal.
  acceptBooking: (id, allocation) =>
    set((s) => ({
      bookings: s.bookings.map((b) =>
        b.id === id
          ? { ...b, ...allocation, status: "confirmed", payment: "captured", decidedAt: new Date().toISOString(), proposal: null }
          : b,
      ),
    })),
  declineBooking: (id) =>
    set((s) => ({
      bookings: s.bookings.map((b) =>
        b.id === id
          ? { ...b, status: "declined", payment: "released", decidedAt: new Date().toISOString(), proposal: null }
          : b,
      ),
    })),
  proposeReschedule: (id, proposal) =>
    set((s) => ({ bookings: s.bookings.map((b) => (b.id === id ? { ...b, proposal } : b)) })),
  saveAvailability: (branchId, capacityPerSlot, availability) =>
    set((s) => ({
      branches: s.branches.map((b) => (b.id === branchId ? { ...b, capacityPerSlot } : b)),
      availability: { ...s.availability, [branchId]: availability },
    })),
  addDateBlock: (block) =>
    set((s) => ({ dateBlocks: [...s.dateBlocks, { ...block, id: `block-${crypto.randomUUID()}` }] })),
  removeDateBlock: (id) => set((s) => ({ dateBlocks: s.dateBlocks.filter((b) => b.id !== id) })),
  saveBookingSettings: (policy, messages) => set({ bookingPolicy: policy, guestMessages: messages }),
  savePayoutSchedule: (schedule) => set((s) => ({ payoutSettings: { ...s.payoutSettings, schedule } })),
  saveBankAccount: (currency, account) =>
    set((s) => ({
      payoutSettings: { ...s.payoutSettings, bankAccounts: { ...s.payoutSettings.bankAccounts, [currency]: account } },
    })),
  saveNgnDestination: (ngnDestination) => set((s) => ({ payoutSettings: { ...s.payoutSettings, ngnDestination } })),
  linkMobileWallet: (mobileWallet) => set((s) => ({ payoutSettings: { ...s.payoutSettings, mobileWallet } })),
  issueRefund: (id, amount, reason) =>
    set((s) => ({
      paymentCases: s.paymentCases.map((c) =>
        c.id === id && c.kind === "refund" ? { ...c, amount, reason, status: "refunded" } : c,
      ),
    })),
  declineRefund: (id) =>
    set((s) => ({
      paymentCases: s.paymentCases.map((c) => (c.id === id && c.kind === "refund" ? { ...c, status: "declined" } : c)),
    })),
  respondToDispute: (id, response, evidence) =>
    set((s) => ({
      paymentCases: s.paymentCases.map((c) =>
        c.id === id && c.kind === "dispute"
          ? { ...c, response, evidence, status: "under_review", respondedAt: new Date().toISOString() }
          : c,
      ),
    })),
  // The guest gets the charge back, so nothing is held any more: the payment is captured, fully refunded.
  acceptDispute: (id) =>
    set((s) => {
      const dispute = s.paymentCases.find((c) => c.id === id);
      return {
        paymentCases: s.paymentCases.map((c) => (c.id === id && c.kind === "dispute" ? { ...c, status: "accepted" } : c)),
        bookings: s.bookings.map((b) => (b.id === dispute?.bookingId ? { ...b, payment: "captured" } : b)),
      };
    }),
  respondToReview: (id, text) =>
    set((s) => ({
      reviews: s.reviews.map((r) => (r.id === id ? { ...r, response: { text, respondedAt: new Date().toISOString() } } : r)),
    })),
  saveVendorAlerts: (branchId, alerts) => set((s) => ({ vendorAlerts: { ...s.vendorAlerts, [branchId]: alerts } })),
  // Nothing is sent: the request is only added to the list, as Open.
  sendSupportRequest: (input) => {
    let id = "";
    set((s) => {
      id = `VS-${Math.max(0, ...s.supportRequests.map((r) => Number(r.id.slice(3)))) + 1}`;
      return { supportRequests: [{ ...input, id, sentAt: new Date().toISOString(), status: "open" }, ...s.supportRequests] };
    });
    return id;
  },
  bookings: ([
    {
      id: "SK-1035",
      name: "Ife Bello",
      email: "ife.bello@example.com",
      phone: "+234 808 555 0139",
      startsAt: at(-8, "19:30"),
      endsAt: at(-8, "21:00"),
      partySize: 2,
      status: "confirmed",
      tables: [{ name: "Table 06", seats: 2 }],
      requests: { dietary: "", accessibility: "", occasion: "" },
      items: [{ name: "Dinner set menu", quantity: 2, unit: "guest", unitPrice: 12000 }],
      payment: "captured",
      requestedAt: at(-12, "13:10"),
      requestEmailDelivered: true,
      decidedAt: at(-12, "13:40"),
    },
    {
      id: "SK-1039",
      name: "Daniel Mensah",
      email: "daniel.mensah@example.com",
      phone: "+234 805 555 0161",
      startsAt: at(-2, "19:00"),
      endsAt: at(-2, "20:30"),
      partySize: 2,
      status: "no_show",
      tables: [{ name: "Table 07", seats: 2 }],
      requests: { dietary: "", accessibility: "", occasion: "" },
      items: [{ name: "Dinner set menu", quantity: 2, unit: "guest", unitPrice: 12000 }],
      payment: "captured",
      requestedAt: at(-5, "14:20"),
      requestEmailDelivered: true,
      decidedAt: at(-5, "15:02"),
    },
    {
      id: "SK-1040",
      name: "Daniel Okoro",
      email: "daniel.okoro@example.com",
      phone: "+234 806 555 0175",
      startsAt: at(-1, "19:30"),
      endsAt: at(-1, "21:00"),
      partySize: 2,
      status: "confirmed",
      tables: [{ name: "Table 08", seats: 2 }],
      requests: { dietary: "", accessibility: "", occasion: "" },
      items: [{ name: "Dinner set menu", quantity: 2, unit: "guest", unitPrice: 12000 }],
      payment: "disputed",
      requestedAt: at(-4, "11:15"),
      requestEmailDelivered: true,
      decidedAt: at(-4, "11:48"),
    },
    {
      id: "SK-1041",
      name: "Sade Afolabi",
      email: "sade.afolabi@example.com",
      phone: "+234 804 555 0152",
      startsAt: at(-3, "19:00"),
      endsAt: at(-3, "20:30"),
      partySize: 2,
      status: "confirmed",
      tables: [{ name: "Table 09", seats: 2 }],
      requests: { dietary: "", accessibility: "", occasion: "" },
      items: [{ name: "Dinner set menu", quantity: 2, unit: "guest", unitPrice: 12000 }],
      payment: "captured",
      paymentMethod: "brdrs_wallet",
      requestedAt: at(-6, "12:30"),
      requestEmailDelivered: true,
      decidedAt: at(-6, "13:05"),
    },
    {
      id: "SK-1042",
      name: "Adele Martins",
      email: "adele.martins@example.com",
      phone: "+234 809 555 0127",
      startsAt: at(0, "12:30"),
      endsAt: at(0, "14:00"),
      partySize: 4,
      status: "confirmed",
      tables: [{ name: "Table 02", seats: 4 }],
      requests: { dietary: "", accessibility: "", occasion: "" },
      items: [{ name: "Jollof rice bowl", quantity: 4, unit: "portion", unitPrice: 6500 }],
      payment: "captured",
      paymentMethod: "brdrs_wallet",
      requestedAt: at(-3, "10:05"),
      requestEmailDelivered: true,
      decidedAt: at(-3, "10:40"),
    },
    {
      id: "SK-1043",
      name: "Kofi Owusu",
      email: "kofi.owusu@example.com",
      phone: "+234 807 555 0193",
      startsAt: at(0, "19:00"),
      endsAt: at(0, "20:30"),
      partySize: 2,
      status: "confirmed",
      tables: [{ name: "Table 07", seats: 2 }],
      requests: { dietary: "", accessibility: "", occasion: "Anniversary dinner." },
      items: [{ name: "Dinner set menu", quantity: 2, unit: "guest", unitPrice: 12000 }],
      payment: "captured",
      requestedAt: at(-1, "18:30"),
      requestEmailDelivered: true,
      decidedAt: at(-1, "19:10"),
    },
    {
      id: "SK-1048",
      name: "Nneoma Ibe",
      email: "nneoma.ibe@example.com",
      phone: "+234 803 555 0184",
      startsAt: at(2, "19:30"),
      endsAt: at(2, "21:00"),
      partySize: 6,
      status: "requested",
      tables: [{ name: "Table 04", seats: 6 }],
      requests: {
        dietary: "One guest has a nut allergy. Please confirm a nut-free preparation area.",
        accessibility: "Step-free route to the table and a high chair ready on arrival.",
        occasion: "Birthday dinner. “A quiet table near the window would be lovely.”",
      },
      items: [{ name: "Dinner set menu", quantity: 6, unit: "guest", unitPrice: 12000 }],
      payment: "authorized",
      requestedAt: at(-1, "09:12"),
      requestEmailDelivered: true,
      decidedAt: null,
    },
    {
      id: "SK-1051",
      name: "Lagos Homecoming",
      email: "amara.okafor@example.com",
      phone: "+234 802 555 0117",
      startsAt: at(3, "13:00"),
      endsAt: at(3, "14:30"),
      partySize: 12,
      status: "group_request",
      tables: [],
      requests: {
        dietary: "2 vegetarian meals · 1 nut allergy",
        accessibility: "Step-free access for one guest",
        occasion: "“Please seat the group together. This is our first lunch after arriving in Lagos.”",
      },
      items: [{ name: "Jollof rice bowl", quantity: 12, unit: "portion", unitPrice: 6500 }],
      payment: "authorized",
      requestedAt: at(-1, "16:45"),
      requestEmailDelivered: true,
      decidedAt: null,
      group: { tripId: "GT-208", tripName: "Lagos Homecoming", organizer: "Amara Okafor", area: null, kitchenNote: "" },
    },
  ] satisfies (Omit<Booking, "branchId" | "proposal" | "group" | "paymentMethod"> &
    Partial<Pick<Booking, "group" | "paymentMethod">>)[]).map((b) => ({
    proposal: null,
    group: null,
    paymentMethod: "card" as const,
    ...b,
    branchId: "lagos-main",
  })),
  guestMessages: {
    confirmation: {
      enabled: true,
      email: true,
      inApp: true,
      message:
        "Hi {first_name}, your table for {party_size} at Sahara Kitchen is confirmed for {date} at {time}. Find us at 12 Marina, Lagos Island. View or cancel your booking in BRDRS.",
    },
    reminder: {
      enabled: true,
      hoursBefore: 24,
      email: true,
      inApp: true,
      sms: false,
      message:
        "We look forward to welcoming you tomorrow at {time}. Your booking is {booking_id}. Let us know if your plans change.",
    },
  },
  availability: {
    "lagos-main": {
      durationMinutes: 90,
      slots: { lunch: ["12:00", "13:30", "15:00"], dinner: ["18:00", "19:30", "21:00"] },
      // Numbered as the bookings use them: four-person 01–03, six-person 04–05, two-person 06–09.
      tables: [
        ...["01", "02", "03"].map((n) => ({ name: `Table ${n}`, seats: 4 })),
        ...["04", "05"].map((n) => ({ name: `Table ${n}`, seats: 6 })),
        ...["06", "07", "08", "09"].map((n) => ({ name: `Table ${n}`, seats: 2 })),
      ],
    },
    "abuja-outlet": noAvailability,
  },
  dateBlocks: [
    {
      id: "block-private-lunch",
      branchId: "lagos-main",
      from: lagosDate(11),
      to: lagosDate(11),
      times: { from: "12:00", to: "16:30" },
      reason: "Private lunch",
    },
    {
      id: "block-holiday",
      branchId: "lagos-main",
      from: lagosDate(31),
      to: lagosDate(33),
      times: null,
      reason: "Holiday closure",
    },
  ],
  menuItems: ([
    {
      id: "jollof-rice-bowl",
      name: "Jollof rice bowl",
      category: "main_course",
      description: "Smoky tomato jollof rice with grilled chicken and fried plantain.",
      price: 6500,
      limit: 40,
      days: weekdays,
      preOrder: true,
      status: "active",
      allergens: "Contains soy. Prepared in a kitchen that handles nuts.",
      dietary: ["spicy"],
    },
    {
      id: "suya-skewers",
      name: "Suya skewers",
      category: "starter",
      description: "Fire-grilled beef suya with yaji spice, sliced onion and tomato.",
      price: 4000,
      limit: 30,
      days: weekdays,
      preOrder: true,
      status: "active",
      allergens: "Contains peanuts.",
      dietary: ["gluten_free", "spicy"],
    },
    {
      id: "dinner-set-menu",
      name: "Dinner set menu",
      category: "set_menu",
      description: "Three courses chosen by the chef, served from 18:00.",
      price: 12000,
      limit: 32,
      days: weekdays,
      preOrder: false,
      status: "active",
      allergens: "Ask staff about allergens in the day's courses.",
      dietary: [],
    },
    {
      id: "weekend-brunch",
      name: "Weekend brunch",
      category: "set_menu",
      description: "Small plates, pastries and fresh juice, served 11:00–15:00.",
      price: 12000,
      limit: 32,
      days: ["sat", "sun"],
      preOrder: false,
      status: "active",
      allergens: "Contains gluten, eggs and dairy.",
      dietary: [],
    },
    {
      id: "plantain-and-beans",
      name: "Plantain & beans",
      category: "main_course",
      description: "Slow-cooked honey beans with fried sweet plantain.",
      price: 5500,
      limit: 20,
      days: weekdays,
      preOrder: true,
      status: "draft",
      allergens: "",
      dietary: ["vegetarian", "gluten_free"],
    },
  ] satisfies Omit<MenuItem, "branchId" | "photo">[]).map((item) => ({ ...item, branchId: "lagos-main", photo: null })),
  // 42 reviews: 34 five-star, 6 four-star, 2 three-star (average 4.8). Only Kofi Owusu's awaits a reply.
  reviews: (
    [
      ["Kofi Owusu", 4, 7, "The suya was excellent and the staff were warm and welcoming. Our main courses took a little longer than expected, but the food was worth the wait. I'd come back with friends."],
      ["Adele Martins", 5, 2, "Beautiful space, delicious jollof and thoughtful service. The team handled my friend's allergy carefully and made us feel comfortable from the moment we arrived. A lovely lunch in Lagos."],
      ["Tunde Bakare", 5, 9, "Best jollof I've had in Lagos. Smoky, perfectly spiced and generous portions."],
      ["Grace Mensah", 5, 12, "We booked the dinner set menu for my mum's birthday. Every course was a hit and the staff brought out a candle without us asking."],
      ["Ifeanyi Obi", 3, 15, "Food was good but the room was very loud on a Friday night. Hard to hold a conversation."],
      ["Zainab Lawal", 5, 18, "Weekend brunch is a must. The pastries and fresh juice were lovely."],
      ["Samuel Adjei", 5, 21, "Friendly staff, quick service and a great terrace for a sunny lunch."],
      ["Funmi Adeyemi", 4, 24, "Lovely food and atmosphere. Parking nearby was tricky, so come early."],
      ["Michael Eze", 5, 27, "The suya skewers alone are worth the trip. We ordered a second round."],
      ["Aisha Bello", 5, 31, "They made sure my vegetarian meal was just as good as everyone else's. Plantain and beans were delicious."],
      ["David Okafor", 5, 34, "Booked through BRDRS in two minutes and our table was ready on arrival. Smooth from start to finish."],
      ["Chioma Nnaji", 5, 38, "Warm welcome, beautiful plating and a dessert I'm still thinking about."],
      ["Yaw Boateng", 5, 41, "Took visiting family here on their first night in Lagos. They loved it."],
      ["Halima Yusuf", 4, 45, "Great flavours. The set menu could use one more vegetarian option."],
      ["Emeka Uche", 5, 49, "Consistently good. This is our go-to spot for client lunches."],
      ["Ngozi Ibe", 5, 53, "The staff remembered us from our last visit. Lovely touch."],
      ["Kwame Asante", 5, 57, "Perfect jollof, perfect service. Nothing to fault."],
      ["Bisi Ogunleye", 5, 62, "The step-free entrance and accessible restroom made it easy for my dad to join us."],
      ["Ola Martins", 5, 66, "Great music, great food and a team that clearly cares."],
      ["Efua Owusu", 5, 70, "Came for brunch, stayed for lunch. Highly recommend the weekend menu."],
      ["Segun Alabi", 4, 75, "Tasty food and good value. We waited a while for the bill."],
      ["Amaka Obi", 5, 80, "Our anniversary dinner was perfect. Thank you for the quiet table by the window."],
      ["Kojo Mensah", 5, 85, "Generous portions and bold flavours. Will be back next time I'm in Lagos."],
      ["Ruth Danjuma", 5, 90, "A relaxed lunch with excellent suya and attentive service."],
      ["Tobi Adewale", 5, 96, "The high chair was ready when we arrived and the staff were great with our toddler."],
      ["Ama Darko", 5, 102, "Elegant room and food that tastes like home, only better."],
      ["Uche Nwankwo", 3, 108, "Starters were great but my main came out lukewarm. Staff replaced it quickly."],
      ["Lola Akande", 5, 114, "Booked for a team dinner of eight. Seamless from booking to dessert."],
      ["Ebuka Okeke", 5, 121, "The best spot on Lagos Island for West African food. Full stop."],
      ["Fatima Garba", 5, 128, "Lovely halal-friendly options and a very welcoming team."],
      ["Nana Agyei", 5, 135, "Tried the jollof on a friend's advice and wasn't disappointed."],
      ["Peter Afolabi", 5, 143, "Excellent service. Our server talked us through the menu and every pick was spot on."],
      ["Joy Etim", 4, 151, "Really good food. The terrace gets warm in the afternoon."],
      ["Musa Ibrahim", 5, 160, "Quick lunch between meetings, in and out in under an hour."],
      ["Akosua Frimpong", 5, 169, "The flavours took me straight back to my grandmother's kitchen."],
      ["Chinedu Eze", 5, 178, "We came for the set menu and loved every course."],
      ["Temi Oladipo", 5, 188, "Lovely décor, friendly staff and amazing plantain."],
      ["Kofi Annan-Mensah", 5, 198, "Great value for the quality. We'll be regulars."],
      ["Esther Okon", 5, 209, "Booked a surprise birthday lunch and the team helped keep it a secret."],
      ["Babajide Cole", 5, 221, "Fresh, flavourful and beautifully presented."],
      ["Adwoa Sarpong", 4, 234, "Delicious food. Would love a few more dessert choices."],
      ["Ifeoma Chukwu", 5, 248, "Our first BRDRS booking and it set a high bar. Wonderful evening."],
    ] satisfies [string, number, number, string][]
  ).map(([guestName, rating, daysAgo, comment], i) => {
    const firstName = guestName.split(" ")[0];
    const reply =
      rating === 5
        ? `Thank you, ${firstName}! We're so glad you enjoyed your visit and hope to see you again soon.`
        : rating === 4
          ? `Thank you, ${firstName}. We're glad you enjoyed it, and we've shared your feedback with the team.`
          : `Thank you for the honest feedback, ${firstName}. We've shared it with the team and hope to do better on your next visit.`;
    return {
      id: `review-${i + 1}`,
      branchId: "lagos-main",
      guestName,
      rating,
      comment,
      postedAt: at(-daysAgo, "21:00"),
      response:
        guestName === "Kofi Owusu"
          ? null
          : guestName === "Adele Martins"
            ? {
                text: "Thank you, Adele! We're happy you enjoyed lunch and felt looked after. We hope to see you again soon.",
                respondedAt: at(-daysAgo + 1, "10:00"),
              }
            : { text: reply, respondedAt: at(-daysAgo + 1, "10:00") },
    };
  }),
  // The same defaults for every branch; each branch then keeps its own.
  vendorAlerts: Object.fromEntries(
    ["lagos-main", "abuja-outlet"].map((branchId) => [
      branchId,
      {
        events: {
          booking_request: { inApp: true, email: true, sms: true },
          group_request: { inApp: true, email: true, sms: true },
          cancellation_reply: { inApp: true, email: true, sms: false },
          special_request: { inApp: true, email: true, sms: false },
          payout_update: { inApp: true, email: true, sms: false },
          refund_dispute: { inApp: true, email: true, sms: false },
          new_review: { inApp: true, email: false, sms: false },
          verification_agreement: { inApp: true, email: true, sms: false },
        },
        email: "olamide@saharakitchen.com",
        smsPhone: "+2348005550142",
        timeZone: "Africa/Lagos",
        urgentImmediately: true,
      },
    ]),
  ),
  supportRequests: [
    {
      id: "VS-320",
      topic: "Listing & verification",
      reference: "",
      subject: "Update branch contact",
      message: "Please update the contact phone number for Lagos Main to +234 800 555 0142.",
      attachment: null,
      sentAt: at(-5, "11:20"),
      status: "resolved",
    },
    {
      id: "VS-311",
      topic: "Payments & payouts",
      reference: "",
      subject: "Statement download",
      message: "I can't find where to download last month's payout statement.",
      attachment: null,
      sentAt: at(-19, "15:05"),
      status: "resolved",
    },
  ],
  agreement: {
    legalName: "Sahara Kitchen Ltd",
    version: "Vendor agreement v2.4",
    signedOn: "2026-01-12",
    renewsOn: "2027-01-12",
    signatory: "Olamide Samuel",
    status: "active",
  },
  bookingPolicy: {
    freeCancellationHours: 24,
    lateCancellationPercent: 50,
    noShowPercent: 50,
    noShowGraceMinutes: 15,
    customerPolicy:
      "Cancel free of charge up to 24 hours before your reservation. Later cancellations or a no-show incur 50% of the booking value. We'll hold your table for 15 minutes.",
    showBeforeBooking: true,
    group: { freeCancellationHours: 72, lateCancellationPercent: 50, minGuests: 10 },
  },
  photos: [
    ["dining-room", "Dining room"],
    ["jollof", "Jollof rice bowl"],
    ["suya", "Suya skewers"],
    ["terrace", "Outdoor terrace"],
  ].map(([id, caption]) => ({
    id: `photo-${id}`,
    branchId: "lagos-main",
    kind: "image",
    caption,
    fileName: null,
    fileSize: null,
    fileUrl: null,
  })),
  documents: [
    {
      branchId: "lagos-main",
      type: "business_license",
      status: "approved",
      referenceNumber: "RC 1847629",
      fileName: "sahara-license.pdf",
      fileSize: null,
      fileUrl: null,
      uploadedOn: "2026-01-12",
    },
    {
      branchId: "lagos-main",
      type: "tax_id",
      status: "approved",
      referenceNumber: null,
      fileName: "sahara-tax-id.pdf",
      fileSize: null,
      fileUrl: null,
      uploadedOn: "2026-01-12",
    },
    ...requiredDocuments.map((type) => unsubmitted("abuja-outlet", type)),
  ],
  session: {
    currentBranchId: "lagos-main",
    user: { name: "Olamide Samuel", initials: "OS" },
  },
  business: {
    name: "Sahara Kitchen",
    vendorType: "restaurant",
    category: "West African dining",
    description:
      "Modern West African dining with seasonal small plates, fire-grilled suya and weekend brunch. Join us for lunch or dinner in the heart of Lagos Island.",
    phone: "+234 800 555 0142",
    email: "hello@saharakitchen.com",
  },
  branches: [
    {
      // The main branch: the business profile registered through BRDRS vendor registration.
      id: "lagos-main",
      name: "Lagos Main",
      address: { street: "12 Marina, Lagos Island", city: "Lagos", country: "Nigeria" },
      coordinates: { lat: 6.449, lng: 3.395 },
      status: "live",
      hours: {
        mon: { opensAt: "11:00", closesAt: "22:00" },
        tue: { opensAt: "11:00", closesAt: "22:00" },
        wed: { opensAt: "11:00", closesAt: "22:00" },
        thu: { opensAt: "11:00", closesAt: "22:00" },
        fri: { opensAt: "11:00", closesAt: "23:00" },
        sat: { opensAt: "11:00", closesAt: "23:00" },
        sun: { opensAt: "12:00", closesAt: "21:00" },
      },
      capacityPerSlot: 32, // the seats at its tables
      managerId: "tolu",
      verifiedOn: "2026-01-14",
      amenities: ["step_free_access", "accessible_restroom", "high_chairs", "outdoor_seating", "wifi"],
      tags: ["family_friendly", "diaspora_owned", "vegetarian_options", "local_cuisine"],
    },
    {
      id: "abuja-outlet",
      name: "Abuja Outlet",
      address: { street: "Plot 7, Wuse II", city: "Abuja", country: "Nigeria" },
      coordinates: null,
      status: "draft",
      hours: { ...allDays({ opensAt: "11:00", closesAt: "22:00" }), mon: null },
      capacityPerSlot: 24,
      managerId: null,
      verifiedOn: null,
      amenities: [],
      tags: [],
    },
  ],
  staff: [
    { id: "olamide", name: "Olamide Samuel", email: "olamide@saharakitchen.com", role: "owner", status: "active", branchIds: [] },
    { id: "tolu", name: "Tolu Adebayo", email: "tolu@saharakitchen.com", role: "manager", status: "active", branchIds: ["lagos-main"] },
    { id: "ada", name: "Ada Okeke", email: "ada@saharakitchen.com", role: "front_desk", status: "active", branchIds: ["lagos-main"] },
    { id: "chidi", name: "Chidi Nwosu", email: "chidi@saharakitchen.com", role: "front_desk", status: "invited", branchIds: ["lagos-main"] },
  ],
  // The pending batch's figures are the seeded captured payments in its period (SK-1039,
  // SK-1042, SK-1043) less the illustrative fee. The disputed SK-1040 is held out.
  payouts: [
    {
      id: "PO-1009",
      periodStart: lagosDate(-2),
      periodEnd: lagosDate(0),
      gross: 74000,
      fee: 7400,
      status: "pending",
      queuedAt: null,
      processingAt: null,
      completesOn: null,
      account: null,
    },
    {
      id: "PO-1002",
      periodStart: lagosDate(-9),
      periodEnd: lagosDate(-3),
      gross: 216000,
      fee: 21600,
      status: "processing",
      queuedAt: at(-2, "09:00"),
      processingAt: at(0, "08:00"),
      completesOn: lagosDate(2),
      account: { kind: "bank", name: "Access Bank", holder: "Sahara Kitchen Ltd", last4: "8821" },
    },
    {
      id: "PO-0925",
      periodStart: lagosDate(-16),
      periodEnd: lagosDate(-10),
      gross: 180000,
      fee: 18000,
      status: "completed",
      queuedAt: at(-9, "09:00"),
      processingAt: at(-7, "08:00"),
      completesOn: lagosDate(-5),
      account: { kind: "bank", name: "Access Bank", holder: "Sahara Kitchen Ltd", last4: "8821" },
    },
    {
      id: "PO-0918",
      periodStart: lagosDate(-23),
      periodEnd: lagosDate(-17),
      gross: 168000,
      fee: 16800,
      status: "completed",
      queuedAt: at(-16, "09:00"),
      processingAt: at(-14, "08:00"),
      completesOn: lagosDate(-12),
      account: { kind: "bank", name: "Access Bank", holder: "Sahara Kitchen Ltd", last4: "8821" },
    },
  ],
  payoutSettings: {
    schedule: { frequency: "weekly", weekday: "fri", monthDay: 1 },
    bankAccounts: {
      NGN: { bank: "Access Bank", holder: "Sahara Kitchen Ltd", accountNumber: "0123458821", verified: true },
    },
    mobileWallet: null,
    ngnDestination: "bank",
  },
  // Open cases first, as Refunds & disputes lists them.
  paymentCases: [
    {
      kind: "refund",
      id: "RF-201",
      bookingId: "SK-1041",
      openedAt: at(-2, "09:40"),
      reason: "One meal not served",
      guestMessage: "We paid for two set menus, but one guest's meal was not served. Please refund that meal.",
      amount: 12000,
      status: "requested",
    },
    {
      kind: "dispute",
      id: "DP-202",
      bookingId: "SK-1040",
      openedAt: at(0, "08:15"),
      reason: "Charge challenged",
      respondBy: lagosDate(5),
      status: "response_due",
      response: "",
      evidence: [],
      respondedAt: null,
    },
    {
      kind: "refund",
      id: "RF-198",
      bookingId: "SK-1035",
      openedAt: at(-10, "10:20"),
      reason: "Cancelled in time",
      guestMessage: "One of our party can no longer come. Please refund their set menu.",
      amount: 12000,
      status: "refunded",
    },
  ],
  insights: {
    "lagos-main": {
      weeks: [
        { weekStart: weekStart(-4), bookings: 14, gross: 168000 },
        { weekStart: weekStart(-3), bookings: 14, gross: 168000 },
        { weekStart: weekStart(-2), bookings: 15, gross: 180000 },
        { weekStart: weekStart(-1), bookings: 18, gross: 216000 },
      ],
      // Mon–Sun; 61 bookings in all.
      peakDemand: [
        { time: "12:00", bookings: byWeekday([1, 1, 2, 1, 2, 3, 2]) },
        { time: "15:00", bookings: byWeekday([0, 0, 1, 0, 1, 1, 1]) },
        { time: "18:00", bookings: byWeekday([1, 1, 1, 2, 3, 4, 3]) },
        { time: "19:30", bookings: byWeekday([2, 2, 3, 3, 6, 8, 6]) },
      ],
    },
  },
}));
