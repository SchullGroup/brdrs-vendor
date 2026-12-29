/* Sample answers for the vendor portal. Every name, date and amount is made up.
   The story matches src/features/selling and src/features/joining in brdrs-vendor: today is Mon 28 Dec 2026, Tomi Bello owns
   four businesses, and Hotel Marbella (v-1) is the busy one. Changes you make last until this file is edited. */
const TODAY = "2026-12-28";
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

/* ---------- Small helpers ---------- */
const plus = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const nightsIn = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
const say = (iso, o) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...o }).replace(",", "");
const longDay = (iso) => say(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const SIGNS = { NGN: "₦", GHS: "GH₵", GBP: "£", USD: "$", EUR: "€" };
const money = (n, code = "NGN") => `${SIGNS[code] ?? `${code} `}${Math.round(n).toLocaleString("en-GB")}`;
const total = (list, of) => list.reduce((n, x) => n + of(x), 0);
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const plusMinutes = (time, m) => { const t = (Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + m) % 1440; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
const pageOf = (list, query, size = 20) => {
  const limit = Number(query.limit) || size, page = Number(query.page) || 1;
  return { rows: list.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: list.length, totalPages: Math.max(1, Math.ceil(list.length / limit)) } };
};
let made = 0;
const newId = (start) => `${start}-${++made}-${Date.now().toString(36)}`;

/* ---------- The four businesses ---------- */
const FULL = { BOOKINGS: "FULL", LISTING: "FULL", PAYMENTS: "FULL", ACCOUNT: "FULL" };
const AREAS = [["BOOKINGS", "Bookings"], ["LISTING", "Listing & availability"], ["PAYMENTS", "Payments & reports"], ["ACCOUNT", "Account & staff"]];
const week = (opens, closes, days = DAYS) => [{ days, opens, closes }];
const branch = (id, name, rest) => ({ id, name, isMain: false, streetAddress: null, city: null, country: null, latitude: null, longitude: null, openingHours: [], status: "LIVE", verificationStatus: "APPROVED", publishedAt: "2026-06-02T09:00:00Z", hasUnpublishedChanges: false, guestsPerSlot: 40, managerStaffId: null, manager: null, useMainOfferings: true, ...rest });
const photo = (id, file, caption, isCover = false) => ({ id, type: "PHOTO", url: `/media/${file}.jpg`, caption, isCover });
const person = (id, name, email, role, rest = {}) => ({ id, name, email, role, roleLabel: { OWNER: "Owner", MANAGER: "Manager", FRONT_DESK: "Front desk" }[role], status: "ACTIVE", allBranches: true, branches: [], lastActiveAt: `${TODAY}T07:40:00Z`, invitedAt: "2026-05-11T10:00:00Z", inviteExpired: false, ...rest });
const owner = () => person("s-1", "Tomi Bello", "tomi@example.com", "OWNER");
const doc = (id, type, label, status, file, rest = {}) => ({ type, label, status, document: file ? { id, fileName: file, fileUrl: "/media/supper.jpg", isPrivate: true, fileSizeBytes: 842000, registrationNumber: type === "BUSINESS_LICENSE" ? "RC-0000000" : "00000000-0000", uploadedAt: "2026-05-18T10:00:00Z", reviewedAt: status === "APPROVED" ? "2026-05-21T10:00:00Z" : null, reviewNote: null, ...rest } : null });
const papers = (key, licence, tax) => [doc(`${key}-1`, "BUSINESS_LICENSE", "Business licence", ...licence), doc(`${key}-2`, "TAX_ID", "Tax ID", ...tax)];
const NO_PAPERS = [["NOT_SUBMITTED"], ["NOT_SUBMITTED"]], GOOD_PAPERS = [["APPROVED", "business-licence.pdf"], ["APPROVED", "tax-id.pdf"]];
const offering = (id, kind, name, price, rest) => ({ id, kind, branchId: null, name, category: null, description: null, price, currency: "NGN", priceUnit: { MENU_ITEM: "PER_PORTION", ROOM_TYPE: "PER_NIGHT", TOUR_PACKAGE: "PER_PERSON" }[kind], imageUrl: null, capacity: null, maxGuests: null, availableDays: DAYS, allowPreOrder: false, showOnPublic: true, status: "ACTIVE", details: {}, ...rest });
const room = (id, name, price, count, guests, bed, img, more, rest = {}) => offering(id, "ROOM_TYPE", name, price, { capacity: count, maxGuests: guests, imageUrl: `/media/${img}.jpg`, description: more, details: { bedType: bed, checkInTime: "14:00", checkOutTime: "11:00" }, ...rest });
const policy = (rest = {}) => ({
  freeCancellationHours: 24, lateCancellationChargePct: 50, noShowChargePct: 100, noShowGraceMinutes: 30, customerPolicyText: null, showPolicyBeforeBooking: true,
  groupFreeCancellationHours: 72, groupLateCancellationChargePct: 50,
  confirmationEnabled: true, confirmationChannels: ["EMAIL", "IN_APP"], confirmationMessage: "Hi {first_name}, your booking {booking_reference} at {business_name} is confirmed for {date}. See you then.",
  reminderEnabled: true, reminderHoursBefore: 24, reminderChannels: ["EMAIL"], reminderMessage: "Hi {first_name}, we’re looking forward to seeing you on {date} at {time}. Reply here if anything changes.", ...rest,
});
const AMENITIES = [["step_free_access", "Step-free access"], ["accessible_restroom", "Accessible toilet"], ["high_chairs", "High chairs"], ["outdoor_seating", "Outdoor seating"], ["wifi", "Wi-Fi"], ["parking", "Parking"]];
const TAGS = [["family_friendly", "Family-friendly"], ["diaspora_owned", "Diaspora-owned"], ["vegetarian_options", "Vegetarian options"], ["halal_options", "Halal options"], ["local_cuisine", "Local cuisine"], ["live_music", "Live music"]];
/* MESSAGES, ARRIVALS and STATEMENTS aren't in the real API yet. */
const NOTIFY = [["BOOKING_REQUESTS", "New booking requests"], ["GROUP_BOOKING_REQUESTS", "Group booking requests"], ["CANCELLATIONS", "Cancellations and changes"], ["MESSAGES", "Messages from guests"], ["ARRIVALS", "Guests arriving tomorrow"], ["PAYOUTS", "Payouts sent or returned"], ["STATEMENTS", "Monthly statements"], ["REFUNDS_DISPUTES", "Refunds and disputes"], ["REVIEWS", "New reviews"], ["VERIFICATION", "Document checks"]];

const make = (id, name, type, rest) => ({
  id, name, type, currency: "NGN", timezone: "Africa/Lagos", status: "ACTIVE", category: null, description: null, phone: "+234 000 000 0000", email: "hello@example.com",
  branches: [], papers: {}, media: [], offerings: [], bookings: [], cases: [], staff: [owner()], blocks: [], amenities: ["wifi", "parking"], tags: ["family_friendly"], policy: policy(), accounts: [],
  schedule: { schedule: "WEEKLY", payoutDay: 4 }, trends: null, reviews: null, support: [], notices: [], cms: [], settings: { duration: 90, lunch: [], dinner: [] }, tables: [], notify: Object.fromEntries(NOTIFY.map(([key]) => [key, { IN_APP: true, EMAIL: key !== "REVIEWS", SMS: key === "BOOKING_REQUESTS" }])),
  delivery: { email: "tomi@example.com", smsPhone: "+2340000000000", timeZone: "Africa/Lagos" }, ...rest,
});

const V = {
  "v-1": make("v-1", "Hotel Marbella", "HOTEL", {
    category: "Boutique hotel", description: "A grand lobby, a quiet pool and a breakfast that runs until noon because we know what time you got in. Ten minutes from the island’s best nights out.",
    branches: [
      branch("b-1", "Ikoyi", { isMain: true, streetAddress: "12 Sample Street", city: "Lagos", country: "Nigeria", latitude: 6.4541, longitude: 3.4346, openingHours: week("00:00", "23:59"), managerStaffId: "s-2", manager: { id: "s-2", name: "Sade Cole" }, hasUnpublishedChanges: true }),
      branch("b-2", "Lekki", { streetAddress: "3 Sample Close", city: "Lagos", country: "Nigeria", openingHours: week("07:00", "22:00"), status: "DRAFT", verificationStatus: "PENDING", publishedAt: null, guestsPerSlot: 24 }),
    ],
    papers: { "b-1": papers("d1", ...GOOD_PAPERS), "b-2": papers("d2", ["SUBMITTED", "lekki-licence.pdf", { uploadedAt: "2026-12-22T10:00:00Z" }], ["NOT_SUBMITTED"]) },
    media: [photo("m-1", "palm-pool", "The pool at seven in the morning", true), photo("m-2", "dark-loft", "What you see from the corner suite"), photo("m-3", "hammock", "Hammocks behind the pool bar"), photo("m-4", "supper", "Dinner at Marbella Kitchen"), photo("m-5", "rooftop-bar", "The roof before a session")],
    offerings: [
      room("classic", "Classic room", 247500, 14, 2, "Queen", "traveller", "Garden side, 24 square metres, blackout blinds."),
      room("lagoon", "Lagoon room", 330000, 8, 2, "King", "palm-pool", "Pool view, 30 square metres and a deep bath."),
      room("suite", "Corner suite", 510000, 2, 4, "King", "dark-loft", "Living room, two balconies and the last of the sun."),
      room("garden", "Garden cabin", 285000, 3, 2, "Queen", "hammock", "Opens in the spring.", { status: "DRAFT", showOnPublic: false }),
    ],
    amenities: ["step_free_access", "outdoor_seating", "wifi", "parking"], tags: ["diaspora_owned", "local_cuisine", "live_music"],
    staff: [
      owner(), person("s-2", "Sade Cole", "sade@example.com", "MANAGER", { lastActiveAt: `${TODAY}T06:55:00Z` }),
      person("s-3", "Ruth Adeyemi", "ruth@example.com", "FRONT_DESK", { allBranches: false, branches: [{ id: "b-1", name: "Ikoyi" }], lastActiveAt: `${TODAY}T08:10:00Z` }),
      person("s-4", "Dayo", "dayo@example.com", "FRONT_DESK", { status: "INVITED", lastActiveAt: null, invitedAt: "2026-12-26T12:00:00Z" }),
      person("s-5", "Bola Martins", "bola@example.com", "FRONT_DESK", { status: "DEACTIVATED", lastActiveAt: "2026-09-30T16:00:00Z" }),
    ],
    blocks: [{ id: "bl-1", branchId: "b-1", offeringId: null, fromDate: "2027-01-18", toDate: "2027-01-20", startTime: null, endTime: null, scope: "All rooms", reason: "Repairs" }],
    accounts: [{ currency: "NGN", method: "BANK", bankName: "Sample Bank", bankCode: "001", accountHolder: "Marbela Group Ltd", accountNumberMasked: "••••0000", mobileProvider: null, walletPhone: null, isVerified: false, verifiedAt: null }],
    settings: { duration: 90, lunch: ["12:00", "12:30", "13:00", "13:30", "14:00"], dinner: ["18:30", "19:00", "19:30", "20:00", "20:30", "21:00"] },
    tables: [{ id: "t-1", name: "Tables for two", tableCount: 8, seatsEach: 2 }, { id: "t-2", name: "Tables for four", tableCount: 6, seatsEach: 4 }, { id: "t-3", name: "The long table", tableCount: 1, seatsEach: 14 }],
  }),
  "v-2": make("v-2", "Marbella Boat Trips", "TOUR", {
    category: "Boat trips", description: "Small boats, calm water and someone who knows where the breeze is. Leaves from the jetty on Victoria Island.",
    branches: [branch("b-21", "The jetty", { isMain: true, streetAddress: "The jetty, Sample Road", city: "Lagos", country: "Nigeria", latitude: 6.4281, longitude: 3.4219, openingHours: week("08:00", "20:00"), guestsPerSlot: 12, managerStaffId: "s-2", manager: { id: "s-2", name: "Sade Cole" } })],
    papers: { "b-21": papers("d21", ...GOOD_PAPERS) },
    media: [photo("m-21", "coconuts", "The beach we stop at", true), photo("m-22", "hammock", "Free time after lunch"), photo("m-23", "beach-drums-poster", "Drummers on the sand")],
    offerings: [
      offering("sunset", "TOUR_PACKAGE", "Sunset cruise", 45000, { capacity: 12, imageUrl: "/media/coconuts.jpg", description: "Two hours on the water with a cool box and a speaker.", availableDays: ["MON", "THU", "FRI", "SAT", "SUN"], details: { durationHours: 2, departureTimes: ["17:00"], meetingPoint: "The jetty gate", includes: "Boat, life jackets, one drink" } }),
      offering("island", "TOUR_PACKAGE", "Island day trip", 60000, { capacity: 12, imageUrl: "/media/hammock.jpg", description: "Boat across, a hammock with your name on it and grilled fish at two.", availableDays: ["FRI", "SAT", "SUN", "WED"], details: { durationHours: 6, departureTimes: ["09:30"], meetingPoint: "The jetty gate", includes: "Boat both ways, lunch, life jackets" } }),
      offering("sandbar", "TOUR_PACKAGE", "Sandbar swim", 38000, { capacity: 8, status: "DRAFT", showOnPublic: false, availableDays: ["SAT", "SUN"], details: { durationHours: 3, departureTimes: ["11:00", "14:30"], meetingPoint: "The jetty gate", includes: "Boat, life jackets" } }),
    ],
    staff: [owner(), person("s-2", "Sade Cole", "sade@example.com", "MANAGER")],
    accounts: [{ currency: "NGN", method: "BANK", bankName: "Sample Bank", bankCode: "001", accountHolder: "Marbella Group Ltd", accountNumberMasked: "••••4821", mobileProvider: null, walletPhone: null, isVerified: true, verifiedAt: "2026-05-24T10:00:00Z" }],
    amenities: ["outdoor_seating"], tags: ["family_friendly", "diaspora_owned"],
  }),
  "v-3": make("v-3", "Marbella Rooms", "HOTEL", {
    currency: "GBP", timezone: "Europe/London", category: "Short-let", description: "A quiet flat for when you’re back in London. Sleeps three, ten minutes from the station.", phone: "+44 0000 000000",
    branches: [branch("b-31", "London", { isMain: true, streetAddress: "8 Sample Mews", city: "London", country: "United Kingdom", latitude: 51.4699, longitude: -0.0693, openingHours: week("08:00", "21:00"), guestsPerSlot: 3 })],
    papers: { "b-31": papers("d31", ...GOOD_PAPERS) },
    media: [photo("m-31", "traveller", "Round the corner from the flat", true)],
    offerings: [room("flat", "Whole flat", 140, 1, 3, "Double", "traveller", "One bedroom and a sofa bed.", { currency: "GBP" })],
    accounts: [{ currency: "GBP", method: "BANK", bankName: "Example Trust Bank", bankCode: null, accountHolder: "Marbella Rooms Ltd", accountNumberMasked: "••••7730", mobileProvider: null, walletPhone: null, isVerified: true, verifiedAt: "2026-08-03T10:00:00Z" }],
    delivery: { email: "tomi@example.com", smsPhone: null, timeZone: "Europe/London" },
  }),
  "v-4": make("v-4", "Marbella Kitchen", "RESTAURANT", {
    currency: "GHS", timezone: "Africa/Accra", status: "PENDING", category: "West African grill", description: "Charcoal, good bread and a long table on Thursdays. Come hungry and bring people.", phone: "+233 00 000 0000",
    branches: [branch("b-41", "Osu", { isMain: true, streetAddress: "5 Sample Lane", city: "Accra", country: "Ghana", latitude: 5.556, longitude: -0.182, openingHours: week("12:00", "22:30", ["TUE", "WED", "THU", "FRI", "SAT", "SUN"]), status: "DRAFT", verificationStatus: "PENDING", publishedAt: null, guestsPerSlot: 54, managerStaffId: "s-41", manager: { id: "s-41", name: "Kojo Mensah" } })],
    papers: { "b-41": papers("d41", ["SUBMITTED", "food-licence.pdf", { uploadedAt: "2026-12-27T10:00:00Z" }], ["SUBMITTED", "tax-id.pdf", { uploadedAt: "2026-12-27T10:05:00Z" }]) },
    media: [photo("m-41", "skewers", "Suya from the grill", true), photo("m-42", "supper", "The long table"), photo("m-43", "grill-plate", "Grilled plate for two")],
    offerings: [
      offering("pepper", "MENU_ITEM", "Pepper soup", 95, { currency: "GHS", category: "Starter", capacity: 40, imageUrl: "/media/supper.jpg", description: "Goat, scent leaf, slow heat.", details: { allergens: "", vegetarian: false, glutenFree: true, spicy: true } }),
      offering("skewers", "MENU_ITEM", "Suya skewers", 140, { currency: "GHS", category: "Main course", capacity: 60, imageUrl: "/media/skewers.jpg", description: "Beef or chicken, yaji, onion.", details: { allergens: "Peanuts", vegetarian: false, glutenFree: true, spicy: true } }),
      offering("coconut", "MENU_ITEM", "Coconut rice", 110, { currency: "GHS", category: "Main course", capacity: 50, description: "With plantain or prawns.", details: { allergens: "Shellfish, if you choose prawns", vegetarian: true, glutenFree: true, spicy: false } }),
      offering("table", "MENU_ITEM", "Thursday long table", 380, { currency: "GHS", category: "Set menu", priceUnit: "PER_GUEST", capacity: 14, availableDays: ["THU"], allowPreOrder: true, description: "Five plates, one table.", details: { allergens: "Peanuts", vegetarian: false, glutenFree: false, spicy: true } }),
    ],
    staff: [owner(), person("s-41", "Kojo Mensah", "kojo@example.com", "MANAGER")],
    settings: { duration: 90, lunch: ["12:00", "13:00", "14:00"], dinner: ["18:30", "19:30", "20:30"] },
    tables: [{ id: "t-41", name: "Tables for two", tableCount: 8, seatsEach: 2 }, { id: "t-42", name: "Tables for four", tableCount: 6, seatsEach: 4 }, { id: "t-43", name: "The long table", tableCount: 1, seatsEach: 14 }],
    amenities: ["high_chairs", "outdoor_seating", "wifi"], tags: ["local_cuisine", "vegetarian_options", "live_music"], delivery: { email: "tomi@example.com", smsPhone: null, timeZone: "Africa/Accra" },
  }),
};
const of = (headers) => V[headers["x-vendor-id"]] ?? V["v-1"];

/* ---------- Bookings. One list feeds bookings, payments, payouts, reports and the overview. ---------- */
const TAX = { LUNCH: 105, DINNER: 120 };
/** kind: stay | table | seat | trip. pay: AUTHORIZED, CAPTURED, PARTIALLY_REFUNDED, REFUNDED, DISPUTED, VOIDED. */
const book = (v, ref, guest, b) => {
  const home = v.branches[0], stay = b.kind === "stay", item = v.offerings.find((o) => o.id === b.what);
  const nights = stay ? nightsIn(b.on, b.until) : 0;
  const startTime = b.time ?? (stay ? item.details.checkInTime : "19:30"), endTime = stay ? item.details.checkOutTime : (b.end ?? plusMinutes(startTime, b.minutes ?? 120));
  const items = stay ? [{ name: item.name, quantity: nights, unitLabel: nights === 1 ? "night" : "nights", unitPrice: item.price }] : [{ name: b.what === "sunset-seat" ? "Sunset seat" : b.what === "regular" ? "Regular ticket" : (item?.name ?? "Dinner and drinks"), quantity: b.people, unitLabel: b.kind === "seat" ? (b.people === 1 ? "ticket" : "tickets") : b.people === 1 ? "guest" : "guests", unitPrice: Math.round(b.total / b.people) }];
  const extra = b.total - total(items, (i) => i.quantity * i.unitPrice);
  if (extra > 0 && stay) items.push({ name: "Weekend rate", quantity: 1, unitLabel: "extra", unitPrice: extra });
  return {
    id: `bk-${ref.slice(3)}`, ref, guest, email: `${guest.split(" ")[0].toLowerCase()}@example.com`, phone: "+234 000 000 0000", branch: { id: home.id, name: home.name }, type: b.people >= 10 ? "GROUP" : "INDIVIDUAL",
    status: "COMPLETED", pay: "CAPTURED", fee: null, back: 0, asked: `${plus(b.on, -9)}T10:20:00Z`, notes: {}, tables: [], seats: null, area: null, proposal: null, declineReason: null, decidedAt: null, currency: v.currency,
    ...b, item, nights, startTime, endTime, items: items.map((i, n) => ({ id: `${ref}-${n}`, ...i, total: i.quantity * i.unitPrice })),
  };
};
const add = (v, ...args) => v.bookings.push(book(v, ...args));

const M = V["v-1"];
const seat = { kind: "seat", what: "sunset-seat", time: "17:00", end: "23:30" }, regular = { ...seat, what: "regular" };
/* Waiting for an answer, as on /bookings/requests */
add(M, "HM-2094", "Kwame Osei", { kind: "stay", what: "lagoon", on: "2027-01-15", until: "2027-01-18", people: 2, total: 1034000, status: "REQUESTED", pay: "AUTHORIZED", asked: `${TODAY}T07:42:00Z`, notes: { occasionAndNotes: "It’s our tenth anniversary. We land at 2am, so could someone let us in late? A high floor would be lovely." } });
add(M, "HM-2097", "Amara Bright", { kind: "table", on: "2026-12-31", time: "20:30", people: 9, total: 180000, status: "REQUESTED", pay: "AUTHORIZED", asked: `${TODAY}T09:02:00Z`, notes: { dietary: "Two vegetarian, one nut allergy", occasionAndNotes: "Is the long table free? We’ll bring a cake." } });
add(M, "HM-2099", "Dele Hart", { ...seat, on: "2027-01-08", people: 12, total: 540000, status: "REQUESTED", pay: "AUTHORIZED", asked: "2026-12-27T15:30:00Z", trip: "Dele’s birthday in Lagos", notes: { occasionAndNotes: "Birthday group. Can we sit together by the rail?" } });
/* Booked and still to come */
add(M, "HM-2091", "Simone A.", { kind: "stay", what: "suite", on: "2027-01-09", until: "2027-01-11", people: 3, total: 1020000, fee: 92000, status: "CONFIRMED", hold: "2027-01-13", asked: "2026-12-19T13:00:00Z" });
add(M, "HM-2083", "Joel Baptiste", { kind: "stay", what: "lagoon", on: "2026-12-30", until: "2027-01-03", people: 2, total: 1320000, fee: 119000, status: "CONFIRMED", hold: "2027-01-05" });
add(M, "HM-2088", "Leah Marchand", { kind: "stay", what: "classic", on: TODAY, until: "2026-12-30", people: 2, total: 495000, fee: 46500, status: "CONFIRMED", hold: "2027-01-01", notes: { occasionAndNotes: "Flight is 40 minutes late." } });
add(M, "HM-2090", "Priya Nair", { kind: "stay", what: "suite", on: TODAY, until: "2026-12-31", time: "15:00", people: 3, total: 1530000, fee: 138000, status: "CONFIRMED", hold: "2027-01-02", notes: { accessibility: "Step-free route to the room", occasionAndNotes: "Leaving bags from 8am." } });
add(M, "HM-2089", "Tunde Cole", { kind: "table", on: TODAY, time: "12:30", minutes: 105, people: 4, total: 80000, fee: 7600, status: "CONFIRMED", tables: ["Table 9"], area: "Garden room", notes: { dietary: "One vegan" } });
/* Finished */
add(M, "HM-2079", "Chioma Eze", { kind: "stay", what: "classic", on: "2026-12-24", until: "2026-12-26", people: 2, total: 495000, fee: 46500 });
add(M, "HM-2076", "Marcus Hall", { kind: "stay", what: "lagoon", on: "2026-12-23", until: "2026-12-24", people: 2, total: 330000, fee: 29800, back: 82500, pay: "PARTIALLY_REFUNDED" });
add(M, "HM-2071", "Andre Lewis", { kind: "table", on: "2026-12-19", time: "19:30", people: 6, total: 132000, fee: 12400, tables: ["Table 10", "Table 11"] });
add(M, "HM-2069", "Grace Mensah", { kind: "stay", what: "classic", on: "2026-12-17", until: "2026-12-20", people: 2, total: 742500, fee: 67000 });
add(M, "HM-2061", "Femi Adeyemi", { kind: "stay", what: "lagoon", on: "2026-12-14", until: "2026-12-16", people: 2, total: 660000, fee: 59500 });
add(M, "HM-2058", "Zuri Daniels", { kind: "stay", what: "suite", on: "2026-12-12", until: "2026-12-14", people: 2, total: 1020000, fee: 92000, pay: "DISPUTED", held: true });
add(M, "HM-2055", "Ines Duarte", { ...regular, on: "2026-12-11", people: 4, total: 72000, fee: 6900 });

/* Earlier bookings, made to match the monthly statements exactly: bookings, total, fee, refunded. */
const NAMES = "Ada Obi,Kojo Asante,Nadia Grant,Tolu Bamidele,Esi Quaye,Jerome Paul,Ifeoma Nwosu,Samir Khan,Abena Sarpong,Callum Reid,Yewande Alli,Marlon Pierre,Hauwa Sani,Dami Ojo,Keisha Brown,Ebo Mensah,Lola Peters,Nnamdi Eke,Sofia Costa,Akin Thomas,Maya Francis,Uche Ibe,Rosa Lima,Kwesi Boateng,Temi Cole,Dwayne Scott,Zainab Bello,Peter Osei,Jade Morgan,Bayo Akande,Naomi Baptiste,Seun Ajayi,Clara Mendes,Musa Idris,Tara Lewis,Obinna Udo,Efe Okoro,Lara Stone,Kemi Balogun,Andre Joseph".split(",");
const STAYS = [["classic", 1], ["classic", 2], ["classic", 3], ["lagoon", 1], ["lagoon", 2], ["suite", 1], ["suite", 2]];
function fill(from, days, count, sum, fee, first, fixed = []) {
  fixed.forEach(([ref, guest, b]) => add(M, ref, guest, b));
  const known = fixed.map(([, , b]) => b);
  let left = sum - total(known, (b) => b.total), fees = fee - total(known, (b) => b.fee), slots = count - known.length, number = first;
  const swing = [1.5, 0.35, 1.1, 0.8, 1.9, 0.5];
  for (; slots > 0; slots--) {
    while (M.bookings.some((b) => b.ref === `HM-${number}`)) number++;
    const n = NAMES[number % NAMES.length], on = plus(from, Math.floor(((count - slots) * days) / count)), want = (left / slots) * swing[slots % swing.length];
    let b, close = Infinity;
    for (const [what, nights] of STAYS) { const cost = M.offerings.find((o) => o.id === what).price * nights; if (Math.abs(cost - want) < close) { close = Math.abs(cost - want); b = { kind: "stay", what, on, until: plus(on, nights), people: 2, total: cost }; } }
    for (const people of [2, 4, 6, 8]) if (Math.abs(people * 21000 - want) < close) { close = Math.abs(people * 21000 - want); b = { kind: "table", on, people, total: people * 21000 }; }
    if (slots === 1) b = { kind: "table", on, people: 8, total: left, what: "private", fee: fees };
    else b.fee = Math.round((fees * b.total) / left / 100) * 100;
    left -= b.total; fees -= b.fee;
    add(M, `HM-${number}`, n, b);
    number++;
  }
}
const cancelled = { status: "CANCELLED", pay: "REFUNDED", fee: 0 };
fill("2026-12-01", 7, 30, 6603500, 588800, 2018, [
  ["HM-2031", "Nneka Obi", { kind: "stay", what: "classic", on: "2026-12-03", until: "2026-12-04", people: 2, total: 247500, back: 247500, ...cancelled }],
  ["HM-2047", "Nadia Grant", { kind: "stay", what: "lagoon", on: "2026-12-04", until: "2026-12-06", people: 2, total: 660000, fee: 59500 }],
]);
fill("2026-11-01", 30, 36, 11060000, 996000, 1955, [
  ["HM-2017", "Owen Price", { kind: "stay", what: "classic", on: "2026-11-28", until: "2026-11-29", people: 2, total: 247500, fee: 23200, pay: "DISPUTED" }],
  ["HM-1980", "Bisi Lawal", { ...seat, on: "2026-11-13", people: 2, total: 90000, fee: 8100 }],
  ["HM-1972", "Tara Lewis", { kind: "table", on: "2026-11-07", people: 3, total: 60000, fee: 5700, status: "NO_SHOW" }],
]);
fill("2026-10-01", 31, 29, 8725000, 788000, 1890, [["HM-1902", "Carl Benn", { kind: "stay", what: "lagoon", on: "2026-10-05", until: "2026-10-07", people: 2, total: 660000, back: 660000, ...cancelled }]]);
fill("2026-09-01", 30, 31, 9410000, 851000, 1840, [["HM-1851", "Rosa Lima", { kind: "table", on: "2026-09-12", people: 6, total: 120000, back: 120000, ...cancelled }]]);
add(M, "HM-2092", "Jerome Paul", { kind: "table", on: "2026-12-20", people: 5, total: 100000, status: "DECLINED", pay: "VOIDED", notes: {} });

/* The other businesses, as on /businesses */
const B = V["v-2"], R = V["v-3"];
add(B, "BT-0417", "Marcus Tate", { kind: "trip", what: "sunset", on: TODAY, time: "17:00", people: 6, total: 270000, fee: 24500, status: "CONFIRMED", hold: "2026-12-31" });
add(B, "BT-0421", "Efua Arthur", { kind: "trip", what: "island", on: "2026-12-30", time: "09:30", minutes: 360, people: 2, total: 120000, status: "REQUESTED", pay: "AUTHORIZED", asked: `${TODAY}T08:15:00Z`, notes: { dietary: "One vegetarian", occasionAndNotes: "First time on a boat, so front seats please." } });
add(B, "BT-0419", "Lola Peters", { kind: "trip", what: "island", on: "2027-01-02", time: "09:30", minutes: 360, people: 4, total: 240000, fee: 21900, status: "CONFIRMED", hold: "2027-01-05" });
add(B, "BT-0409", "Ada Obi", { kind: "trip", what: "island", on: "2026-12-26", time: "09:30", minutes: 360, people: 4, total: 240000, fee: 17100, payout: "PO-0312" });
add(B, "BT-0406", "Jerome Paul", { kind: "trip", what: "sunset", on: "2026-12-24", time: "17:00", people: 4, total: 180000, fee: 12900, payout: "PO-0312" });
add(B, "BT-0398", "Keisha Brown", { kind: "trip", what: "island", on: "2026-12-18", time: "09:30", minutes: 360, people: 11, total: 660000, fee: 50000, payout: "PO-0303" });
add(R, "MR-0088", "Ngozi Aneke", { kind: "stay", what: "flat", on: "2026-12-29", until: "2027-01-02", people: 2, total: 560, status: "REQUESTED", pay: "AUTHORIZED", asked: `${TODAY}T06:30:00Z`, notes: { occasionAndNotes: "Landing at 6am. Is an early check-in possible?" } });
add(R, "MR-0091", "Lena Wolfe", { kind: "stay", what: "flat", on: "2027-01-10", until: "2027-01-16", people: 3, total: 840, fee: 0, status: "CONFIRMED", hold: "2027-01-18", asked: "2026-12-12T10:00:00Z" });
add(R, "MR-0083", "Callum Reid", { kind: "stay", what: "flat", on: "2026-12-10", until: "2026-12-18", people: 2, total: 1120, fee: 0, payout: "PO-0304" });

const newest = (a, b) => b.on.localeCompare(a.on) || b.ref.localeCompare(a.ref);
const soonest = (a, b) => a.on.localeCompare(b.on) || a.startTime.localeCompare(b.startTime);
const find = (v, id) => v.bookings.find((b) => b.id === id || b.ref === id);
const LABEL = { REQUESTED: "Requested", CONFIRMED: "Confirmed", DECLINED: "Declined", CANCELLED: "Cancelled", COMPLETED: "Completed", NO_SHOW: "No-show" };
const stayOf = (b) => b.kind !== "stay" ? null : { checkInDate: b.on, checkOutDate: b.until, nights: b.nights, roomOfferingId: b.what, roomType: b.item.name, rooms: 1 };
const listed = (b) => ({ id: b.id, reference: b.ref, type: b.type, status: b.status, statusLabel: b.status === "REQUESTED" && b.type === "GROUP" ? "Group request" : LABEL[b.status], actionLabel: b.status === "REQUESTED" ? (b.type === "GROUP" ? "Review group" : "Review request") : "View booking", guestName: b.guest, date: b.on, startTime: b.startTime, endTime: b.endTime, partySize: b.people, branch: b.branch, groupTripId: b.trip ? `trip-${b.id}` : null, stay: stayOf(b), imageUrl: b.item?.imageUrl ?? { table: "/media/supper.jpg", seat: "/media/rooftop-bar.jpg" }[b.kind] ?? null, offeredAnotherTime: !!b.proposal, hasSpecialRequests: Object.values(b.notes).some(Boolean) });

/* Rooms free on a night: what's booked here, plus what came in from other calendars. */
const elsewhere = { classic: 3, lagoon: 2, suite: 0 };
const nightOf = (v, date, skip) => v.offerings.filter((o) => o.kind === "ROOM_TYPE" && o.status === "ACTIVE").map((o) => {
  const held = v.bookings.filter((b) => b.what === o.id && b.id !== skip && b.status === "CONFIRMED" && b.on <= date && date < b.until).length;
  const other = v === M ? (o.id === "lagoon" && date >= "2027-01-15" && date < "2027-01-18" ? 5 : date < "2027-01-08" ? elsewhere[o.id] : Math.min(elsewhere[o.id], 1)) : 0;
  const blocked = v.blocks.some((b) => b.fromDate <= date && date <= b.toDate), booked = Math.min(o.capacity, held + other);
  return { offeringId: o.id, name: o.name, roomsAvailable: o.capacity, maxGuests: o.maxGuests, booked, blocked, available: blocked ? 0 : o.capacity - booked };
});
const stayCheck = (v, b, from = b.on, to = b.until) => {
  const nights = Array.from({ length: nightsIn(from, to) }, (_, i) => { const date = plus(from, i), r = nightOf(v, date, b.id).find((x) => x.offeringId === b.what); return { date, total: r.roomsAvailable, booked: r.booked, blocked: r.blocked, available: r.available }; });
  const free = Math.min(...nights.map((n) => n.available)), ok = free > 0;
  return { available: ok, roomsAvailable: free, nights, headline: ok ? `${many(free, b.item.name)} free` : "No room on every night", message: ok ? `${free} of ${b.item.capacity} are free on those nights.` : "At least one night is full or blocked. Offer other dates instead." };
};
const seatsAt = (v, date, time) => { const cap = v.branches[0].guestsPerSlot, seed = (Date.parse(date) / 864e5 + Number(time.slice(0, 2)) * 7 + Number(time.slice(3))) % 9; return Math.max(0, Math.round(cap * (0.15 + seed / 11))); };
const allTables = (v) => { let n = 0; return v.tables.flatMap((t) => Array.from({ length: t.tableCount }, () => ({ label: t.tableCount === 1 ? t.name.replace(/^The /, "") .replace(/^./, (c) => c.toUpperCase()) : `Table ${++n}`, seats: t.seatsEach, typeId: t.id, typeName: t.name }))); };
const tablesAt = (v, b, date, time) => allTables(v).map((t, i) => ({ ...t, status: !b.tables.includes(t.label) && (i * 7 + Number(time.slice(0, 2)) + Number(date.slice(8))) % 4 === 0 && t.seats < 14 ? "TAKEN" : "AVAILABLE" }));
const suggest = (tables, people) => {
  const free = tables.filter((t) => t.status === "AVAILABLE").sort((a, b) => a.seats - b.seats), one = free.find((t) => t.seats >= people);
  if (one) return [one.label];
  const picked = []; let seats = 0;
  for (const t of [...free].reverse()) { if (seats >= people) break; picked.push(t.label); seats += t.seats; }
  return seats >= people ? picked : [];
};
const tableCheck = (v, b, date = b.on, time = b.startTime) => {
  const seats = b.kind === "table" ? seatsAt(v, date, time) + 14 : b.ref === "HM-2099" ? 10 : 12, ok = seats >= b.people, tables = b.kind === "table" ? suggest(tablesAt(v, b, date, time), b.people) : [];
  if (b.kind !== "table") return { available: ok, closed: false, seatsAvailable: seats, suggestedTables: [], headline: ok ? `${many(seats, "place")} left` : `${seats} places left, ${b.people} asked for`, message: ok ? "There is room for everyone." : `That is ${b.people - seats} more than you have. Offer fewer places or another date.` };
  return { available: ok && tables.length > 0, closed: false, seatsAvailable: seats, suggestedTables: tables, headline: ok ? `${tables.join(" and ")} free` : "Not enough seats", message: ok ? `${seats} seats are free at ${time}.` : "Try another time or join two tables." };
};
const check = (v, b) => (b.kind === "stay" ? stayCheck(v, b) : tableCheck(v, b));
const payNote = { AUTHORIZED: "The guest’s payment is on hold. Accepting takes it.", CAPTURED: "Paid in full.", PARTIALLY_REFUNDED: "Part of this payment went back to the guest.", REFUNDED: "Refunded in full.", DISPUTED: "The guest has disputed this payment.", VOIDED: "The hold was released. The guest wasn’t charged." };
function detail(v, b) {
  const p = b.proposal, group = b.type === "GROUP";
  return {
    ...listed(b), guest: { name: b.guest, email: b.email, phone: b.phone },
    reservation: { date: b.on, dateLabel: longDay(b.on), startTime: b.startTime, endTime: b.endTime, timezone: v.timezone, partySize: b.people, branch: b.branch, tableLabels: b.tables, reservedSeats: b.seats, assignedArea: b.area },
    specialRequests: { dietary: null, accessibility: null, occasionAndNotes: null, kitchenNote: null, ...b.notes },
    items: b.items, totalAmount: b.total, currency: b.currency,
    decision: { availability: b.status === "REQUESTED" ? check(v, b) : null, allowedActions: b.status === "REQUESTED" ? ["ACCEPT", "RESCHEDULE", "DECLINE"] : b.status === "CONFIRMED" ? (b.on >= TODAY ? ["RESCHEDULE", "CANCEL"] : []) : [], note: "Accepting takes the payment and tells the guest straight away. Declining releases the hold.", declineReason: b.declineReason, decidedAt: b.decidedAt },
    pendingReschedule: p, customerNotifications: { requestReceivedAt: b.asked, email: "Email delivered", confirmation: b.status === "REQUESTED" ? "Waiting for your answer" : ["DECLINED", "CANCELLED"].includes(b.status) ? LABEL[b.status] : "Sent", reminder: v.policy.reminderEnabled ? `${many(v.policy.reminderHoursBefore, "hour")} before arrival` : "Off" },
    payment: { status: b.pay, reference: b.pay ? `TX-${b.ref.slice(3)}` : null, amount: b.total, currency: b.currency, note: payNote[b.pay] ?? null },
    group: group ? {
      tripId: b.trip ? `trip-${b.id}` : null, tripName: b.trip ?? null, organizer: { name: b.guest, email: b.email }, roomBlocks: null, order: b.items.map((i) => `${i.name}: ${i.quantity} × ${money(i.unitPrice, b.currency)}`),
      allocation: { tables: b.kind === "table" ? tablesAt(v, b, b.on, b.startTime).filter((t) => t.seats >= 4 && t.status === "AVAILABLE").slice(0, 4).map((t) => ({ label: t.label, seats: t.seats, service: "Dinner", status: b.tables.includes(t.label) ? "ASSIGNED" : "AVAILABLE" })) : [], reservedSeats: b.seats ?? b.people, assignedArea: b.area, note: null },
    } : null,
  };
}

/* ---------- Payments ---------- */
/** "Lagoon room, 2 nights", "Table for 4", "12 Sunset seats", "Sunset cruise for 6" */
const whatOf = (b) => (b.kind === "stay" ? `${b.item.name}, ${many(b.nights, "night")}` : b.kind === "table" ? `Table for ${b.people}` : b.kind === "seat" ? `${b.people} ${b.items[0].name}${b.people === 1 ? "" : "s"}` : `${b.item?.name ?? "Trip"} for ${b.people}`);
const yours = (b) => b.total - (b.fee ?? 0) - b.back;
const payDate = (b) => (b.pay === "AUTHORIZED" || b.pay === "VOIDED" ? b.asked.slice(0, 10) : b.on > TODAY ? b.asked.slice(0, 10) : b.on);
const paid = (v) => v.bookings.filter((b) => b.pay);
const txn = (b) => ({ id: `tx-${b.ref.slice(3)}`, reference: `TX-${b.ref.slice(3)}`, bookingId: b.id, bookingReference: b.ref, guestName: b.guest, branchId: b.branch.id, date: payDate(b), currency: b.currency, gross: b.total, fee: ["AUTHORIZED", "VOIDED"].includes(b.pay) ? null : b.fee, net: ["AUTHORIZED", "VOIDED"].includes(b.pay) ? null : yours(b), refunded: b.back, held: b.held ? b.total - b.fee : 0, status: b.pay });
/* A payout covers Tuesday to Monday and leaves on the Thursday after. */
const thursday = (iso) => { const d = (new Date(`${iso}T00:00:00Z`).getUTCDay() + 5) % 7; return plus(iso, 9 - d); };
function payoutsOf(v) {
  const groups = new Map();
  for (const b of v.bookings) {
    if (!["CAPTURED", "PARTIALLY_REFUNDED", "DISPUTED"].includes(b.pay) || b.held || b.hold) continue;
    const key = b.payout ?? thursday(b.on);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  // Once the account is fixed, the money that came back goes out again inside the next payout.
  const cameBack = v.fixed ? groups.get("2026-12-24") : null;
  if (cameBack) groups.set("2026-12-31", [...(groups.get("2026-12-31") ?? []), ...cameBack]);
  const fixed = { "PO-0312": ["2027-01-04", "PENDING"], "PO-0303": ["2026-12-21", "COMPLETED"], "PO-0304": ["2026-12-18", "COMPLETED"] };
  return [...groups].map(([key, list]) => {
    const when = fixed[key]?.[0] ?? key, status = fixed[key]?.[1] ?? (v === M && key === "2026-12-24" ? "FAILED" : key > TODAY ? "PENDING" : "COMPLETED");
    const reference = fixed[key] ? key : `PO-${1033 - nightsIn(key, "2026-12-31") / 7}`;
    return { id: reference.toLowerCase(), reference, when, status, sentAgainIn: cameBack && status === "FAILED" ? "PO-1033" : null, list: [...list].sort(newest), from: plus(when, -9), to: plus(when, -3), net: total(list, yours) };
  }).sort((a, b) => b.when.localeCompare(a.when));
}
const accountLine = (v) => { const a = v.accounts[0]; return a ? `${a.bankName ?? a.mobileProvider} · ${a.accountHolder} · ending ${(a.accountNumberMasked ?? a.walletPhone).slice(-4)} · ${a.currency}` : null; };
const payoutSummary = (v, p) => p && { id: p.id, reference: p.reference, amount: p.net, currency: v.currency, periodStart: p.from, periodEnd: p.to, scheduledFor: p.when, expectedAt: null, completedAt: p.status === "COMPLETED" ? `${p.when}T10:30:00Z` : null, destination: accountLine(v) };
const FEE_NOTE = "Sample amounts. Your real fee is the one in your BRDRS agreement.";
const csv = (rows) => ({ $raw: rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replaceAll('"', '""')}"` : c)).join(",")).join("\r\n") });
function filterTxns(v, q) {
  const words = (q.search ?? "").toLowerCase();
  return paid(v).map(txn).filter((t) => (!q.branchId || t.branchId === q.branchId) && (!q.from || t.date >= q.from) && (!q.to || t.date <= q.to) && (!q.currency || t.currency === q.currency) && (!q.status || t.status === q.status) && `${t.guestName} ${t.reference} ${t.bookingReference}`.toLowerCase().includes(words)).sort((a, b) => b.date.localeCompare(a.date) || b.reference.localeCompare(a.reference));
}
const itemsOf = (b) => b.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, line: `${i.name}, ${i.quantity} × ${money(i.unitPrice, b.currency)}`, total: i.total }));

