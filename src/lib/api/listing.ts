"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import { LIVE } from "@/lib/live";
import type { VendorMe } from "./me";

// Shapes from BRDRS-BACKEND vendorListingService. Every listing edit marks the branches as having
// unpublished changes; guests see them once the branch is published again (Preview).

export type Day = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";
// A day appears in at most one row; days in no row are closed. Times "HH:mm"; closing before opening means the next morning.
export type OpeningHoursRow = { days: Day[]; opens: string; closes: string };

export type VendorType = VendorMe["vendor"]["type"];

export type Profile = {
  business: {
    id: string;
    name: string;
    type: VendorType;
    category: string | null; // free text
    description: string | null;
    phone: string | null;
    email: string | null;
    logoUrl: string | null;
  };
  // Address and hours of one branch (the current one).
  branch: {
    id: string;
    name: string;
    isMain: boolean;
    streetAddress: string | null;
    city: string | null;
    country: string | null;
    latitude: number | null;
    longitude: number | null;
    openingHours: OpeningHoursRow[];
  };
  note: string;
};

export type ProfileInput = {
  business: {
    name: string;
    type: VendorType;
    category: string | null;
    description: string;
    phone: string;
    email: string;
    logoUrl: string | null; // a public image; null removes it
  };
  branch: {
    id: string;
    streetAddress: string;
    city: string;
    country: string;
    latitude: number | null;
    longitude: number | null;
    openingHours?: OpeningHoursRow[]; // left out: unchanged
  };
};

// Where a business can be. The country it already has stays a choice.
export function useCountries(saved: string | null) {
  const { data } = useQuery({
    queryKey: ["vendor", "joining"],
    queryFn: () => api.get<{ countries: { name: string }[] }>("/vendor/joining", { auth: false }),
    enabled: LIVE,
    staleTime: Infinity,
  });
  const names = data?.countries.map((c) => c.name) ?? ["Nigeria"];
  return !saved || names.includes(saved) ? names : [saved, ...names];
}

export function useProfile(branchId: string | undefined) {
  return useQuery({
    queryKey: ["profile", branchId],
    queryFn: () => api.get<Profile>("/vendor/listing/profile", { query: { branchId } }),
  });
}

export function useSaveProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileInput) => api.patch<Profile>("/vendor/listing/profile", input),
    onSuccess: (profile) => {
      queryClient.setQueryData(["profile", profile.branch.id], profile);
      // The shell and overview show the business name, type and branch city.
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me"] }),
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
      ]);
    },
  });
}

// Photos and videos belong to the vendor, not a branch.
export type MediaItem = {
  id: string;
  type: "PHOTO" | "VIDEO";
  url: string;
  caption: string | null;
  isCover: boolean; // one photo at most
  sortOrder: number;
};

export type Media = {
  count: number;
  items: MediaItem[]; // in display order
  limits: {
    photoMimeTypes: string[];
    videoMimeTypes: string[];
    photoMaxBytes: number;
    videoMaxBytes: number;
    maxItems: number;
  };
};

const mediaKey = ["media"];

export function useMedia() {
  return useQuery({ queryKey: mediaKey, queryFn: () => api.get<Media>("/vendor/listing/media") });
}

// Every media call answers with the whole list, which replaces the cached one.
function useMediaMutation<T>(mutationFn: (input: T) => Promise<Media>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (media) => queryClient.setQueryData(mediaKey, media),
  });
}

export type NewMedia = { url: string; caption?: string; mimeType: string; sizeBytes: number };

// The first photo added to a listing without a cover becomes the cover.
export const useAddMedia = () =>
  useMediaMutation((item: NewMedia) => api.post<Media>("/vendor/listing/media", { items: [item] }));

export const useSetCover = () =>
  useMediaMutation((id: string) => api.patch<Media>(`/vendor/listing/media/${id}`, { isCover: true }));

// The caption is the photo's alt text on the listing. null clears it.
export const useUpdateCaption = () =>
  useMediaMutation(({ id, caption }: { id: string; caption: string | null }) =>
    api.patch<Media>(`/vendor/listing/media/${id}`, { caption }),
  );

// Removing the cover makes the next photo the cover.
export const useRemoveMedia = () => useMediaMutation((id: string) => api.delete<Media>(`/vendor/listing/media/${id}`));

// Shows the new order straight away, and puts the saved one back if the request fails.
export function useReorderMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => api.put<Media>("/vendor/listing/media/reorder", { ids }),
    onMutate: (ids) => {
      const before = queryClient.getQueryData<Media>(mediaKey);
      if (before) {
        const byId = new Map(before.items.map((m) => [m.id, m]));
        queryClient.setQueryData<Media>(mediaKey, { ...before, items: ids.map((id) => byId.get(id)!).filter(Boolean) });
      }
      return { before };
    },
    onError: (_error, _ids, context) => {
      if (context?.before) queryClient.setQueryData(mediaKey, context.before);
    },
    onSuccess: (media) => queryClient.setQueryData(mediaKey, media),
  });
}

// Amenities and discovery tags belong to the vendor, not a branch.
export type Amenities = {
  amenities: { key: string; label: string; selected: boolean }[];
  discoveryTags: { key: string; label: string; selected: boolean }[];
};

export function useAmenities() {
  return useQuery({ queryKey: ["amenities"], queryFn: () => api.get<Amenities>("/vendor/listing/amenities") });
}

export function useSaveAmenities() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { amenities: string[]; discoveryTags: string[] }) =>
      api.put<Amenities>("/vendor/listing/amenities", input),
    onSuccess: (amenities) => queryClient.setQueryData(["amenities"], amenities),
  });
}

// What guests will see for one branch, built from everything saved on the Listing tabs.
export type Preview = {
  banner: { tone: "info" | "warning"; message: string };
  branch: {
    id: string;
    name: string;
    status: "DRAFT" | "LIVE" | "PAUSED";
    verificationStatus: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
    hasUnpublishedChanges: boolean;
    publishedAt: string | null;
  };
  publish: { canPublish: boolean; blockers: string[] }; // e.g. "Upload at least one photo"
  listing: {
    name: string;
    category: string | null;
    type: VendorType;
    area: string | null; // the branch's city
    rating: { average: number | null; reviewCount: number };
    description: string | null;
    tags: string[]; // discovery tags, then amenities, as labels
    photos: { id: string; url: string; type: "PHOTO" | "VIDEO"; isCover: boolean }[]; // up to 3, cover first
    highlights: { id: string; name: string; label: string }[]; // what's on sale, "Sea room: from NGN 50,000 a night"
    visit: { address: string | null; today: string; cancellationPolicy: string | null }; // today: "Today: 11:00 to 22:00"
  };
  otherBranchNotes: string[]; // one line per other unverified branch
};

// Always refetched on visit: it depends on every Listing tab, so it would go stale after any save.
export function usePreview(branchId: string | undefined) {
  return useQuery({
    queryKey: ["preview", branchId],
    queryFn: () => api.get<Preview>("/vendor/listing/preview", { query: { branchId } }),
    staleTime: 0,
  });
}
