import { create } from "zustand";

// MOCK: holds dummy data until a backend/API exists. Slices are added per
// screen as their data shapes are agreed.

export type Session = {
  currentBranchId: string; // fixed to the main branch; no branch switcher
  user: { name: string; initials: string };
};

// MOCK: only Nigeria until BRDRS lists the countries it operates in.
export const countries = ["Nigeria"];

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
  managerId: string | null;
  verifiedOn: string | null; // ISO date BRDRS approved the documents
  amenities: Amenity[];
  tags: DiscoveryTag[];
};

// MOCK: placeholder lists until BRDRS lists the banks and wallets it pays out to.
export const banks = ["Access Bank", "First Bank", "GTBank", "Kuda", "UBA", "Wema Bank", "Zenith Bank"];
export const walletProviders = ["Moniepoint", "MTN MoMo", "OPay", "PalmPay"];

// A file the vendor attached. fileUrl is an object URL, only for files picked this session.
export type CaseFile = { fileName: string; fileSize: number; fileUrl: string | null };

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
type VendorState = {
  session: Session;
  vendorAlerts: Record<string, VendorAlerts>; // by branch id
  supportRequests: SupportRequest[]; // newest first
  agreement: VendorAgreement;
  saveVendorAlerts: (branchId: string, alerts: VendorAlerts) => void;
  sendSupportRequest: (input: SupportRequestInput) => string; // returns the new request's id
};

// Dummy dates are relative to the real today in Lagos, so the overview always has data.
export function lagosDate(offsetDays: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const at = (offsetDays: number, time: string) => `${lagosDate(offsetDays)}T${time}:00+01:00`;

export const useVendorStore = create<VendorState>()((set) => ({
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
  session: {
    currentBranchId: "lagos-main",
    user: { name: "Olamide Samuel", initials: "OS" },
  },
}));