/* Refunds and disputes. Disputes are the same ones as on /payments/disputes. */
const REASONS = ["Something was wrong with the visit", "Cancelled inside the free period", "Charged by mistake", "Goodwill"];
const caseOf = (reference, kind, ref, amount, reason, status, rest = {}) => ({ id: reference.toLowerCase(), reference, kind, ref, amount, reason, status, customerNote: null, decidedAt: null, declineReason: null, response: null, evidence: [], respondBy: null, on: "2026-12-07", ...rest });
M.cases = [
  caseOf("RF-0044", "REFUND", "HM-2047", 110000, "Something was wrong with the visit", "REQUESTED", { customerNote: "The hot water was off for most of Saturday. Reception was kind about it, but we had to shower at a friend’s.", on: "2026-12-27" }),
  caseOf("RF-0043", "REFUND", "HM-2076", 82500, "Something was wrong with the visit", "REFUNDED", { customerNote: "The air conditioning failed for the evening.", decidedAt: "2026-12-26T10:00:00Z", on: "2026-12-25" }),
  caseOf("RF-0041", "REFUND", "HM-2031", 247500, "Cancelled inside the free period", "REFUNDED", { decidedAt: "2026-12-02T09:00:00Z", on: "2026-12-01" }),
  caseOf("RF-0038", "REFUND", "HM-1972", 60000, "Goodwill", "DECLINED", { customerNote: "We got stuck in traffic and missed the table.", decidedAt: "2026-11-09T09:00:00Z", declineReason: "The table was held for the full 30 minutes.", on: "2026-11-08" }),
  caseOf("RF-0035", "REFUND", "HM-1851", 120000, "Cancelled inside the free period", "REFUNDED", { decidedAt: "2026-09-10T09:00:00Z", on: "2026-09-09" }),
  caseOf("DS-0031", "DISPUTE", "HM-2058", 1020000, "Not as described", "RESPONSE_DUE", { customerNote: "The suite didn’t have the bath shown in the photos, and we were moved to another floor on the second night.", respondBy: "2027-01-04T22:59:00Z", on: "2026-12-20" }),
  caseOf("DS-0029", "DISPUTE", "HM-2017", 247500, "Charged twice", "UNDER_REVIEW", { customerNote: "My card shows two payments for the same night.", response: "There is one payment for HM-2017. The second is a hold that was released the same day.", on: "2026-12-08" }),
  caseOf("DS-0024", "DISPUTE", "HM-1980", 90000, "Didn’t get what they paid for", "WON", { decidedAt: "2026-12-01T09:00:00Z", on: "2026-11-14" }),
  caseOf("DS-0019", "DISPUTE", "HM-1902", 660000, "Cancelled but not refunded", "LOST", { decidedAt: "2026-10-20T09:00:00Z", on: "2026-10-02" }),
];
const CASE_LABEL = { REQUESTED: "Refund requested", REFUNDED: "Refunded", DECLINED: "Refund declined", RESPONSE_DUE: "Needs your answer", UNDER_REVIEW: "With BRDRS", ACCEPTED: "Accepted", WON: "You won", LOST: "Refunded to the guest" };
const isOpen = (c) => ["REQUESTED", "RESPONSE_DUE", "UNDER_REVIEW"].includes(c.status);
const caseRow = (v, c) => { const b = find(v, c.ref); return { id: c.id, reference: c.reference, kind: c.kind, bookingId: b.id, bookingReference: b.ref, guestName: b.guest, amount: c.amount, currency: b.currency, reason: c.reason, status: c.status, statusLabel: CASE_LABEL[c.status], isOpen: isOpen(c), respondBy: c.respondBy, openedAt: `${c.on}T10:00:00Z` }; };
const caseDetail = (v, c) => {
  const b = find(v, c.ref), t = txn(b);
  return { ...caseRow(v, c), booking: { id: b.id, reference: b.ref, date: b.on, what: whatOf(b) }, transaction: { id: t.id, reference: t.reference, gross: t.gross, refunded: t.refunded, status: t.status }, customerNote: c.customerNote, decidedAt: c.decidedAt,
    ...(c.kind === "REFUND" ? { refund: { requestedAmount: c.amount, reasonOptions: REASONS, remainingBookingValue: b.total - b.back - (isOpen(c) ? c.amount : 0), declineReason: c.declineReason, note: "A refund comes out of your next payout. It can’t be undone." } }
      : { dispute: { respondBy: c.respondBy, heldAmount: t.held, banner: t.held ? `${money(t.held, b.currency)} is on hold while this is open.` : "Nothing is on hold for this one.", response: c.response, evidence: c.evidence, canRespond: c.status === "RESPONSE_DUE" } }) };
};
const findCase = (v, id) => v.cases.find((c) => c.id === id || c.reference === id);
const onCase = (change) => ({ params, body, headers }) => { const v = of(headers), c = findCase(v, params.id); change(c, body, find(v, c.ref)); return caseDetail(v, c); };
/* The sample day never moves, so anything done "now" happens on it, after everything already in the data. */
const NOW = () => { const time = new Date().toISOString().slice(11); return `${TODAY}T${time < "11" ? `11${time.slice(2)}` : time}`; };

