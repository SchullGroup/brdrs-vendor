"use client";

import { keepPreviousData, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import type { Pagination } from "./bookings";
import { api } from "./client";
import type { FileLink, NewFile } from "./files";

// Shapes from BRDRS-BACKEND src/modules/listing (docs/api/market.md, "Businesses"). Prices are plain
// numbers in the listing's `currency`. Screens don't use these: store.ts turns them into its `Listing`.

export type ListingKindCode = "STAY" | "EXPERIENCE" | "EVENT" | "RESTAURANT" | "SHOP" | "TRANSPORT";
export type ListingStatusCode = "DRAFT" | "CHECKING" | "CHANGES" | "LIVE" | "PAUSED" | "REMOVED";
export type OptionKind = "ROOM" | "TICKET" | "PRIVATE" | "TABLE" | "DISH" | "PRODUCT" | "ROUTE";

export type ListingRow = {
  id: string;
  kind: ListingKindCode;
  subType: string;
  status: ListingStatusCode;
  world: "DETTY" | "MASH_UP";
  title: string;
  country: string;
  city: string;
  area: string;
  branchId: string | null;
  photo: string | null;
  currency: string;
  fromPrice: number | null;
  step: string; // where to carry on
  problemCount: number;
  qualityDone: number;
  qualityOf: number;
  todo?: { id: string; title: string; step: string } | null; // the first thing that would make it sell better
  changesLeft: number;
  hasWaitingEdits: boolean;
  submittedAt: string | null;
  pausedUntil: string | null; // "2027-01-11"
  date: string | null; // events
  savedAt: string;
  removedReason: string | null; // why BRDRS took it down
};

export type ListingOption = {
  id: string;
  kind: OptionKind;
  name: string;
  note: string;
  price: number;
  quantity: number | null; // for a shop, what's in stock now
  guests: number;
  details: Record<string, unknown>;
  sold?: number; // events and shops
};

export type WholeListing = ListingRow & {
  slug: string;
  link?: string | null; // its page on the website, while it's live
  about: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  policy: "FLEXIBLE" | "MODERATE" | "FIRM" | "NONE" | null;
  minAge: number;
  details: Record<string, unknown> & { documents?: Record<string, FileLink> };
  options: ListingOption[];
  photos: { id: string; url: string; note: string; width: number | null; waiting: boolean }[];
  problems: { step: string; stepName: string; text: string }[];
  quality: { done: number; of: number; items: { id: string; title: string; done: boolean; step: string }[] };
  changes: { id: string; step: string; title: string; note: string; done: boolean }[];
  // Edits to a live listing that travellers can't see yet.
  waiting: { fields: string[]; photos: number; sentAt: string | null; live: Record<string, unknown> } | null;
  note: string | null;
  booked: number;
};

export type ListingRows = {
  listings: ListingRow[];
  counts: Record<ListingStatusCode | "ALL", number>;
  pagination: Pagination;
};
export type ListingFilter = { status?: ListingStatusCode; branchId?: string; q?: string; page?: number; limit?: number };

/** Everything about listings is kept under "listings". Their days are in calendar.ts. */
export const listingKeys = {
  rows: ["listings", "rows"] as const,
  one: (id: string | null) => ["listings", "one", id] as const,
};
const at = (id: string) => `/vendor/listings/${encodeURIComponent(id)}`;

/** The business's listings, a page at a time. Without a filter, the first hundred. */
export function useListingRows(filter: ListingFilter = {}) {
  return useQuery({
    queryKey: [...listingKeys.rows, filter],
    queryFn: () => api.get<ListingRows>("/vendor/listings", { query: { limit: 100, ...filter } }),
    placeholderData: keepPreviousData,
    enabled: LIVE,
  });
}

export const wholeListing = (id: string | null) => ({
  queryKey: listingKeys.one(id),
  queryFn: () => api.get<WholeListing>(at(id!)),
});
export function useWholeListing(id: string | null, refetchInterval?: number) {
  return useQuery({ ...wholeListing(id), enabled: LIVE && !!id, refetchInterval });
}

/** Puts BRDRS's answer everywhere it shows. A copy still being fetched is older, so it's dropped. */
export function keepListing(client: QueryClient, l: WholeListing) {
  void client.cancelQueries({ queryKey: listingKeys.one(l.id) });
  client.setQueryData(listingKeys.one(l.id), l);
  void client.invalidateQueries({ queryKey: listingKeys.rows });
  return l;
}

/** What can be sent. Each answers with the whole listing as it is now. */
export const sendListing = {
  save: (id: string, body: Record<string, unknown>) => api.patch<WholeListing>(at(id), body),
  options: (id: string, kind: OptionKind, options: Record<string, unknown>[]) => api.put<WholeListing>(`${at(id)}/options`, { kind, options }),
  photoOrder: (id: string, ids: string[]) => api.put<WholeListing>(`${at(id)}/photos/order`, { ids }),
};

export type NewListing = { kind: ListingKindCode; subType?: string; branchId?: string; country?: string; city?: string };

/** One-off things done to a listing. Give them to `run` or `tap` (lib/saving.ts). */
export function useListingActions() {
  const client = useQueryClient();
  const kept = async (answer: Promise<WholeListing>) => keepListing(client, await answer);
  return {
    start: (input: NewListing, more: Record<string, unknown> = {}) =>
      kept(api.post<WholeListing>("/vendor/listings", input).then((l) => (Object.keys(more).length ? sendListing.save(l.id, more) : l))),
    submit: async (id: string, note?: string) => {
      try { return await kept(api.post<WholeListing>(`${at(id)}/submit`, { note: note?.trim() || undefined })); }
      catch (error) { void client.invalidateQueries({ queryKey: listingKeys.one(id) }); throw error; } // so the page shows what's missing
    },
    markChange: (id: string, change: string, done: boolean) => kept(api.patch<WholeListing>(`${at(id)}/changes/${change}`, { done })),
    pause: (id: string, until: string | null) => kept(api.post<WholeListing>(`${at(id)}/pause`, { until })),
    resume: (id: string) => kept(api.post<WholeListing>(`${at(id)}/resume`)),
    copy: (id: string) => kept(api.post<WholeListing>(`${at(id)}/copy`)),
    addPhoto: (id: string, photo: { url: string; width?: number; note?: string }) => kept(api.post<WholeListing>(`${at(id)}/photos`, { photos: [photo] })),
    notePhoto: (id: string, photo: string, note: string) => kept(api.patch<WholeListing>(`${at(id)}/photos/${photo}`, { note })),
    removePhoto: (id: string, photo: string) => kept(api.delete<WholeListing>(`${at(id)}/photos/${photo}`)),
    addPaper: (id: string, paper: string, file: NewFile) => kept(sendListing.save(id, { details: { documents: { [paper]: file } } })),
    /** Deletes a draft, or takes a live one off sale. With bookings to come it's refused (HAS_BOOKINGS) unless they'll look after them. */
    remove: async (id: string, keepBookings = false, leave?: () => void) => {
      await api.delete(at(id), { query: { keepBookings } });
      leave?.();
      await client.invalidateQueries({ queryKey: listingKeys.rows });
      client.removeQueries({ queryKey: listingKeys.one(id) });
    },
  };
}
