"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import { api } from "./client";
import { signedLinkRefresh, type FileLink, type NewFile } from "./files";
import type { Currency } from "./payments";

// Shapes from BRDRS-BACKEND vendorPromotions. Days are the business's own, "2027-01-31".

type Sold = { bookings: number; earned: { currency: Currency; amount: number }[] }; // confirmed and completed, after the discount

function useGrowMutation<T, R>(key: string, mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  // Asked again after a failure too: somebody else on the team may have changed it first.
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: ["grow", key] }) });
}

// Offers ----------------------------------------------------------------------------

export type Offer = Sold & {
  id: string;
  kind: "EARLY" | "LAST" | "SEASON" | "QUIET" | "LONG";
  name: string;
  listing: { id: string; title: string } | null;
  percent: number;
  days: number | null; // EARLY: days ahead. LAST: days before the visit. LONG: nights.
  startsOn: string;
  endsOn: string | null;
  state: "running" | "scheduled" | "paused" | "ended";
  stoppedOn: string | null; // ended by hand
};
export type NewOffer = { kind: Offer["kind"]; name: string; listingId: string; percent: number; days?: number; startsOn: string; endsOn: string };

// `most` is the biggest discount BRDRS allows, in percent.
export const useOffers = () => useQuery({ queryKey: ["grow", "offers"], enabled: LIVE, queryFn: () => api.get<{ offers: Offer[]; most: number }>("/vendor/offers") });
export const useAddOffer = () => useGrowMutation("offers", (offer: NewOffer) => api.post("/vendor/offers", offer));
export const useChangeOffer = () => useGrowMutation("offers", ({ id, to }: { id: string; to: "pause" | "resume" | "end" }) => api.post(`/vendor/offers/${id}/${to}`));

// Codes -----------------------------------------------------------------------------

export type PromoCode = Sold & {
  id: string;
  code: string;
  name: string;
  kind: "PERCENT" | "FIXED";
  value: number;
  currency: Currency | null;
  minSpend: number | null;
  listingIds: string[]; // none: all of them
  startsAt: string | null;
  endsAt: string | null;
  maxUses: number | null;
  used: number;
  newOnly: boolean;
  state: "running" | "scheduled" | "stopped" | "ended";
};
export type NewPromoCode = { code: string; name: string; kind: PromoCode["kind"]; value: number; currency?: Currency; minSpend?: number; listingIds: string[]; endsAt?: string; maxUses?: number; newOnly: boolean };

export const useCodes = () => useQuery({ queryKey: ["grow", "codes"], enabled: LIVE, queryFn: () => api.get<{ codes: PromoCode[]; total: number }>("/vendor/promo-codes", { query: { limit: 100 } }) });
export const useAddCode = () => useGrowMutation("codes", (code: NewPromoCode) => api.post("/vendor/promo-codes", code));
export const useStopCode = () => useGrowMutation("codes", (id: string) => api.delete(`/vendor/promo-codes/${id}`));

// Asking BRDRS to feature them ------------------------------------------------------

export type Feature = {
  id: string;
  place: "email" | "social" | "insight";
  title: string;
  listingId: string | null;
  words: string;
  from: string | null;
  to: string | null;
  files: FileLink[];
  status: "SENT" | "APPROVED" | "SCHEDULED" | "DECLINED" | "WITHDRAWN";
  answer: string | null;
  goesOn: string | null;
  sentAt: string;
};
export type NewFeature = { place: Feature["place"]; title: string; listingId?: string; words: string; from: string; to: string; files: NewFile[] };

export const useFeatures = () =>
  useQuery({
    queryKey: ["grow", "features"],
    enabled: LIVE,
    queryFn: () => api.get<{ requests: Feature[] }>("/vendor/features"),
    refetchInterval: ({ state }) => (state.data?.requests.some((r) => r.files.length) ? signedLinkRefresh : false),
  });
export const useAskFeature = () => useGrowMutation("features", (feature: NewFeature) => api.post<Feature>("/vendor/features", feature));
export const useWithdrawFeature = () => useGrowMutation("features", (id: string) => api.delete(`/vendor/features/${id}`));

// Boosts ----------------------------------------------------------------------------

export type Advert = {
  id: string;
  listingId: string;
  listing: { id: string; title: string } | null;
  place: "search" | "detty" | "carnival";
  daily: number;
  currency: Currency;
  from: string;
  to: string;
  status: "CHECKING" | "RUNNING" | "PAUSED" | "STOPPED" | "DECLINED";
  answer: string | null;
};
export type NewAdvert = Pick<Advert, "listingId" | "place" | "daily" | "from" | "to">;

// `least` is the smallest daily budget in each currency. One that's missing has no price yet.
export const useAdverts = () => useQuery({ queryKey: ["grow", "adverts"], enabled: LIVE, queryFn: () => api.get<{ adverts: Advert[]; least: Record<string, number> }>("/vendor/adverts") });
export const useAddAdvert = () => useGrowMutation("adverts", (advert: NewAdvert) => api.post("/vendor/adverts", advert));
export const useChangeAdvert = () => useGrowMutation("adverts", ({ id, to }: { id: string; to: "pause" | "resume" | "stop" }) => api.post(`/vendor/adverts/${id}/${to}`));

// Ideas they don't want to see again ------------------------------------------------

export const useHiddenIdeas = () => useQuery({ queryKey: ["grow", "ideas"], enabled: LIVE, queryFn: () => api.get<{ hidden: string[] }>("/vendor/ideas/hidden") });
export const useHideIdeas = () => useGrowMutation("ideas", (idea: { id: string; hidden: boolean }) => api.put("/vendor/ideas/hidden", idea));