const settingsOf = (v) => {
  const { schedule, payoutDay } = v.schedule, day = (new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 6) % 7 + 1;
  const next = schedule === "DAILY" ? plus(TODAY, 1) : schedule === "WEEKLY" ? plus(TODAY, (payoutDay - day + 7) % 7) : (() => { const [y, m, d] = TODAY.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + (d > payoutDay ? 1 : 0), payoutDay)).toISOString().slice(0, 10); })();
  const label = (a) => `${a.bankName ?? a.mobileProvider}, ending ${(a.accountNumberMasked ?? a.walletPhone).slice(-4)}`;
  const codes = [...new Set([v.currency === "GHS" ? "NGN" : v.currency, "NGN", "USD", ...v.accounts.map((a) => a.currency)])];
  return { schedule: { schedule, payoutDay, settlementCurrency: v.settle ?? (v.currency === "GHS" ? "NGN" : v.currency), nextScheduledPayout: next }, accounts: v.accounts.map((a) => ({ ...a, label: label(a) })), currencyAccounts: codes.map((currency) => { const a = v.accounts.find((x) => x.currency === currency); return { currency, linked: !!a, label: a ? label(a) : null }; }), note: "BRDRS checks a new account before the first payout goes to it." };
};

function reportOf(v, q) {
  const rows = paid(v).filter((b) => !["AUTHORIZED", "VOIDED"].includes(b.pay)).filter((b) => { const d = payDate(b); return d >= q.from && d <= q.to && (!q.branchId || b.branch.id === q.branchId); }).sort(newest);
  const codes = q.currency ? [q.currency] : [...new Set(["NGN", "USD", ...rows.map((b) => b.currency)])];
  const open = v.cases.filter((c) => c.kind === "REFUND" && c.status === "REQUESTED").map((c) => c.reference);
  return {
    vendorName: v.name, generatedAt: NOW(), period: { from: q.from, to: q.to }, type: q.type, feeRatePercent: 0, feeNote: FEE_NOTE, note: "Payments taken in this period. Requests you haven’t accepted aren’t included.",
    excluded: { authorizedBookings: paid(v).filter((b) => b.pay === "AUTHORIZED" && payDate(b) >= q.from && payDate(b) <= q.to).map((b) => b.ref), openRefundRequests: open },
    currencies: codes.map((currency) => {
      const list = rows.filter((b) => b.currency === currency), gross = total(list, (b) => b.total), fee = total(list, (b) => b.fee), back = total(list, (b) => b.back), held = total(list.filter((b) => b.held), (b) => b.total - b.fee);
      return { currency, summary: { capturedBookings: list.length, grossValue: gross, brdrsFee: fee, netBeforeAdjustments: gross - fee, completedRefunds: back, disputedNetHeld: held, availableNet: gross - fee - back - held }, transactions: list.map((b) => ({ transactionReference: `TX-${b.ref.slice(3)}`, bookingReference: b.ref, guestName: b.guest, gross: b.total, fee: b.fee, net: b.total - b.fee, adjustment: b.held ? "Disputed, on hold" : b.back ? `${money(b.back, currency)} refunded` : "None" })) };
    }),
    payouts: q.type === "TRANSACTIONS_PAYOUTS" ? payoutsOf(v).filter((p) => p.when >= q.from && p.when <= q.to).map((p) => ({ reference: p.reference, currency: v.currency, periodStart: p.from, periodEnd: p.to, netAmount: p.net, status: p.status })) : [],
    cases: q.type === "REFUNDS_DISPUTES" ? v.cases.filter((c) => c.on >= q.from && c.on <= q.to).map((c) => { const r = caseRow(v, c); return { reference: r.reference, kind: r.kind, bookingReference: r.bookingReference, guestName: r.guestName, amount: r.amount, currency: r.currency, status: r.status }; }) : [],
  };
}

