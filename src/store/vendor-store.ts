import { create } from "zustand";

// MOCK: holds dummy data until a backend/API exists. Slices are added per
// screen as their data shapes are agreed.

export type BookingStatus = "requested" | "group_request" | "confirmed" | "no_show";
export type PayoutStatus = "scheduled" | "processing" | "paid" | "failed";

export type Session = {
  business: string;
  currentBranchId: string; // fixed to the main branch; no branch switcher
  user: { name: string; initials: string };
};

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type BranchStatus = "live" | "draft";

export type Branch = {
  id: string;
  name: string;
  address: string; // one line, e.g. "Plot 7, Wuse II, Abuja, Nigeria"
  status: BranchStatus;
  opensAt: string; // "11:00", 24-hour, Africa/Lagos
  closesAt: string;
  operatingDays: Weekday[];
  capacityPerSlot: number; // guests
  managerId: string | null; // StaffMember.id
  verifiedOn: string | null; // ISO date BRDRS approved the documents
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

export type DecisionItem = {
  bookingId: string; // "SK-1048"
  name: string; // guest name, or the group name for group requests
  startsAt: string; // ISO date-time, Africa/Lagos
  partySize: number;
  status: Extract<BookingStatus, "requested" | "group_request">;
};

export type TodayBooking = {
  bookingId: string;
  customerName: string;
  startsAt: string;
  partySize: number;
  status: BookingStatus;
};

export type OverviewPayout = {
  periodStart: string; // ISO date
  periodEnd: string;
  amount: number; // whole naira
  status: PayoutStatus;
  expectedOn: string;
  bankName: string;
};

export type OverviewSummary = {
  bookingsToday: { count: number; guestsExpected: number };
  requestsToReview: { individual: number; group: number };
  needsDecision: DecisionItem[];
  todaysBookings: TodayBooking[];
  payout: OverviewPayout; // feeds both the "Next payout" card and "Payout in progress"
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

export type BranchInput = Omit<Branch, "id" | "status" | "verifiedOn">;

type VendorState = {
  session: Session;
  branches: Branch[];
  staff: StaffMember[];
  documents: BranchDocument[];
  overview: OverviewSummary;
  updateBranch: (id: string, input: BranchInput) => void;
  addBranch: (input: BranchInput) => string; // returns the new branch's id
  submitDocument: (branchId: string, type: DocumentType, referenceNumber: string, file: File) => void;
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
function lagosDate(offsetDays: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const at = (offsetDays: number, time: string) => `${lagosDate(offsetDays)}T${time}:00+01:00`;

export const useVendorStore = create<VendorState>()((set) => ({
  updateBranch: (id, input) =>
    set((s) => ({ branches: s.branches.map((b) => (b.id === id ? { ...b, ...input } : b)) })),
  addBranch: (input) => {
    const id = `branch-${Date.now()}`;
    set((s) => ({
      branches: [...s.branches, { ...input, id, status: "draft", verifiedOn: null }],
      documents: [...s.documents, ...requiredDocuments.map((type) => unsubmitted(id, type))],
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
    business: "Sahara Kitchen",
    currentBranchId: "lagos-main",
    user: { name: "Olamide Samuel", initials: "OS" },
  },
  branches: [
    {
      // The main branch: the business profile registered through BRDRS vendor registration.
      id: "lagos-main",
      name: "Lagos Main",
      address: "12 Marina, Lagos Island, Lagos, Nigeria",
      status: "live",
      opensAt: "11:00",
      closesAt: "22:00",
      operatingDays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
      capacityPerSlot: 40,
      managerId: "tolu",
      verifiedOn: "2026-01-14",
    },
    {
      id: "abuja-outlet",
      name: "Abuja Outlet",
      address: "Plot 7, Wuse II, Abuja, Nigeria",
      status: "draft",
      opensAt: "11:00",
      closesAt: "22:00",
      operatingDays: ["tue", "wed", "thu", "fri", "sat", "sun"],
      capacityPerSlot: 24,
      managerId: null,
      verifiedOn: null,
    },
  ],
  staff: [
    { id: "olamide", name: "Olamide Samuel", email: "olamide@saharakitchen.com", role: "owner", status: "active", branchIds: [] },
    { id: "tolu", name: "Tolu Adebayo", email: "tolu@saharakitchen.com", role: "manager", status: "active", branchIds: ["lagos-main"] },
    { id: "ada", name: "Ada Okeke", email: "ada@saharakitchen.com", role: "front_desk", status: "active", branchIds: ["lagos-main"] },
    { id: "chidi", name: "Chidi Nwosu", email: "chidi@saharakitchen.com", role: "front_desk", status: "invited", branchIds: ["lagos-main"] },
  ],
  overview: {
    bookingsToday: { count: 2, guestsExpected: 6 },
    requestsToReview: { individual: 1, group: 1 },
    needsDecision: [
      { bookingId: "SK-1048", name: "Nneoma Ibe", startsAt: at(2, "19:30"), partySize: 6, status: "requested" },
      { bookingId: "SK-1051", name: "Lagos Homecoming", startsAt: at(3, "13:00"), partySize: 12, status: "group_request" },
    ],
    todaysBookings: [
      { bookingId: "SK-1042", customerName: "Adele Martins", startsAt: at(0, "12:30"), partySize: 4, status: "confirmed" },
      { bookingId: "SK-1043", customerName: "Kofi Owusu", startsAt: at(0, "19:00"), partySize: 2, status: "confirmed" },
    ],
    payout: {
      periodStart: lagosDate(-9),
      periodEnd: lagosDate(-3),
      amount: 194400,
      status: "processing",
      expectedOn: lagosDate(2),
      bankName: "Access Bank",
    },
  },
}));
