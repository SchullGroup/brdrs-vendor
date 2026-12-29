import { addDays, TODAY } from "../lib";
import type { Pic } from "../photos";
import { blank, type Kind, type Listing } from "./model";

/* TODO(backend): GET the vendor's listings. Names, prices, addresses and dates here are placeholders. */
const pics = (...names: Pic[]) => names.map((n) => ({ id: n, src: `pic:${n}`, width: 1600 }));
const made = (id: string, kind: Kind, rest: Partial<Listing>): Listing => ({ ...blank(id, kind, TODAY, "v-1"), ...rest });
const legal = { payout: "main", taxName: "Marbella Group Ltd", taxId: "00000000-0000", invoiceEmail: "accounts@example.com", documents: { registration: "registration.pdf", licence: "hotel-licence.pdf", insurance: "insurance.pdf" }, terms: true };

export const SAMPLES: Listing[] = [
  made("marbella", "stay", {
    ...legal, status: "live", sub: "Hotel", name: "Hotel Marbella", area: "Ikoyi", address: "12 Sample Street", at: [6.4541, 3.4346], photos: pics("palmPool", "whiteLiving", "goldLiving", "darkLoft", "hammock", "supper"),
    about: "A grand lobby, a quiet pool and a breakfast that runs until noon because we know what time you got in. Ten minutes from the island’s best nights out.",
    rooms: [
      { id: "classic", name: "Classic room", count: 14, bed: "Queen", beds: 1, guests: 2, size: 24, bath: "Private", price: 247500 },
      { id: "lagoon", name: "Lagoon room", count: 8, bed: "King", beds: 1, guests: 2, size: 30, bath: "Private", price: 330000 },
      { id: "suite", name: "Corner suite", count: 2, bed: "King", beds: 1, guests: 4, size: 52, bath: "Private", price: 510000 },
    ],
    amenities: ["Wi-Fi", "Backup power", "Air conditioning", "Hot water", "Parking", "Breakfast", "Restaurant", "Pool", "Airport pickup"], languages: ["English", "Yoruba", "French"], policy: "flexible", weekly: 10, weekend: 12, minNights: 1,
    seasons: [{ id: "detty", name: "Detty December", from: "2027-12-11", to: "2028-01-04", change: 40, minNights: 3, on: true }, { id: "easter", name: "Easter weekend", from: "2027-03-26", to: "2027-03-29", change: 15, minNights: 2, on: false }],
    seen: ["type", "place", "rooms", "facilities", "rules", "photos", "prices", "calendar", "money", "legal"], step: "review",
  }),
  made("kitchen", "restaurant", {
    status: "live", sub: "Pan-African", name: "Marbella Kitchen", area: "Ikoyi", address: "12 Sample Street", at: [6.4541, 3.4346], photos: pics("supper", "skewers", "grillPlate"), about: "Charcoal, good bread and a long table on Thursdays. Come hungry and bring people.", policy: "flexible",
    menu: [
      { id: "m1", name: "Pepper soup", section: "To start", note: "Goat, scent leaf, slow heat", price: 9500 }, { id: "m2", name: "Suya skewers", section: "From the grill", note: "Beef or chicken, yaji, onion", price: 14000 }, { id: "m3", name: "Whole grilled croaker", section: "From the grill", note: "Sauce of your choice", price: 28000 },
      { id: "m4", name: "Jollof for the table", section: "To share", note: "Feeds four, party style", price: 32000 }, { id: "m5", name: "Coconut rice", section: "To share", note: "Prawns or plantain", price: 16500 },
    ],
    tables: [{ id: "t1", name: "Tables for two", seats: 2, count: 8 }, { id: "t2", name: "Tables for four", seats: 4, count: 6 }, { id: "t3", name: "The long table", seats: 14, count: 1 }],
    sittings: [{ id: "s1", name: "Lunch", from: "12:00", to: "15:00", minutes: 90 }, { id: "s2", name: "Dinner", from: "18:30", to: "22:30", minutes: 120 }], seen: ["basics", "menu", "tables", "photos"], step: "review",
  }),
  made("roof", "experience", {
    status: "live", sub: "Event", name: "Roof Sessions", area: "Ikoyi", address: "Hotel Marbella roof, 12 Sample Street", at: [6.4541, 3.4346], photos: pics("rooftopBar", "afroNight", "blockParty"), policy: "none",
    about: "Three DJs, one skyline and a dance floor that starts early. Doors open while there is still light, so come for the view and stay for the last record.", highlights: ["Skyline at sunset", "Three resident DJs", "Free first drink before 7pm"],
    stops: [{ id: "a", name: "Doors and sunset", note: "First drink before 7pm", minutes: 90 }, { id: "b", name: "Residents", note: "Afrobeats and amapiano", minutes: 180 }, { id: "c", name: "Last hour", note: "Requests only", minutes: 60 }],
    included: ["Entry", "One drink before 7pm"], excluded: ["Food", "Table service"], bring: ["Photo ID"], prices: [{ id: "p1", name: "Regular", note: "Entry all night", price: 18000, count: 160 }, { id: "p2", name: "Sunset seat", note: "Reserved stool by the rail", price: 45000, count: 24 }],
    date: "2027-01-08", doors: "17:00", ends: "23:30", minAge: 21, seen: ["type", "words", "plan", "meet", "included", "prices", "schedule", "policy", "photos"], step: "review",
  }),
  made("loft", "stay", {
    ...legal, status: "checking", sentOn: "2026-12-26", sub: "Short-let", name: "The Loft at Marbella", area: "Ikoyi", address: "14 Sample Street", at: [6.4552, 3.4361], photos: pics("darkLoft", "whiteLiving", "goldLiving", "palmPool", "supper"),
    about: "Dark walls, good speakers and blackout blinds, one street from the hotel. Use our pool and breakfast room as if you were staying with us.", rooms: [{ id: "whole", name: "The whole loft", count: 1, bed: "Queen", beds: 1, guests: 3, size: 48, bath: "Private", price: 185000 }],
    amenities: ["Wi-Fi", "Backup power", "Air conditioning", "Kitchen", "Smart TV", "Pool"], policy: "moderate", weekly: 12, minNights: 2, seen: ["type", "place", "rooms", "facilities", "rules", "photos", "prices", "calendar", "money", "legal"], step: "review",
  }),
  made("bay", "experience", {
    status: "changes", sentOn: "2026-12-21", sub: "Day trip", name: "A Day at the Bay", area: "Victoria Island", address: "The jetty, Sample Road", at: [6.4281, 3.4219], photos: pics("hammock", "coconuts", "beachDrums"), policy: "moderate",
    about: "A short boat ride, a hammock with your name on it and grilled fish at two. Back before the evening traffic.", highlights: ["Boat both ways", "Lunch on the sand", "Swim or do nothing"],
    stops: [{ id: "a", name: "Meet at the jetty", note: "Life jackets and coffee", minutes: 30 }, { id: "b", name: "Boat across", note: "Sit at the front if you like spray", minutes: 25 }, { id: "c", name: "Beach time and lunch", note: "Grilled fish or plantain", minutes: 240 }, { id: "d", name: "Boat back", note: "", minutes: 25 }],
    included: ["Boat both ways", "Lunch", "Life jacket"], excluded: ["Drinks"], bring: ["Swimwear", "Towel"], prices: [{ id: "p1", name: "Adult", note: "13 and over", price: 62000, count: 0 }, { id: "p2", name: "Child", note: "4 to 12", price: 35000, count: 0 }], privatePrice: 540000, privateSize: 10,
    days: [4, 5, 6], times: ["09:30"], capacity: 12, cutoffHours: 24, seen: ["type", "words", "plan", "meet", "included", "prices", "schedule", "policy", "photos"], step: "review",
    changes: [
      { id: "c1", step: "photos", title: "Add a photo of the boat", note: "Guests need to see what they’ll travel in. One clear photo of the outside is enough.", done: false },
      { id: "c2", step: "included", title: "Say whether there are life jackets for children", note: "You sell a child ticket, so parents will ask.", done: false },
      { id: "c3", step: "meet", title: "Move the pin to the jetty gate", note: "It currently sits in the water.", done: false },
    ],
  }),
  made("pickup", "transport", {
    status: "draft", sub: "Airport pickup", name: "Marbella Airport Pickup", area: "Ikoyi", photos: pics("roadDay"), about: "A driver at arrivals with your name on a board.", savedOn: addDays(TODAY, -2),
    vehicles: [{ id: "v1", name: "Saloon", seats: 3, bags: 2, count: 2 }, { id: "v2", name: "Minibus", seats: 10, bags: 10, count: 1 }], routes: [{ id: "r1", from: "Lagos airport", to: "Ikoyi", vehicle: "Saloon", price: 38000 }], seen: ["basics", "vehicles"], step: "routes",
  }),
  made("shop", "shop", {
    status: "paused", pausedUntil: "2027-01-11", sub: "Art and craft", name: "The Marbella Shop", area: "Ikoyi", address: "12 Sample Street", photos: pics("traveller", "whiteLiving", "goldLiving"), policy: "flexible", about: "Prints, candles and the robe everyone asks about. Pick it up at reception or have it in your room when you land.",
    products: [{ id: "i1", name: "Lagoon print", note: "A3, unframed", price: 22000, stock: 14 }, { id: "i2", name: "The robe", note: "Cotton, one size", price: 48000, stock: 6 }, { id: "i3", name: "Palm candle", note: "40 hours", price: 15500, stock: 0 }], handover: ["Pick up in store", "Delivered to a guest’s room"], seen: ["basics", "products", "handover", "photos"], step: "review",
  }),

  /* Marbella Boat Trips */
  made("sunset", "experience", {
    vendor: "v-2", status: "live", sub: "Tour", name: "Sunset cruise", area: "Victoria Island", address: "The jetty, Sample Road", at: [6.4281, 3.4219], photos: pics("coconuts", "beachDrums", "hammock"), policy: "flexible",
    about: "Two hours on the water with a cool box and a speaker. We leave while it’s still bright and come back with the lights of the island on both sides.", highlights: ["Sunset from the water", "Bring your own music", "One drink on us"],
    stops: [{ id: "a", name: "Meet at the jetty", note: "Life jackets and a drink", minutes: 15 }, { id: "b", name: "Out on the lagoon", note: "Your playlist, or ours", minutes: 105 }],
    included: ["Boat", "Life jackets", "One drink"], excluded: ["Food"], bring: ["Something warm for the ride back"], prices: [{ id: "p1", name: "Adult", note: "13 and over", price: 45000, count: 0 }], privatePrice: 480000, privateSize: 12,
    days: [0, 3, 4, 5, 6], times: ["17:00"], capacity: 12, cutoffHours: 2, seen: ["type", "words", "plan", "meet", "included", "prices", "schedule", "policy", "photos"], step: "review",
  }),
  made("island", "experience", {
    vendor: "v-2", status: "live", sub: "Day trip", name: "Island day trip", area: "Victoria Island", address: "The jetty, Sample Road", at: [6.4281, 3.4219], photos: pics("hammock", "coconuts", "beachDrums"), policy: "moderate",
    about: "Boat across, a hammock with your name on it and grilled fish at two. Back before the evening traffic.", highlights: ["Boat both ways", "Lunch on the sand", "Swim or do nothing"],
    stops: [{ id: "a", name: "Boat across", note: "Sit at the front if you like spray", minutes: 30 }, { id: "b", name: "Beach time and lunch", note: "Grilled fish or plantain", minutes: 300 }, { id: "c", name: "Boat back", note: "", minutes: 30 }],
    included: ["Boat both ways", "Lunch", "Life jacket"], excluded: ["Drinks"], bring: ["Swimwear", "Towel"], prices: [{ id: "p1", name: "Adult", note: "13 and over", price: 60000, count: 0 }, { id: "p2", name: "Child", note: "4 to 12", price: 35000, count: 0 }],
    days: [2, 4, 5, 6], times: ["09:30"], capacity: 12, cutoffHours: 24, seen: ["type", "words", "plan", "meet", "included", "prices", "schedule", "policy", "photos"], step: "review",
  }),
  made("sandbar", "experience", {
    vendor: "v-2", status: "draft", sub: "Tour", name: "Sandbar swim", area: "Victoria Island", address: "The jetty, Sample Road", at: [6.4281, 3.4219], photos: pics("coconuts"), about: "A short ride to the sandbar, an hour in the shallows and back before lunch.", savedOn: addDays(TODAY, -4),
    stops: [{ id: "a", name: "Out to the sandbar", note: "", minutes: 40 }], included: ["Boat", "Life jackets"], prices: [{ id: "p1", name: "Adult", note: "13 and over", price: 38000, count: 0 }], seen: ["type", "words", "plan", "meet", "included", "prices"], step: "schedule",
  }),
  /* Marbella Rooms, London */
  made("flat", "stay", {
    ...legal, vendor: "v-3", taxName: "Marbella Rooms Ltd", status: "live", sub: "Short-let", name: "Marbella Rooms", country: "United Kingdom", city: "London", area: "Peckham", address: "8 Sample Mews", at: [51.4699, -0.0693], photos: pics("traveller", "whiteLiving", "goldLiving", "darkLoft", "supper"),
    about: "A quiet flat for when you’re back in London. Sleeps three, ten minutes from the station and round the corner from good plantain.", rooms: [{ id: "whole", name: "Whole flat", count: 1, bed: "Double", beds: 1, guests: 3, size: 46, bath: "Private", price: 140 }],
    amenities: ["Wi-Fi", "Hot water", "Kitchen", "Smart TV", "Late check-in"], languages: ["English", "Yoruba"], policy: "moderate", weekly: 12, minNights: 2, seen: ["type", "place", "rooms", "facilities", "rules", "photos", "prices", "calendar", "money", "legal"], step: "review",
  }),
  /* Marbella Kitchen, Accra: the business itself is still being checked */
  made("osu", "restaurant", {
    vendor: "v-4", status: "checking", sentOn: "2026-12-27", sub: "Pan-African", name: "Marbella Kitchen", country: "Ghana", city: "Accra", area: "Osu", address: "5 Sample Lane", at: [5.556, -0.182], photos: pics("skewers", "supper", "grillPlate"), about: "Charcoal, good bread and a long table on Thursdays. Come hungry and bring people.", policy: "flexible",
    menu: [{ id: "m1", name: "Pepper soup", section: "To start", note: "Goat, scent leaf, slow heat", price: 95 }, { id: "m2", name: "Suya skewers", section: "From the grill", note: "Beef or chicken, yaji, onion", price: 140 }, { id: "m3", name: "Coconut rice", section: "Mains", note: "Plantain or prawns", price: 110 }],
    tables: [{ id: "t1", name: "Tables for two", seats: 2, count: 8 }, { id: "t2", name: "Tables for four", seats: 4, count: 6 }, { id: "t3", name: "The long table", seats: 14, count: 1 }],
    sittings: [{ id: "s1", name: "Lunch", from: "12:00", to: "15:00", minutes: 90 }, { id: "s2", name: "Dinner", from: "18:30", to: "22:30", minutes: 120 }], seen: ["basics", "menu", "tables", "photos"], step: "review",
  }),
];