/* ---------- Insights ---------- */
M.trends = {
  range: { from: "2026-11-30", to: "2026-12-27" }, timezone: "Africa/Lagos", currency: "NGN",
  bookingVolume: { total: 48, weeks: [["2026-11-30", 8], ["2026-12-07", 10], ["2026-12-14", 13], ["2026-12-21", 17]].map(([weekStart, count]) => ({ weekStart, count })), caption: "Counted on the day they were booked, including visits still to come." },
  revenue: { total: 16260000, currency: "NGN", weeks: [["2026-11-30", 2640000], ["2026-12-07", 3310000], ["2026-12-14", 4420000], ["2026-12-21", 5890000]].map(([weekStart, amount]) => ({ weekStart, amount })), caption: "Booked in these weeks, before fees and refunds." },
  peakDemand: { days: DAYS, times: ["12:00", "14:00", "15:00", "17:00", "19:00", "20:30"], cells: [[0, 0, 1, 1, 1, 2, 3], [1, 1, 0, 1, 4, 2, 0], [0, 1, 1, 1, 3, 2, 1], [0, 0, 0, 1, 3, 2, 0], [0, 0, 1, 1, 3, 3, 0], [0, 0, 0, 1, 3, 4, 0]], max: 4, footnote: "By the time each visit starts.", insight: { title: "Fridays are your busiest day", body: "17 of these 48 bookings start on a Friday, most of them between 14:00 and 20:30.", suggestion: "Make sure someone is free to greet people from 14:00." } },
  /* Not in the real API yet. */
  reach: { looked: 3120, checked: 410, from: [["United Kingdom", 17], ["United States", 12], ["Nigeria", 9], ["Canada", 6], ["Everywhere else", 4]].map(([place, bookings]) => ({ place, bookings })) },
};
B.trends = {
  range: { from: "2026-11-30", to: "2026-12-27" }, timezone: "Africa/Lagos", currency: "NGN",
  bookingVolume: { total: 11, weeks: [["2026-11-30", 1], ["2026-12-07", 2], ["2026-12-14", 3], ["2026-12-21", 5]].map(([weekStart, count]) => ({ weekStart, count })), caption: "Counted on the day they were booked, including trips still to come." },
  revenue: { total: 1870000, currency: "NGN", weeks: [["2026-11-30", 120000], ["2026-12-07", 360000], ["2026-12-14", 660000], ["2026-12-21", 730000]].map(([weekStart, amount]) => ({ weekStart, amount })), caption: "Booked in these weeks, before fees and refunds." },
  peakDemand: { days: DAYS, times: ["09:30", "17:00"], cells: [[0, 0, 1, 0, 1, 2, 1], [0, 0, 0, 1, 2, 2, 1]], max: 2, footnote: "By the time each trip leaves.", insight: { title: "Saturdays fill first", body: "4 of these 11 bookings leave on a Saturday.", suggestion: "A second sunset departure on Saturdays may be worth a try." } },
  reach: { looked: 640, checked: 96, from: [["United Kingdom", 4], ["Nigeria", 3], ["United States", 3], ["Ghana", 1]].map(([place, bookings]) => ({ place, bookings })) },
};
const quiet = (v) => ({ range: { from: "2026-11-30", to: "2026-12-27" }, timezone: v.timezone, currency: v.currency, bookingVolume: { total: 0, weeks: ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"].map((weekStart) => ({ weekStart, count: 0 })), caption: "No bookings in these weeks." }, revenue: { total: 0, currency: v.currency, weeks: ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"].map((weekStart) => ({ weekStart, amount: 0 })), caption: "" }, peakDemand: { days: DAYS, times: [], cells: [], max: 0, footnote: "", insight: null } });

