"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { Pagination } from "./bookings";

// The vendor's own CMS listings: the content BRDRS admins manage under /world/cms (borders-admin's
// CMS pages), scoped to this vendor. Shapes from BRDRS-BACKEND vendorCmsService and
// worldRepository (findCmsContents, findCmsContentById). Vendors can't set featured, trending or
// popular, and deleting needs Listing FULL (the owner).

export type CmsWorld = "DETTY" | "MASH_UP" | "EVENTS";
export const cmsWorlds: { value: CmsWorld; label: string }[] = [
  { value: "DETTY", label: "Detty" },
  { value: "MASH_UP", label: "Mash Up" },
  { value: "EVENTS", label: "Events" },
];

export type SocialLink = { platform: string; url: string };

export type CmsItem = {
  id: string;
  world: CmsWorld;
  name: string;
  description: string;
  imageUrl: string | null; // the first of meta.imageUrls
  price: string; // free text, e.g. "15000" or "10000-20000"; "" for none
  status: "OPEN" | "CLOSED";
  isPublished: boolean;
  operatingHours: string[]; // "Monday(8am-5pm)", as borders-admin writes them
  categoryId: string | null;
  subcategoryId: string | null;
  countryId: string | null;
  cityId: string | null;
  meta: {
    location?: string | null; // the address
    currency?: string | null;
    phoneNumber?: string | null;
    websiteLink?: string | null;
    socialMedia?: SocialLink[] | string | null; // a plain string on older content
    imageUrls?: string[];
  } | null;
  category: { id: string; name: string } | null;
  subcategory: { id: string; name: string } | null;
  country: { id: string; name: string } | null;
  city: { id: string; name: string } | null;
};

export type CmsInput = {
  categoryId: string;
  subcategoryId?: string;
  name: string;
  description: string;
  imageUrls: string[];
  price: string;
  currency: string;
  countryId: string;
  cityId?: string;
  location: string;
  phoneNumber?: string;
  websiteLink?: string;
  socialMedia: SocialLink[];
  operatingHours: string[];
  status: "OPEN" | "CLOSED";
  isPublished: boolean;
};

// Public lookups from /world. Only live categories, countries and cities: the CMS list leaves out
// content filed under ones that aren't live, so the vendor wouldn't see what they saved.

export type CmsCategory = { id: string; name: string; subcategories: { id: string; name: string }[] };

export function useCmsCategories(world: CmsWorld) {
  return useQuery({
    queryKey: ["cms", "categories", world],
    queryFn: () => api.get<CmsCategory[]>("/world/categories", { query: { world, isLive: true }, auth: false }),
    staleTime: 5 * 60_000,
  });
}

export function useCmsCountries(world: CmsWorld) {
  return useQuery({
    queryKey: ["cms", "countries", world],
    queryFn: () =>
      api.get<{ id: string; name: string }[]>("/world/countries", { query: { world, isLive: true }, auth: false }),
    staleTime: 5 * 60_000,
  });
}

export function useCmsCities(countryId: string) {
  return useQuery({
    queryKey: ["cms", "cities", countryId],
    queryFn: () =>
      api.get<{ cities: { id: string; name: string }[] }>(`/world/countries/${countryId}/cities`, {
        query: { isLive: true },
        auth: false,
      }),
    select: (data) => data.cities,
    enabled: countryId !== "",
    staleTime: 5 * 60_000,
  });
}

export type CmsListParams = { world: CmsWorld; categoryId?: string; search?: string; page: number; limit: number };

export function useCmsItems(params: CmsListParams) {
  return useQuery({
    queryKey: ["cms", "list", params],
    queryFn: () => api.get<{ items: CmsItem[]; pagination: Pagination }>("/vendor/cms", { query: params }),
    placeholderData: keepPreviousData,
  });
}

export function useCmsItem(id: string) {
  return useQuery({
    queryKey: ["cms", "item", id],
    queryFn: () => api.get<CmsItem>(`/vendor/cms/${id}`),
    enabled: id !== "",
  });
}

function useInvalidateCms() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["cms", "list"] }),
      queryClient.invalidateQueries({ queryKey: ["cms", "item"] }),
    ]);
}

// Adds a listing in `world`, or edits the one with `id` (its world can't change). Fields left out
// of an edit keep their values, such as the extra countries and cities an admin may have set.
export function useSaveCmsItem() {
  const invalidate = useInvalidateCms();
  return useMutation({
    mutationFn: ({ id, world, input }: { id: string | null; world: CmsWorld; input: Partial<CmsInput> }) =>
      id ? api.patch<CmsItem>(`/vendor/cms/${id}`, input) : api.post<CmsItem>("/vendor/cms", { world, ...input }),
    onSuccess: invalidate,
  });
}

export function useDeleteCmsItem() {
  const invalidate = useInvalidateCms();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/vendor/cms/${id}`),
    onSuccess: invalidate,
  });
}

// The first image, or the first of meta.imageUrls on older content.
export const cmsImage = (item: CmsItem) => item.imageUrl ?? item.meta?.imageUrls?.[0] ?? null;

// Older content keeps a single link as a plain string.
export function socialLinks(item: CmsItem): SocialLink[] {
  const value = item.meta?.socialMedia;
  if (!value) return [];
  return Array.isArray(value) ? value : [{ platform: "other", url: value }];
}
