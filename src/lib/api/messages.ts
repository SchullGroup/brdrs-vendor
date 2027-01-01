"use client";

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { LIVE } from "@/lib/live";
import { uploadPrivateFile } from "@/lib/upload";
import type { Pagination } from "./bookings";
import { api } from "./client";
import { useMe } from "./me";
import type { StaffMember } from "./staff";

// Shapes from BRDRS-BACKEND vendorMessages, and listingTalk for the questions people ask on a listing.

export type Conversation = {
  id: string;
  guest: string;
  guestPhoto: string | null;
  about: string; // "Lagoon room", or the listing's name before there's a booking
  when: string | null; // "Fri, 15 Jan 2027"
  photo: string | null;
  booking: { id: string; reference: string } | null;
  status: "Coming up" | "Question" | "Request" | "Finished";
  unread: number;
  archived: boolean;
  assignedTo: { id: string; name: string } | null; // a user's id, not a staff member's
  lastMessage: string | null; // null before anybody has written
  lastIsYours: boolean;
  lastMessageAt: string;
  blocked: "me" | "them" | null;
  contactsHidden: boolean; // until a booking is confirmed
};

export type Attachment = { name: string; url?: string | null; type?: string };

export type GuestMessage = {
  id: string;
  mine: boolean;
  from: string;
  text: string;
  hidden: boolean; // a phone number or an email was taken out
  attachments: Attachment[];
  sentAt: string;
};

export type Show = "all" | "unread" | "archived";

// Asked again while the page is in front of somebody. TanStack stops the clock when the tab is hidden.
const NEWS_IN_LIST = 20_000;
const NEWS_IN_CHAT = 5_000;

type ConversationPage = { conversations: Conversation[]; unread: { conversations: number; messages: number }; pagination: Pagination };

// Latest first.
export function useConversations(params: { show: Show; search?: string; assigned?: "me" }, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["messages", "list", params],
    enabled: LIVE && enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api.get<ConversationPage>("/vendor/messages", { query: { ...params, page: pageParam, limit: 30 } }),
    getNextPageParam: ({ pagination: p }) => (p.page < p.totalPages ? p.page + 1 : undefined),
    refetchInterval: NEWS_IN_LIST,
    placeholderData: keepPreviousData,
  });
}

// The newest 50, then 50 more each time older ones are asked for.
export function useConversation(id: string | undefined) {
  return useInfiniteQuery({
    queryKey: ["messages", "one", id],
    enabled: LIVE && !!id,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.get<Conversation & { messages: GuestMessage[]; more: boolean }>(`/vendor/messages/${id}`, { query: { before: pageParam } }),
    getNextPageParam: (oldest) => (oldest.more ? oldest.messages[0]?.sentAt : undefined),
    refetchInterval: NEWS_IN_CHAT,
    staleTime: 0,
  });
}

// The conversation about a booking, made now if there isn't one. Asking twice gives the same one.
export function useBookingConversation(bookingId: string | null) {
  return useQuery({
    queryKey: ["messages", "for-booking", bookingId],
    enabled: LIVE && !!bookingId,
    staleTime: Infinity,
    queryFn: () => api.post<Conversation>(`/vendor/messages/bookings/${bookingId}`),
  });
}

/** `clientId` is this screen's own id for it, so trying again can't send it twice. */
export async function postMessage(id: string, m: { text: string; clientId: string; photo?: File }) {
  const attachments = m.photo ? [{ name: m.photo.name, type: m.photo.type, objectKey: await uploadPrivateFile(m.photo, { folder: "messages" }) }] : [];
  return api.post<GuestMessage>(`/vendor/messages/${id}`, { text: m.text, clientId: m.clientId, attachments });
}

export const refreshMessages = (client: QueryClient) => client.invalidateQueries({ queryKey: ["messages"] });

function useMessageMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => refreshMessages(queryClient) });
}

export const useMarkRead = () => useMessageMutation((id: string) => api.put(`/vendor/messages/${id}/read`, { read: true }));
export const useArchive = () => useMessageMutation(({ id, archived }: { id: string; archived: boolean }) => api.put(`/vendor/messages/${id}/archived`, { archived }));
// null: anybody can answer it.
export const useAssign = () => useMessageMutation(({ id, staffId }: { id: string; staffId: string | null }) => api.put(`/vendor/messages/${id}/assigned`, { staffId }));

// Who a conversation can go to. Only the owner can see the whole team; anybody else can take one themselves.
export function useTeam() {
  const me = useMe(), owner = me.staff.role === "OWNER";
  const staff = useQuery({ queryKey: ["staff", "list"], enabled: LIVE && owner, queryFn: () => api.get<{ staff: StaffMember[] }>("/vendor/staff") }).data?.staff ?? [];
  const others = staff.filter((s) => s.status === "ACTIVE" && s.id !== me.staff.id);
  return { shared: LIVE && (!owner || others.length > 0), people: [{ id: me.staff.id, name: "Me" }, ...others.map((s) => ({ id: s.id, name: s.name }))] };
}

// Saved replies ---------------------------------------------------------------------

export type SavedReply = { id: string; name: string; text: string };

export const useSavedReplies = () =>
  useQuery({ queryKey: ["messages", "replies"], enabled: LIVE, queryFn: () => api.get<SavedReply[]>("/vendor/messages/replies") });

// Without an id it's a new one.
export const useSaveReply = () =>
  useMessageMutation(({ id, name, text }: { id?: string; name: string; text: string }) =>
    id ? api.patch(`/vendor/messages/replies/${id}`, { name, text }) : api.post("/vendor/messages/replies", { name, text }),
  );
export const useDeleteReply = () => useMessageMutation((id: string) => api.delete(`/vendor/messages/replies/${id}`));

// Away message ----------------------------------------------------------------------

// Goes to each guest who writes, once a day at most, while nobody has answered.
export type Away = { on: boolean; text: string; from: string | null; until: string | null }; // null: from now, and until it's turned off

export const useAway = () => useQuery({ queryKey: ["messages", "away"], enabled: LIVE, queryFn: () => api.get<Away>("/vendor/messages/away") });
export const useSaveAway = () => useMessageMutation((away: Away) => api.put<Away>("/vendor/messages/away", away));

// Questions on a listing ------------------------------------------------------------

export type Question = {
  id: string;
  askedBy: string;
  question: string;
  answer: string | null;
  answeredAt: string | null;
  askedAt: string;
  listing: { id: string; title: string; slug: string };
};

export function useQuestions(waiting: boolean, page: number) {
  return useQuery({
    queryKey: ["messages", "questions", waiting, page],
    enabled: LIVE,
    queryFn: () => api.get<{ questions: Question[]; waiting: number; pagination: Pagination }>("/vendor/listings/questions", { query: { waiting, page, limit: 20 } }),
    refetchInterval: NEWS_IN_LIST,
    placeholderData: keepPreviousData,
  });
}

// Everybody who opens the listing can read it. Answering again changes the answer.
export const useAnswerQuestion = () => useMessageMutation(({ id, answer }: { id: string; answer: string }) => api.put<Question>(`/vendor/listings/questions/${id}/answer`, { answer }));