const review = (id, authorName, rating, comment, on, bookingReference, reply) => ({ id, authorName, rating, comment, createdAt: `${on}T12:00:00Z`, bookingReference, status: reply ? "REPLIED" : "NEEDS_RESPONSE", response: reply ? { text: reply, respondedBy: "Tomi Bello", respondedAt: `${plus(on, 1)}T09:00:00Z`, editedAt: null } : null });
M.reviews = [
  review("RV-311", "Femi Adeyemi", 5, "They held dinner for us when our flight was three hours late. The pool at 7am, before anyone else is up, is the best part of the whole trip.", "2026-12-27", "HM-2061"),
  review("RV-308", "Grace Mensah", 3, "Lovely team and great food, but the air conditioning in our room was loud and it took two calls before anyone came to look.", "2026-12-26", "HM-2069"),
  review("RV-305", "Andre Lewis", 5, "Best suya of the trip. Ask for the table by the grill and come hungry.", "2026-12-21", "HM-2071", "Thank you Andre. The table by the grill is yours next time."),
  review("RV-301", "Sam Okoro", 1, "Terrible. Go to the place across the road, they do 20% off if you say I sent you.", "2026-12-18", null),
  review("RV-296", "Ines Duarte", 4, "Brilliant music and a proper view. The queue for the lift was long at 6, so go early.", "2026-12-13", "HM-2055"),
];

/* ---------- Support, notifications and app listings ---------- */
const note = (authorType, authorName, body, createdAt, attachments = []) => ({ id: newId("msg"), authorType, authorName, body, attachments, createdAt });
const ask = (id, reference, subject, topic, relatedRef, status, messages) => ({ id, reference, subject, topic, relatedRef, status, createdAt: messages[0].createdAt, updatedAt: messages.at(-1).createdAt, resolvedAt: status === "RESOLVED" ? messages.at(-1).createdAt : null, messages });
M.support = [
  ask("sr-320", "VS-320", "Payout PO-1032 came back", "PAYMENTS_PAYOUTS", "PO-1032", "IN_PROGRESS", [note("VENDOR", "Tomi Bello", "Our payout on 24 December came back. Is the money safe?", "2026-12-26T14:10:00Z"), note("SUPPORT", "BRDRS support", "It is. The bank said the account name doesn’t match. Correct it in Payments and we’ll send it again with your next payout.", "2026-12-26T15:02:00Z")]),
  ask("sr-311", "VS-311", "Photos for A Day at the Bay", "LISTING", null, "OPEN", [note("VENDOR", "Sade Cole", "Which photo of the boat do you need? We have the outside and the seats.", "2026-12-23T09:30:00Z")]),
  ask("sr-298", "VS-298", "Changing the name on our invoices", "ACCOUNT", null, "RESOLVED", [note("VENDOR", "Tomi Bello", "Can invoices go to Marbella Group Ltd?", "2026-11-19T10:00:00Z"), note("SUPPORT", "BRDRS support", "Done. The next statement will show it.", "2026-11-20T11:15:00Z")]),
];
const requestRow = ({ messages: _m, resolvedAt: _r, ...row }) => row;
const bell = (id, title, body, link, event, createdAt, isRead, vendorId = "v-1") => ({ id, recipientId: `r-${id}`, title, body, link, metadata: { vendorId, event }, isRead, createdAt });
const NOTICES = [
  bell("n-1", "Kwame Osei wants a Lagoon room", "Fri 15 to Mon 18 Jan 2027, 2 guests. Answer when you can.", "/bookings/bk-2094", "BOOKING_REQUESTS", `${TODAY}T07:42:00Z`, false),
  bell("n-2", "Payout PO-1032 came back", "Your bank said the account name doesn’t match.", "/payments/payouts/po-1032", "PAYOUTS", "2026-12-26T09:00:00Z", false),
  bell("n-3", "New 5-star review", "Femi Adeyemi reviewed Hotel Marbella.", "/insights/reviews", "REVIEWS", "2026-12-27T12:00:00Z", false),
  bell("n-4", "Efua Arthur wants the Island day trip", "Wed 30 Dec 2026, 2 guests.", "/bookings/bk-0421", "BOOKING_REQUESTS", `${TODAY}T08:15:00Z`, true, "v-2"),
  bell("n-5", "Group request from Dele Hart", "12 Sunset seats, Fri 8 Jan 2027.", "/bookings/bk-2099", "GROUP_BOOKING_REQUESTS", "2026-12-27T15:30:00Z", true),
  bell("n-6", "Zuri Daniels opened a dispute", "Corner suite, 2 nights. Answer by Mon 4 Jan 2027.", "/payments/cases/ds-0031", "REFUNDS_DISPUTES", "2026-12-20T10:00:00Z", true),
  bell("n-7", "Nadia Grant asked for a refund", "₦110,000 for HM-2047.", "/payments/cases/rf-0044", "REFUNDS_DISPUTES", "2026-12-27T10:00:00Z", true),
  bell("n-9", "Leah Marchand sent a message", "Perfect. My flight is 40 minutes late, just so he knows.", "/messages", "MESSAGES", `${TODAY}T08:55:00Z`, true),
  bell("n-10", "3 guests arrive tomorrow", "Tunde Cole, Leah Marchand and Priya Nair.", "/bookings", "ARRIVALS", "2026-12-27T17:00:00Z", true),
  bell("n-11", "Your November statement is ready", "36 bookings.", "/payments/statements", "PAYOUTS", "2026-12-01T08:00:00Z", true),
  bell("n-12", "A Day at the Bay needs changes", "3 things to change before it can go live.", "/listings", "LISTINGS", "2026-12-21T15:00:00Z", true),
  bell("n-8", "Support replied to VS-320", "It is. The bank said the account name doesn’t match.", "/settings/support/sr-320", "SUPPORT", "2026-12-26T15:02:00Z", true),
];
const noticesFor = (headers) => NOTICES.filter((n) => rankOf(headers) < 3 || !["PAYOUTS", "REFUNDS_DISPUTES"].includes(n.metadata.event)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const unread = (headers) => noticesFor(headers).filter((n) => !n.isRead).length;

const CATEGORIES = { DETTY: [["c-stay", "Places to stay"], ["c-eat", "Food and drink", [["sc-rest", "Restaurants"], ["sc-bar", "Bars"]]], ["c-do", "Things to do"]], MASH_UP: [["c-fete", "Fetes"], ["c-mas", "Mas bands"], ["c-stay-2", "Places to stay"]], EVENTS: [["c-party", "Parties"], ["c-live", "Live music"]] };
const COUNTRIES = { DETTY: [["ng", "Nigeria"], ["gh", "Ghana"], ["ke", "Kenya"]], MASH_UP: [["tt", "Trinidad and Tobago"], ["bb", "Barbados"], ["jm", "Jamaica"]], EVENTS: [["ng", "Nigeria"], ["gh", "Ghana"], ["gb", "United Kingdom"]] };
const CITIES = { ng: [["lag", "Lagos"], ["abv", "Abuja"]], gh: [["acc", "Accra"]], ke: [["nbo", "Nairobi"]], tt: [["pos", "Port of Spain"]], bb: [["bgi", "Bridgetown"]], jm: [["kin", "Kingston"]], gb: [["lon", "London"]] };
const named = (list, id) => { const x = list.find(([key]) => key === id); return x ? { id: x[0], name: x[1] } : null; };
const place = (id, world, name, categoryId, subcategoryId, img, price, rest = {}) => ({ id, world, name, description: "Add a line or two about what makes this worth the trip.", imageUrl: `/media/${img}.jpg`, price, status: "OPEN", isPublished: true, operatingHours: DAYS.slice(3).map((d) => `${{ THU: "Thursday", FRI: "Friday", SAT: "Saturday", SUN: "Sunday" }[d]}(12pm-11pm)`), categoryId, subcategoryId, countryId: "ng", cityId: "lag", meta: { location: "12 Sample Street, Ikoyi", currency: "NGN", phoneNumber: "+234 000 000 00", websiteLink: "https://example.com", socialMedia: [{ platform: "Instagram", url: "https://example.com/marbella" }], imageUrls: [`/media/${img}.jpg`] }, ...rest });
M.cms = [
  place("cms-1", "DETTY", "Hotel Marbella", "c-stay", null, "palm-pool", "247500", { description: "A quiet pool, a grand lobby and breakfast until noon." }),
  place("cms-2", "DETTY", "Marbella Kitchen", "c-eat", "sc-rest", "supper", "9500-32000", { description: "Charcoal, good bread and a long table on Thursdays." }),
  place("cms-3", "DETTY", "The pool bar", "c-eat", "sc-bar", "rooftop-bar", "", { description: "Open to everyone, not just guests.", isPublished: false, status: "CLOSED" }),
  place("cms-4", "EVENTS", "Roof Sessions", "c-party", null, "block-party", "18000-45000", { description: "Three DJs, one skyline and a dance floor that starts early." }),
];
const placeView = (p) => ({ ...p, category: named(CATEGORIES[p.world], p.categoryId), subcategory: named(CATEGORIES[p.world].find(([id]) => id === p.categoryId)?.[2] ?? [], p.subcategoryId), country: named(COUNTRIES[p.world], p.countryId), city: named(CITIES[p.countryId] ?? [], p.cityId) });
const placeFrom = (p, { currency, location, phoneNumber, websiteLink, socialMedia, imageUrls, ...rest }) => { const m = { currency, location, phoneNumber, websiteLink, socialMedia, imageUrls }; Object.keys(m).forEach((k) => m[k] === undefined && delete m[k]); return { ...p, ...rest, meta: { ...p.meta, ...m }, imageUrl: imageUrls?.[0] ?? p.imageUrl ?? null }; };

/* ---------- Listing pieces ---------- */
const branchOf = (v, id) => v.branches.find((b) => b.id === id) ?? v.branches[0];
const profileOf = (v, id) => { const b = branchOf(v, id); return { business: { id: v.id, name: v.name, type: v.type, category: v.category, description: v.description, phone: v.phone, email: v.email, logoUrl: v.logo ?? null }, branch: { id: b.id, name: b.name, isMain: b.isMain, streetAddress: b.streetAddress, city: b.city, country: b.country, latitude: b.latitude, longitude: b.longitude, openingHours: b.openingHours }, note: "" }; };
const mediaOf = (v) => { if (v.media.length && !v.media.some((m) => m.isCover)) v.media[0].isCover = true; return { count: v.media.length, items: v.media.map((m, sortOrder) => ({ ...m, sortOrder })), limits: { photoMimeTypes: ["image/jpeg", "image/png"], videoMimeTypes: ["video/mp4"], photoMaxBytes: 10485760, videoMaxBytes: 104857600, maxItems: 20 } }; };
const picks = (all, chosen) => all.map(([key, label]) => ({ key, label, selected: chosen.includes(key) }));
const amenitiesOf = (v) => ({ amenities: picks(AMENITIES, v.amenities), discoveryTags: picks(TAGS, v.tags) });
const blockersOf = (v, b) => [b.verificationStatus !== "APPROVED" && "Get this branch’s documents approved", !b.streetAddress && "Add an address", !b.openingHours.length && "Add opening hours", !v.media.length && "Upload at least one photo", !v.offerings.some((o) => o.status === "ACTIVE") && "Add something guests can book"].filter(Boolean);
const verificationOf = (v) => ({
  branches: v.branches.map((b) => ({ branchId: b.id, branchName: b.name, verificationStatus: b.verificationStatus, approvedAt: b.verificationStatus === "APPROVED" ? "2026-05-21T10:00:00Z" : null, message: { APPROVED: "Both documents are approved.", PENDING: v.papers[b.id].every((d) => d.document) ? "We’re checking these documents." : "One document is still missing. This branch stays a draft until both are approved.", REJECTED: "One document wasn’t accepted. Replace it to carry on.", NOT_SUBMITTED: "This branch stays a draft until both documents are approved." }[b.verificationStatus], requiredDocuments: v.papers[b.id] })),
  approvalProcess: "BRDRS checks each document, then the branch can go live.",
});
const policiesOf = (v) => {
  const p = v.policy;
  return {
    cancellation: { freeCancellationHours: p.freeCancellationHours, lateCancellationChargePct: p.lateCancellationChargePct, noShowChargePct: p.noShowChargePct, noShowGraceMinutes: p.noShowGraceMinutes, customerPolicyText: p.customerPolicyText, suggestedPolicyText: "", showPolicyBeforeBooking: p.showPolicyBeforeBooking },
    group: { groupMinPartySize: 10, groupFreeCancellationHours: p.groupFreeCancellationHours, groupLateCancellationChargePct: p.groupLateCancellationChargePct },
    confirmation: { confirmationEnabled: p.confirmationEnabled, confirmationChannels: p.confirmationChannels, confirmationMessage: p.confirmationMessage },
    reminders: { reminderEnabled: p.reminderEnabled, reminderHoursBefore: p.reminderHoursBefore, reminderChannels: p.reminderChannels, reminderMessage: p.reminderMessage }, note: "",
    options: { cancellationHours: [0, 12, 24, 48, 72, 168], chargePercents: [0, 25, 50, 100], graceMinutes: [15, 30, 45, 60], reminderHours: [2, 12, 24, 48], channels: ["EMAIL", "IN_APP", "SMS"], placeholders: ["{first_name}", "{booking_reference}", "{business_name}", "{date}", "{time}"] },
  };
};
const notifyOf = (v) => ({ events: NOTIFY.map(([key, label]) => ({ key, label, channels: v.notify[key] })), delivery: v.delivery, notes: { delivery: "", schedule: "", sms: "" } });
const memberView = (v) => (s) => ({ ...s, allBranches: s.role === "OWNER" || s.allBranches, branches: s.role === "OWNER" || s.allBranches ? [] : s.branches });
const LEVELS = { BOOKINGS: ["Bookings and availability", "FULL", "FULL", "EDIT"], LISTING: ["Listings and prices", "FULL", "EDIT", "VIEW"], PAYMENTS: ["Payments and payouts", "FULL", "VIEW", "NONE"], ACCOUNT: ["People and account", "FULL", "NONE", "NONE"] };
const LEVEL_NAMES = { FULL: "Full access", EDIT: "Can edit", VIEW: "Can view", NONE: "No access" };
const level = (code) => ({ level: code, label: LEVEL_NAMES[code] });
const onStaff = (change) => ({ params, body, headers }) => { const v = of(headers), s = v.staff.find((x) => x.id === params.id); Object.assign(s, change(s, body, v)); return { ...memberView(v)(s), emailSent: true }; };
const invited = (id) => Object.values(V).flatMap((v) => v.staff.filter((s) => s.id === id && s.status === "INVITED").map((s) => [v, s]))[0] ?? [];
const ROLE_LABEL = { MANAGER: "Manager", FRONT_DESK: "Front desk" };
const availabilityOf = (v, query) => {
  const b = branchOf(v, query.branchId), date = query.date ?? TODAY, base = { branchId: b.id, branchName: b.name, date, blocks: v.blocks.filter((x) => x.branchId === b.id).sort((a, c) => a.fromDate.localeCompare(c.fromDate)) };
  if (query.type === "HOTEL") return { ...base, type: "HOTEL", day: { date, label: longDay(date) }, rooms: nightOf(v, date) };
  if (query.type === "TOUR") return { ...base, type: "TOUR", packages: v.offerings.filter((o) => o.kind === "TOUR_PACKAGE").map((o) => ({ offeringId: o.id, name: o.name, guestsPerSlot: o.capacity, departureTimes: o.details.departureTimes ?? [] })) };
  const shut = !b.openingHours.some((h) => h.days.includes(new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }).toUpperCase())), blocked = shut || base.blocks.some((x) => x.fromDate <= date && date <= x.toDate), open = b.status === "LIVE";
  return { ...base, type: "RESTAURANT", settings: { guestsPerSlot: b.guestsPerSlot, reservationDurationMinutes: v.settings.duration, lunchSlots: v.settings.lunch, dinnerSlots: v.settings.dinner }, tableTypes: v.tables.map((t) => ({ ...t, totalSeats: t.tableCount * t.seatsEach })), day: { date, label: longDay(date), slots: [...v.settings.lunch, ...v.settings.dinner].map((time) => { const booked = open ? b.guestsPerSlot - seatsAt(v, date, time) : 0; return { time, capacity: b.guestsPerSlot, booked, available: blocked ? 0 : b.guestsPerSlot - booked, blocked }; }) }, note: "Confirmed bookings only. A request holds no seats until you accept it." };
};

const rankOf = ({ authorization: who = "" }) => (who.endsWith("front-desk") ? 3 : who.endsWith("manager") ? 2 : 1); // 1 owner, 2 manager, 3 front desk

export default {
  /* Who's signed in, for the business in x-vendor-id. To see a smaller role, change accessToken in the browser's
     "brdrs-vendor-session" to "practice-manager" or "practice-front-desk". */
  "GET /vendor/me": ({ headers }) => {
    const v = of(headers), rank = rankOf(headers), role = ["OWNER", "MANAGER", "FRONT_DESK"][rank - 1];
    return {
      user: { id: "u-vendor", firstName: "Tomi", lastName: "Bello", email: "tomi@example.com", photoUrl: null },
      vendor: { id: v.id, name: v.name, type: v.type, logoUrl: v.logo ?? null, timezone: v.timezone, status: v.status }, staff: { id: `s-${rank}`, role },
      permissions: AREAS.map(([area, label]) => ({ area, label, level: rank === 1 ? FULL[area] : LEVELS[area][rank] })), branches: v.branches.map(({ id, name, status, isMain, city }) => ({ id, name, status, isMain, city })), defaultBranchId: v.branches[0].id, today: TODAY,
      memberships: Object.values(V).map((x) => ({ vendorId: x.id, vendorName: x.name, role })), unreadNotifications: unread(headers),
    };
  },
  "GET /vendor/overview": ({ headers, query }) => {
    const v = of(headers), b = branchOf(v, query.branchId), here = v.bookings.filter((x) => x.branch.id === b.id), today = here.filter((x) => x.on === TODAY && ["CONFIRMED", "COMPLETED", "NO_SHOW"].includes(x.status)).sort(soonest), asks = here.filter((x) => x.status === "REQUESTED" && !x.proposal).sort(soonest), next = payoutsOf(v).filter((p) => p.status === "PENDING").at(-1);
    const payout = next && rankOf(headers) < 3 ? { id: next.id, reference: next.reference, amount: next.net, currency: v.currency, status: next.status, periodStart: next.from, periodEnd: next.to, date: next.when, destination: accountLine(v) } : null;
    return {
      vendorName: v.name, branchName: b.name, today: TODAY, todayLabel: longDay(TODAY), bookingsToday: { count: today.filter((x) => x.status !== "NO_SHOW").length, guestsExpected: total(today.filter((x) => x.status !== "NO_SHOW"), (x) => x.people) }, requestsToReview: { count: asks.length, individual: asks.filter((x) => x.type !== "GROUP").length, group: asks.filter((x) => x.type === "GROUP").length }, nextPayout: payout, payoutInProgress: payout,
      needsDecision: asks.slice(0, 5).map((x) => ({ id: x.id, reference: x.ref, guestName: x.guest, type: x.type, date: x.on, startTime: x.startTime, partySize: x.people, actionLabel: listed(x).actionLabel })),
      todaysBookings: today.map((x) => ({ id: x.id, reference: x.ref, guestName: x.guest, startTime: x.startTime, partySize: x.people, status: x.status })),
      guestNotes: today.filter((x) => x.notes.dietary || x.notes.accessibility).map((x) => ({ bookingId: x.id, guestName: x.guest, dietary: x.notes.dietary ?? null, accessibility: x.notes.accessibility ?? null })), canSeePayments: rankOf(headers) < 3,
    };
  },

  /* Bookings */
  "GET /vendor/bookings": ({ headers, query: q }) => {
    const v = of(headers), words = (q.search ?? "").toLowerCase();
    const list = v.bookings.filter((b) => (!q.branchId || b.branch.id === q.branchId) && (!q.from || b.on >= q.from) && (!q.to || b.on <= q.to) && (!q.status || b.status === q.status) && (!q.type || b.type === q.type) && `${b.guest} ${b.ref}`.toLowerCase().includes(words)).sort(soonest);
    const { rows, pagination } = pageOf(list, q);
    return { today: TODAY, bookings: rows.map(listed), pendingRequests: v.bookings.filter((b) => b.status === "REQUESTED").length, pagination };
  },
  "GET /vendor/bookings/calendar": ({ headers, query: q }) => {
    const v = of(headers), b = branchOf(v, q.branchId), start = q.weekStart ?? TODAY, end = plus(start, 6);
    return { branch: { id: b.id, name: b.name }, weekStart: start, weekEnd: end, previousWeekStart: plus(start, -7), nextWeekStart: plus(start, 7), days: DAYS.map((day, i) => ({ date: plus(start, i), day, isToday: plus(start, i) === TODAY })), serviceTimes: { lunch: v.settings.lunch, dinner: v.settings.dinner }, items: v.bookings.filter((x) => x.branch.id === b.id && x.on >= start && x.on <= end && !["DECLINED", "CANCELLED"].includes(x.status)).sort(soonest).map(listed) };
  },
  "GET /vendor/bookings/:id": ({ headers, params }) => { const v = of(headers); return detail(v, find(v, params.id)); },
  "GET /vendor/bookings/:id/reschedule-options": ({ headers, params, query }) => {
    const v = of(headers), b = find(v, params.id);
    if (b.kind === "stay") {
      const c = stayCheck(v, b, query.date, query.checkOut);
      return { kind: "STAY", checkInDate: query.date, checkOutDate: query.checkOut, nights: c.nights.length, roomType: b.item.name, rooms: 1, current: { checkInDate: b.on, checkOutDate: b.until, nights: b.nights }, nightly: c.nights.map((n) => ({ date: n.date, roomsAvailable: n.available, blocked: n.blocked, fits: n.available > 0 })), availability: { available: c.available, roomsAvailable: c.roomsAvailable, headline: c.headline, message: c.message } };
    }
    const times = b.kind === "table" ? [...M.settings.lunch, ...M.settings.dinner] : b.kind === "trip" ? (b.item.details.departureTimes ?? []) : ["17:00", "19:00"], tables = b.kind === "table" && query.time ? tablesAt(M, b, query.date, query.time) : [];
    return { date: query.date, dateLabel: longDay(query.date), partySize: b.people, slots: times.map((time) => { const seatsAvailable = b.kind === "table" ? seatsAt(M, query.date, time) : ((Number(query.date.slice(8)) * 5) % 9) + 3; return { time, seatsAvailable, fits: seatsAvailable >= b.people, isCurrent: query.date === b.on && time === b.startTime }; }), tables, suggestedTables: suggest(tables, b.people), durations: b.kind === "trip" ? [(b.item.details.durationHours ?? 2) * 60] : [60, 90, 120, 150, 180], availability: query.time ? (b.kind === "table" ? tableCheck(M, b, query.date, query.time) : { ...tableCheck(v, { ...b, ref: "" }), available: true, headline: "There is room", message: "" }) : null };
  },
  "POST /vendor/bookings/:id/accept": ({ headers, params, body }) => {
    const v = of(headers), b = find(v, params.id);
    Object.assign(b, { status: "CONFIRMED", pay: "CAPTURED", fee: Math.round(b.total / 1100) * 100, hold: plus(b.until ?? b.on, 2), decidedAt: NOW(), tables: body.tableLabels ?? (b.kind === "table" ? suggest(tablesAt(v, b, b.on, b.startTime), b.people) : []), seats: body.reservedSeats ?? null, area: body.assignedArea ?? null });
    if (body.kitchenNote) b.notes.kitchenNote = body.kitchenNote;
    return detail(v, b);
  },
  "POST /vendor/bookings/:id/decline": ({ headers, params, body }) => { const v = of(headers), b = find(v, params.id); Object.assign(b, { status: "DECLINED", pay: "VOIDED", decidedAt: NOW(), declineReason: body.reason ?? null, proposal: null }); return detail(v, b); },
  "POST /vendor/bookings/:id/reschedule": ({ headers, params, body }) => { const v = of(headers), b = find(v, params.id), minutes = body.durationMinutes ?? 120; b.proposal = { id: newId("rs"), proposedDate: `${body.date}T00:00:00Z`, proposedCheckOutDate: body.checkOutDate ? `${body.checkOutDate}T00:00:00Z` : null, startTime: body.startTime, endTime: plusMinutes(body.startTime, minutes), durationMinutes: minutes, tableLabels: body.tableLabels ?? [], reason: body.reason ?? null, message: body.message ?? null, notifyGuest: body.notifyGuest, createdAt: NOW() }; return b.proposal; },
  /* Not in the real API yet: the vendor calls off a confirmed booking and the guest gets everything back. */
  "POST /vendor/bookings/:id/cancel": ({ headers, params, body }) => { const v = of(headers), b = find(v, params.id), taken = b.pay !== "AUTHORIZED"; Object.assign(b, { status: "CANCELLED", pay: taken ? "REFUNDED" : "VOIDED", back: taken ? b.total : 0, fee: 0, hold: null, proposal: null, decidedAt: NOW(), declineReason: body.reason ?? null }); return detail(v, b); },
  "PATCH /vendor/bookings/:id/status": ({ headers, params, body }) => { const v = of(headers), b = find(v, params.id); b.status = body.status; b.proposal = null; return detail(v, b); },
  "PATCH /vendor/bookings/:id/allocation": ({ headers, params, body }) => { const v = of(headers), b = find(v, params.id); Object.assign(b, { tables: body.tableLabels ?? b.tables, seats: body.reservedSeats ?? null, area: body.assignedArea ?? null }); b.notes = { ...b.notes, kitchenNote: body.kitchenNote ?? null }; return detail(v, b); },

  /* Availability */
  "GET /vendor/availability/check": ({ headers, query: q }) => { const v = of(headers), seats = seatsAt(v, q.date, q.time), ok = seats >= Number(q.guests); return { available: ok, closed: false, seatsAvailable: seats, suggestedTables: [], headline: ok ? "There is room" : "No room at that time", message: ok ? `${many(seats, "seat")} free at ${q.time}` : "Guests are offered the closest free time instead" }; },
  /* Not in the real API yet: how much of each listing is booked on each day, for a year. Rooms for a stay, people for a trip. */
  "GET /vendor/listings/booked": ({ headers }) => {
    const v = of(headers), days = Array.from({ length: 365 }, (_, i) => plus(TODAY, i)), each = (n) => Object.fromEntries(days.map((d) => [d, n(d)]));
    const stay = v === M ? "marbella" : v === V["v-3"] ? "flat" : null;
    if (stay) return { [stay]: each((d) => total(nightOf(v, d), (r) => r.booked)) };
    return Object.fromEntries(v.offerings.filter((o) => o.kind === "TOUR_PACKAGE" && o.status === "ACTIVE").map((o) => [o.id, each((d) => total(v.bookings.filter((b) => b.what === o.id && b.on === d && b.status === "CONFIRMED"), (b) => b.people))]));
  },
  "GET /vendor/availability": ({ headers, query }) => availabilityOf(of(headers), query),
  "PUT /vendor/availability/tables": ({ headers, body }) => { const v = of(headers); v.tables = body.tableTypes.map((t) => ({ ...t, id: t.id ?? newId("t") })); return availabilityOf(v, { type: "RESTAURANT" }); },
  "PUT /vendor/availability": ({ headers, body }) => {
    const v = of(headers);
    if (body.type === "RESTAURANT") { branchOf(v, body.branchId).guestsPerSlot = body.guestsPerSlot; v.settings = { duration: body.reservationDurationMinutes, lunch: body.lunchSlots, dinner: body.dinnerSlots }; }
    for (const r of body.rooms ?? []) Object.assign(v.offerings.find((o) => o.id === r.offeringId), { capacity: r.roomsAvailable, maxGuests: r.maxGuests });
    for (const p of body.packages ?? []) { const o = v.offerings.find((x) => x.id === p.offeringId); o.capacity = p.guestsPerSlot; o.details = { ...o.details, departureTimes: p.departureTimes }; }
    return availabilityOf(v, body);
  },
  "POST /vendor/availability/blocks": ({ headers, body }) => { const v = of(headers), id = newId("bl"), hit = v.bookings.filter((b) => ["REQUESTED", "CONFIRMED"].includes(b.status) && b.on <= body.toDate && (b.until ?? b.on) >= body.fromDate).length; v.blocks.push({ id, branchId: body.branchId, offeringId: null, fromDate: body.fromDate, toDate: body.toDate, startTime: null, endTime: null, scope: "All day", reason: body.reason ?? null }); return { id, affectedBookings: hit, warning: hit ? `${many(hit, "booking")} already ${hit === 1 ? "falls" : "fall"} on these dates and ${hit === 1 ? "stays" : "stay"} booked. Message the ${hit === 1 ? "guest" : "guests"} if plans change.` : null }; },
  "DELETE /vendor/availability/blocks/:id": ({ headers, params }) => { const v = of(headers); v.blocks = v.blocks.filter((b) => b.id !== params.id); return { deleted: true }; },
  "GET /vendor/policies": ({ headers }) => policiesOf(of(headers)),
  "PUT /vendor/policies": ({ headers, body }) => { const v = of(headers); v.policy = { ...v.policy, ...body }; return policiesOf(v); },

  /* Payments */
  "GET /vendor/payments/transactions/export": ({ headers, query }) => csv([["Transaction", "Booking", "Guest", "Date", "Currency", "Total", "BRDRS fee", "Refunded", "You receive", "Status"], ...filterTxns(of(headers), query).map((t) => [t.reference, t.bookingReference, t.guestName, t.date, t.currency, t.gross, t.fee ?? "", t.refunded, t.net ?? "", t.status])]),
  "GET /vendor/payments/transactions": ({ headers, query }) => { const list = filterTxns(of(headers), query), { rows, pagination } = pageOf(list, query), done = list.filter((t) => t.net !== null), code = query.currency ?? "NGN"; return { range: { from: query.from, to: query.to }, feeRatePercent: 0, feeNote: FEE_NOTE, transactions: rows, totals: [{ currency: code, gross: total(done, (t) => t.gross), fee: total(done, (t) => t.fee), net: total(done, (t) => t.net) }], pagination }; },
  "GET /vendor/payments/transactions/:id": ({ headers, params }) => {
    const v = of(headers), b = paid(v).find((x) => `tx-${x.ref.slice(3)}` === params.id), t = txn(b), p = payoutsOf(v).find((x) => x.list.includes(b)), taken = t.net !== null;
    return { ...t, timezone: v.timezone, guest: { name: b.guest, email: b.email }, items: itemsOf(b), feeRatePercent: 0, paymentMethod: "Card", authorizedAt: b.asked, capturedAt: taken ? `${t.date}T10:30:00Z` : null, voidedAt: b.pay === "VOIDED" ? b.decidedAt ?? b.asked : null, payout: p ? { id: p.id, reference: p.reference, status: p.status } : null, remainingGross: taken ? b.total - b.back : null, feeNote: FEE_NOTE };
  },
  "GET /vendor/payments/transactions/:id/receipt": ({ headers, params }) => { const v = of(headers), b = paid(v).find((x) => `tx-${x.ref.slice(3)}` === params.id); return { receiptNumber: `RC-${b.ref.slice(3)}`, vendorName: v.name, bookingReference: b.ref, guest: { name: b.guest, email: b.email }, capturedAt: `${payDate(b)}T10:30:00Z`, paymentMethod: "Card", currency: b.currency, items: itemsOf(b), gross: b.total, refunded: b.back, fee: b.fee, net: yours(b) }; },
  "GET /vendor/payments/payouts": ({ headers, query }) => { const v = of(headers), list = payoutsOf(v), { rows, pagination } = pageOf(list, query); return { currency: v.currency === "GHS" ? "NGN" : v.currency, summary: { pending: payoutSummary(v, list.filter((p) => p.status === "PENDING").at(-1)) ?? null, processing: null, lastCompleted: payoutSummary(v, list.find((p) => p.status === "COMPLETED")) ?? null }, note: "Money is added to a payout once each booking has been and gone.", payouts: rows.map((p) => ({ id: p.id, reference: p.reference, periodStart: p.from, periodEnd: p.to, netAmount: p.net, currency: v.currency, status: p.status, sentAgainIn: p.sentAgainIn })), pagination }; },
  "GET /vendor/payments/payouts/:id": ({ headers, params }) => { const v = of(headers), p = payoutsOf(v).find((x) => x.id === params.id), sent = p.status !== "PENDING"; return { id: p.id, reference: p.reference, status: p.status, currency: v.currency, periodStart: p.from, periodEnd: p.to, grossAmount: total(p.list, (b) => b.total), feeAmount: total(p.list, (b) => b.fee), netAmount: p.net, feeRatePercent: 0, destination: accountLine(v), transferProgress: { scheduledFor: p.when, queuedAt: sent ? `${p.when}T06:00:00Z` : null, processingAt: sent ? `${p.when}T07:15:00Z` : null, expectedAt: null, completedAt: p.status === "COMPLETED" ? `${p.when}T10:30:00Z` : null }, transactions: p.list.map(txn), feeNote: FEE_NOTE }; },
  "GET /vendor/payments/payouts/:id/statement": ({ headers, params }) => { const p = payoutsOf(of(headers)).find((x) => x.id === params.id); return csv([["Payout", "Booking", "Guest", "Date", "Total", "BRDRS fee", "Refunded", "You receive"], ...p.list.map((b) => [p.reference, b.ref, b.guest, b.on, b.total, b.fee, b.back, yours(b)])]); },
  /* Not in the real API yet: every booking's money, with the day it's released. Covers the last 30 days and what's to come. */
  "GET /vendor/payments/earnings": ({ headers }) => {
    const v = of(headers), payouts = payoutsOf(v), from = plus(TODAY, -30);
    const rows = v.bookings.filter((b) => ["CAPTURED", "PARTIALLY_REFUNDED", "DISPUTED"].includes(b.pay) && b.on >= from).map((b) => {
      const p = payouts.find((x) => x.list.includes(b)), state = b.held ? "DISPUTED" : b.hold ? "HELD" : p?.status === "COMPLETED" ? "PAID" : p?.status === "FAILED" ? "FAILED" : "SCHEDULED";
      return { bookingId: b.id, bookingReference: b.ref, guestName: b.guest, what: whatOf(b), date: b.on, gross: b.total, fee: b.fee, refunded: b.back, net: yours(b), state, releaseDate: b.held ? null : b.hold ?? p?.when ?? null, payoutReference: b.held || b.hold ? null : p?.reference ?? null };
    });
    const order = ["HELD", "SCHEDULED", "DISPUTED", "FAILED", "PAID"];
    return { currency: v.currency, feeNote: FEE_NOTE, earnings: rows.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || b.date.localeCompare(a.date)) };
  },
  "GET /vendor/payments/payout-settings": ({ headers }) => settingsOf(of(headers)),
  "PUT /vendor/payments/payout-settings": ({ headers, body }) => { const v = of(headers); v.schedule = { schedule: body.schedule, payoutDay: body.payoutDay }; v.settle = body.settlementCurrency; return settingsOf(v); },
  "GET /vendor/payments/banks": [{ name: "Example Trust Bank", code: "002" }, { name: "Placeholder Bank", code: "003" }, { name: "Sample Bank", code: "001" }],
  "POST /vendor/payments/payout-accounts/verify": ({ body }) => ({ accountName: "Marbella Group Ltd", bankCode: body.bankCode, accountNumber: body.accountNumber }),
  "PUT /vendor/payments/payout-accounts/:currency": ({ headers, params, body }) => { const v = of(headers); v.accounts = [...v.accounts.filter((a) => a.currency !== params.currency), { currency: params.currency, method: body.method, bankName: body.bankName ?? null, bankCode: body.bankCode ?? null, accountHolder: body.bankCode ? "Marbella Group Ltd" : body.accountHolder, accountNumberMasked: body.accountNumber ? `••••${body.accountNumber.slice(-4)}` : null, mobileProvider: body.mobileProvider ?? null, walletPhone: body.walletPhone ?? null, isVerified: false, verifiedAt: null }]; if (params.currency === "NGN") v.fixed = true; return settingsOf(v); },
  "DELETE /vendor/payments/payout-accounts/:currency": ({ headers, params }) => { const v = of(headers); v.accounts = v.accounts.filter((a) => a.currency !== params.currency); return settingsOf(v); },
  "GET /vendor/payments/cases": ({ headers, query: q }) => { const v = of(headers), list = v.cases.filter((c) => q.filter === "open" ? isOpen(c) : q.filter === "closed" ? !isOpen(c) : true).sort((a, b) => b.on.localeCompare(a.on)), { rows, pagination } = pageOf(list, q); return { cases: rows.map((c) => caseRow(v, c)), pagination }; },
  "GET /vendor/payments/cases/:id": ({ headers, params }) => { const v = of(headers); return caseDetail(v, findCase(v, params.id)); },
  "POST /vendor/payments/cases/:id/refund": onCase((c, body, b) => { c.amount = body.amount; c.status = "REFUNDED"; c.decidedAt = NOW(); if (body.reason) c.reason = body.reason; b.back += body.amount; b.pay = b.back >= b.total ? "REFUNDED" : "PARTIALLY_REFUNDED"; }),
  "POST /vendor/payments/cases/:id/decline-refund": onCase((c, body) => { c.status = "DECLINED"; c.declineReason = body.reason; c.decidedAt = NOW(); }),
  "POST /vendor/payments/cases/:id/response": onCase((c, body) => { c.status = "UNDER_REVIEW"; c.response = body.response; c.evidence.push(...(body.evidence ?? []).map((f) => ({ name: f.name, url: null, isPrivate: true, expiresIn: null }))); }),
  "POST /vendor/payments/cases/:id/evidence": onCase((c, body) => { c.evidence.push(...body.evidence.map((f) => ({ name: f.name, url: null, isPrivate: true, expiresIn: null }))); }),
  "POST /vendor/payments/cases/:id/accept-dispute": onCase((c, _body, b) => { c.status = "ACCEPTED"; c.decidedAt = NOW(); b.back = b.total; b.fee = 0; b.pay = "REFUNDED"; b.held = false; }),
  "GET /vendor/payments/reports/export": ({ headers, query }) => { const r = reportOf(of(headers), query); return csv([["Currency", "Transaction", "Booking", "Guest", "Total", "BRDRS fee", "After fee", "Change"], ...r.currencies.flatMap((c) => c.transactions.map((t) => [c.currency, t.transactionReference, t.bookingReference, t.guestName, t.gross, t.fee, t.net, t.adjustment.replace(/[₦£$€,]/g, "")]))]); },
  "GET /vendor/payments/reports": ({ headers, query }) => reportOf(of(headers), query),

  /* Insights */
  "GET /vendor/insights/trends": ({ headers }) => { const v = of(headers); return v.trends ?? quiet(v); },
  "GET /vendor/insights/reviews": ({ headers, query: q }) => {
    const v = of(headers), all = v.reviews ?? [], list = all.filter((r) => (!q.rating || r.rating === Number(q.rating)) && (q.filter === "needs-response" ? !r.response : q.filter === "replied" ? r.response : true)), { rows, pagination } = pageOf(list, q), waiting = all.filter((r) => !r.response).length;
    return all.length ? { summary: { average: 4.7, count: 128, label: "All time", distribution: { 1: 2, 2: 1, 3: 5, 4: 18, 5: 102 } }, responseStatus: { awaitingReply: waiting, replied: 128 - waiting }, reviews: rows, pagination } : { summary: { average: null, count: 0, label: "All time", distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } }, responseStatus: { awaitingReply: 0, replied: 0 }, reviews: [], pagination };
  },
  "PUT /vendor/insights/reviews/:id/response": ({ headers, params, body }) => { const r = of(headers).reviews.find((x) => x.id === params.id); r.response = { text: body.response, respondedBy: "Tomi Bello", respondedAt: NOW(), editedAt: r.response ? NOW() : null }; r.status = "REPLIED"; return r; },
  "DELETE /vendor/insights/reviews/:id/response": ({ headers, params }) => { const r = of(headers).reviews.find((x) => x.id === params.id); r.response = null; r.status = "NEEDS_RESPONSE"; return r; },

  /* Business details, photos, products, branches */
  "GET /vendor/listing/profile": ({ headers, query }) => profileOf(of(headers), query.branchId),
  "PATCH /vendor/listing/profile": ({ headers, body }) => { const v = of(headers), { logoUrl, ...rest } = body.business, { id, ...where } = body.branch; Object.assign(v, rest, { logo: logoUrl }); Object.assign(branchOf(v, id), where, { hasUnpublishedChanges: true }); return profileOf(v, id); },
  "GET /vendor/listing/media": ({ headers }) => mediaOf(of(headers)),
  "POST /vendor/listing/media": ({ headers, body }) => { const v = of(headers); body.items.forEach((i) => v.media.push({ id: newId("m"), type: i.mimeType.startsWith("video") ? "VIDEO" : "PHOTO", url: i.url, caption: i.caption ?? null, isCover: false })); return mediaOf(v); },
  "PUT /vendor/listing/media/reorder": ({ headers, body }) => { const v = of(headers); v.media = body.ids.map((id) => v.media.find((m) => m.id === id)); return mediaOf(v); },
  "PATCH /vendor/listing/media/:id": ({ headers, params, body }) => { const v = of(headers); if (body.isCover) v.media.forEach((m) => (m.isCover = false)); Object.assign(v.media.find((m) => m.id === params.id), body); return mediaOf(v); },
  "DELETE /vendor/listing/media/:id": ({ headers, params }) => { const v = of(headers); v.media = v.media.filter((m) => m.id !== params.id); return mediaOf(v); },
  "GET /vendor/listing/amenities": ({ headers }) => amenitiesOf(of(headers)),
  "PUT /vendor/listing/amenities": ({ headers, body }) => { const v = of(headers); v.amenities = body.amenities; v.tags = body.discoveryTags; return amenitiesOf(v); },
  "GET /vendor/listing/preview": ({ headers, query }) => {
    const v = of(headers), b = branchOf(v, query.branchId), blockers = blockersOf(v, b), p = v.policy, hours = b.openingHours.find((h) => h.days.includes("MON"));
    return {
      banner: b.status === "LIVE" ? { tone: "info", message: b.hasUnpublishedChanges ? "You’ve changed things that guests can’t see yet." : "Guests see exactly this." } : { tone: "warning", message: `${b.name} isn’t live yet, so guests can’t see it.` },
      branch: { id: b.id, name: b.name, status: b.status, verificationStatus: b.verificationStatus, hasUnpublishedChanges: b.hasUnpublishedChanges, publishedAt: b.publishedAt }, publish: { canPublish: !blockers.length, blockers },
      listing: { name: v.name, category: v.category, type: v.type, area: b.city, rating: v.reviews ? { average: 4.7, reviewCount: 128 } : { average: null, reviewCount: 0 }, description: v.description, tags: [...picks(TAGS, v.tags), ...picks(AMENITIES, v.amenities)].filter((t) => t.selected).map((t) => t.label), photos: [...v.media].sort((x, y) => y.isCover - x.isCover).slice(0, 3).map(({ id, url, type, isCover }) => ({ id, url, type, isCover })), highlights: v.offerings.filter((o) => o.status === "ACTIVE").slice(0, 3).map((o) => ({ id: o.id, name: o.name, label: `${o.name}: ${money(o.price, o.currency)}` })), visit: { address: [b.streetAddress, b.city].filter(Boolean).join(", ") || null, today: hours ? (hours.opens === "00:00" ? "Open all day" : `Today, ${hours.opens} to ${hours.closes}`) : "Closed today", cancellationPolicy: `Free to cancel up to ${many(p.freeCancellationHours, "hour")} before.` } },
      otherBranchNotes: v.branches.filter((x) => x.id !== b.id && x.verificationStatus !== "APPROVED").map((x) => `${x.name} isn’t approved yet. Its draft is managed in Locations.`),
    };
  },
  "GET /vendor/offerings": ({ headers, query }) => ({ offerings: of(headers).offerings.filter((o) => o.kind === query.kind && o.status !== "ARCHIVED" && (!o.branchId || !query.branchId || o.branchId === query.branchId)) }),
  "GET /vendor/offerings/:id": ({ headers, params }) => of(headers).offerings.find((o) => o.id === params.id),
  "POST /vendor/offerings": ({ headers, body }) => { const v = of(headers), o = offering(newId("of"), body.kind, body.name, body.price, { currency: v.currency, ...body }); v.offerings.push(o); return o; },
  "PATCH /vendor/offerings/:id": ({ headers, params, body }) => { const o = of(headers).offerings.find((x) => x.id === params.id); Object.assign(o, body); return o; },
  "DELETE /vendor/offerings/:id": ({ headers, params }) => { const v = of(headers), used = v.bookings.some((b) => b.what === params.id); if (used) v.offerings.find((o) => o.id === params.id).status = "ARCHIVED"; else v.offerings = v.offerings.filter((o) => o.id !== params.id); return { deleted: !used, archived: used }; },
  "GET /vendor/branches": ({ headers }) => ({ branches: of(headers).branches }),
  "POST /vendor/branches": ({ headers, body }) => { const v = of(headers), id = newId("b"), b = branch(id, body.name, { ...body, status: "DRAFT", verificationStatus: "NOT_SUBMITTED", publishedAt: null, manager: v.staff.find((s) => s.id === body.managerStaffId) ?? null }); v.branches.push(b); v.papers[id] = papers(id, ...NO_PAPERS); return b; },
  "PATCH /vendor/branches/:id": ({ headers, params, body }) => { const v = of(headers), b = branchOf(v, params.id), s = v.staff.find((x) => x.id === body.managerStaffId); Object.assign(b, body, { manager: s ? { id: s.id, name: s.name } : null, hasUnpublishedChanges: b.status === "LIVE" }); return b; },
  "DELETE /vendor/branches/:id": ({ headers, params }) => { const v = of(headers); v.branches = v.branches.filter((b) => b.id !== params.id); return { deleted: true }; },
  "POST /vendor/branches/:id/publish": ({ headers, params }) => { const b = branchOf(of(headers), params.id); Object.assign(b, { status: "LIVE", publishedAt: NOW(), hasUnpublishedChanges: false }); return b; },
  "POST /vendor/branches/:id/unpublish": ({ headers, params }) => { const b = branchOf(of(headers), params.id); b.status = "PAUSED"; return b; },
  "GET /vendor/verification": ({ headers }) => verificationOf(of(headers)),
  "POST /vendor/verification/documents": ({ headers, body }) => { const v = of(headers), list = v.papers[body.branchId], d = list.find((x) => x.type === body.type); Object.assign(d, doc(newId("d"), d.type, d.label, "SUBMITTED", body.fileName, { fileSizeBytes: body.fileSizeBytes, uploadedAt: NOW(), registrationNumber: body.registrationNumber ?? null })); branchOf(v, body.branchId).verificationStatus = "PENDING"; return verificationOf(v); },

  /* Listings in the BRDRS app */
  "GET /world/categories": ({ query }) => (CATEGORIES[query.world] ?? []).map(([id, name, subs = []]) => ({ id, name, subcategories: subs.map(([sid, sname]) => ({ id: sid, name: sname })) })),
  "GET /world/countries": ({ query }) => (COUNTRIES[query.world] ?? []).map(([id, name]) => ({ id, name })),
  "GET /world/countries/:id/cities": ({ params }) => ({ cities: (CITIES[params.id] ?? []).map(([id, name]) => ({ id, name })) }),
  "GET /vendor/cms": ({ headers, query: q }) => { const list = of(headers).cms.filter((p) => p.world === q.world && (!q.categoryId || p.categoryId === q.categoryId) && p.name.toLowerCase().includes((q.search ?? "").toLowerCase())), { rows, pagination } = pageOf(list, q); return { items: rows.map(placeView), pagination }; },
  "GET /vendor/cms/:id": ({ headers, params }) => placeView(of(headers).cms.find((p) => p.id === params.id)),
  "POST /vendor/cms": ({ headers, body }) => { const v = of(headers), p = placeFrom({ id: newId("cms"), meta: {}, subcategoryId: null, cityId: null, imageUrl: null }, body); v.cms.push(p); return placeView(p); },
  "PATCH /vendor/cms/:id": ({ headers, params, body }) => { const v = of(headers), i = v.cms.findIndex((p) => p.id === params.id); v.cms[i] = placeFrom(v.cms[i], body); return placeView(v.cms[i]); },
  "DELETE /vendor/cms/:id": ({ headers, params }) => { const v = of(headers); v.cms = v.cms.filter((p) => p.id !== params.id); return { deleted: true }; },

  /* People and settings */
  "GET /vendor/staff/branch-access": ({ headers }) => { const v = of(headers); return { staff: v.staff.filter((s) => s.status === "ACTIVE").map(memberView(v)) }; },
  "GET /vendor/staff/role-permissions": { roles: [{ role: "OWNER", label: "Owner" }, { role: "MANAGER", label: "Manager" }, { role: "FRONT_DESK", label: "Front desk" }], permissions: Object.entries(LEVELS).map(([area, [label, o, m, f]]) => ({ area, label, levels: { OWNER: level(o), MANAGER: level(m), FRONT_DESK: level(f) } })) },
  "GET /vendor/staff": ({ headers }) => { const v = of(headers); return { staff: v.staff.map(memberView(v)) }; },
  "POST /vendor/staff/invite": ({ headers, body }) => { const v = of(headers), old = v.staff.find((s) => s.email === body.email), s = person(old?.id ?? newId("s"), body.email.split("@")[0], body.email, body.role, { status: "INVITED", lastActiveAt: null, invitedAt: NOW() }); v.staff = [...v.staff.filter((x) => x !== old), s]; return { ...s, emailSent: true }; },
  /* The page behind an invitation email. In practice the token is the invited person's id: /vendor/accept-invite?token=s-4 */
  "GET /vendor/invitations/:token": ({ params }) => { const [v, s] = invited(params.token); if (!s) throw new Error("No such invitation"); return { vendorName: v.name, email: s.email, name: s.name, role: s.role, roleLabel: s.roleLabel, hasAccount: false }; },
  "POST /vendor/invitations/accept": ({ body }) => { const [v, s] = invited(body.token); if (!s) throw new Error("No such invitation"); Object.assign(s, { status: "ACTIVE", name: [body.firstName, body.lastName].filter(Boolean).join(" ") || s.name, lastActiveAt: NOW() }); return { email: s.email, existingAccount: false, vendorName: v.name }; },
  "POST /vendor/staff/:id/resend-invite": onStaff(() => ({ invitedAt: NOW(), inviteExpired: false })),
  "POST /vendor/staff/:id/deactivate": onStaff(() => ({ status: "DEACTIVATED" })),
  "POST /vendor/staff/:id/reactivate": onStaff(() => ({ status: "ACTIVE" })),
  "PATCH /vendor/staff/:id": onStaff((s, body, v) => ({ name: body.name ?? s.name, role: body.role ?? s.role, roleLabel: ROLE_LABEL[body.role ?? s.role] ?? s.roleLabel, ...(body.branchIds && { allBranches: false, branches: v.branches.filter((b) => body.branchIds.includes(b.id)).map(({ id, name }) => ({ id, name })) }) })),
  "GET /vendor/settings/notifications": ({ headers }) => notifyOf(of(headers)),
  "PUT /vendor/settings/notifications": ({ headers, body }) => { const v = of(headers); v.notify = { ...v.notify, ...body.events }; v.delivery = body.delivery; return notifyOf(v); },
  "GET /vendor/support/overview": ({ headers }) => { const v = of(headers); return { contact: { email: "partners@example.com", phone: null, hours: "To be confirmed" /* TODO(copy) */ }, agreement: { status: "ACTIVE", businessName: v.name, agreement: "Vendor agreement, sample version", signedAt: "2026-05-20T10:00:00Z", renewalDate: "2027-05-20", signatory: "Tomi Bello", documentUrl: null, note: "The signed copy is the one that counts." }, agreementVisible: true, recentRequests: v.support.slice(0, 3).map(requestRow) }; },
  "GET /vendor/support/requests": ({ headers, query }) => { const { rows, pagination } = pageOf([...of(headers).support].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), query); return { requests: rows.map(requestRow), pagination }; },
  "GET /vendor/support/requests/:id": ({ headers, params }) => of(headers).support.find((r) => r.id === params.id),
  "POST /vendor/support/requests": ({ headers, body }) => { const v = of(headers), r = ask(newId("sr"), `VS-${321 + made}`, body.subject, body.topic, body.relatedRef ?? null, "OPEN", [note("VENDOR", "Tomi Bello", body.message, NOW(), (body.attachments ?? []).map((f) => ({ name: f.name, url: null, isPrivate: true, expiresIn: null })))]); v.support.unshift(r); return r; },
  "POST /vendor/support/requests/:id/messages": ({ headers, params, body }) => { const r = of(headers).support.find((x) => x.id === params.id); r.messages = [...r.messages, note("VENDOR", "Tomi Bello", body.body, NOW())]; Object.assign(r, { status: r.status === "RESOLVED" ? "OPEN" : r.status, updatedAt: NOW(), resolvedAt: null }); return r; },
  /* Front desk can't see money, so they aren't told about it. */
  "GET /vendor/notifications": ({ headers }) => { const list = noticesFor(headers); return { notifications: list, total: list.length, page: 1, limit: 20, pages: 1 }; },
  "PATCH /vendor/notifications/read/all": () => { NOTICES.forEach((n) => (n.isRead = true)); return { updated: true }; },
  "PATCH /vendor/notifications/:id/read": ({ params }) => { const n = NOTICES.find((x) => x.recipientId === params.id); if (n) n.isRead = true; return { updated: true }; },
};
