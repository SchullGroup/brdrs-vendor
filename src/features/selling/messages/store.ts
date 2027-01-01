"use client";
import { useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { useEffect, useMemo, useState } from "react";
import { errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import { useBooking } from "@/lib/api/bookings";
import { postMessage, refreshMessages, useArchive, useBookingConversation, useConversation, useConversations, useDeleteReply, useSavedReplies, useSaveReply, type Attachment, type Conversation, type GuestMessage } from "@/lib/api/messages";
import { LIVE } from "@/lib/live";
import { UploadError } from "@/lib/upload";
import { addDays, day, longDay, TODAY, uid } from "../lib";
import { dayOf } from "./zone";
import { wantOf, whenOf } from "../bookings/words";
import type { Pic } from "../photos";

export interface Message { id: string; me: boolean; text: string; at: string; state?: "sending" | "failed"; /** Why it wasn't sent, if BRDRS said. */ why?: string; photo?: string; files?: Attachment[]; /** A phone number or an email was taken out. */ hidden?: boolean }
export interface Chat { ref: string; /** The business it belongs to. */ vendor: string; /** The booking's id, once there is one. */ booking?: string; /** The booking's number, or nothing without a booking. In the demo it's `ref`. */ number?: string; guest: string; about: string; when: string; pic?: Pic; photo?: string; assigned?: Conversation["assignedTo"]; status: "Coming up" | "Question" | "Request" | "Finished"; unread: number; archived?: boolean; /** Nobody can write in it any more. */ closed?: boolean; /** Phone numbers and emails are taken out, both ways, until a booking is confirmed. */ hides?: boolean; messages: Message[] }
export interface Reply { id: string; name: string; text: string }

/* The demo's people and conversations. */
const m = (me: boolean, text: string, at: string): Message => ({ id: uid(), me, text, at });
interface State { chats: Chat[]; replies: Reply[] }
const useStore = create<State>()(() => ({
  chats: [
    { ref: "HM-2094", vendor: "v-1", booking: "bk-2094", guest: "Kwame Osei", about: "Lagoon room", when: "Fri 15 to Mon 18 Jan", pic: "palmPool", status: "Request", unread: 2, messages: [m(false, "Hi! We’ve just asked for the Lagoon room in January.", "11:42"), m(false, "It’s our anniversary and we land at 2am. Is there someone at the desk that late?", "11:43")] },
    { ref: "HM-2088", vendor: "v-1", booking: "bk-2088", guest: "Leah Marchand", about: "Classic room", when: "Arriving today", pic: "whiteLiving", status: "Coming up", unread: 1, messages: [m(false, "Bonjour! Which exit should I use at the airport?", "Yesterday"), m(true, "Use the main arrivals exit and turn left. Our driver, in a blue shirt, will have your name on a board.", "Yesterday"), m(false, "Perfect. My flight is 40 minutes late, just so he knows.", "09:15")] },
    { ref: "HM-2090", vendor: "v-1", booking: "bk-2090", guest: "Priya Nair", about: "Corner suite", when: "Arriving today", pic: "darkLoft", status: "Coming up", unread: 0, messages: [m(false, "Can we leave our bags before check-in?", "Sat"), m(true, "Of course. Reception will look after them from 8am, and the pool is yours in the meantime.", "Sat"), m(false, "You’re the best, thank you", "Sat")] },
    { ref: "HM-2071", vendor: "v-1", booking: "bk-2071", guest: "Andre Lewis", about: "Marbella Kitchen", when: "Table for 6, Sat 19 Dec", pic: "skewers", status: "Finished", unread: 0, messages: [m(false, "Best suya of the trip. Could I get the recipe for the dip?", "20 Dec"), m(true, "Chef says it’s peanut, ginger and a secret. Come back and he’ll show you.", "20 Dec")] },
    { ref: "HM-2101", vendor: "v-1", guest: "Naomi Clarke", about: "Roof Sessions", when: "Fri 8 Jan", pic: "rooftopBar", status: "Question", unread: 0, messages: [m(false, "Is there a lift to the roof? My mum uses a chair.", "Sun"), m(true, "Yes, the lift goes all the way up and there’s a step-free route to the rail.", "Sun")] },
    { ref: "BT-0421", vendor: "v-2", booking: "bk-0421", guest: "Efua Arthur", about: "Island day trip", when: "Wed 30 Dec", pic: "hammock", status: "Request", unread: 1, messages: [m(false, "It’s my first time on a boat. Is the water usually calm in the morning?", "09:16")] },
    { ref: "BT-0417", vendor: "v-2", booking: "bk-0417", guest: "Marcus Tate", about: "Sunset cruise", when: "Today at 17:00", pic: "coconuts", status: "Coming up", unread: 0, messages: [m(false, "Is there parking near the jetty?", "Sun"), m(true, "Yes, right beside the gate. Tell the guard you’re with us.", "Sun")] },
    { ref: "MR-0088", vendor: "v-3", booking: "bk-0088", guest: "Ngozi Aneke", about: "Whole flat", when: "Tue 29 Dec to Sat 2 Jan", pic: "traveller", status: "Request", unread: 1, messages: [m(false, "We land at 6am. Could we drop our bags early?", "07:31")] },
  ],
  replies: [
    { id: "r1", name: "Airport directions", text: "Hi {first name}, use the main arrivals exit and turn left. Our driver will have your name on a board. If you can’t find them, message me here." },
    { id: "r2", name: "Late check-in", text: "Hi {first name}, no problem. Someone is at the desk all night. Ring the bell at the side gate and have your booking number, {booking}, ready." },
    { id: "r3", name: "Wi-Fi and breakfast", text: "The Wi-Fi details are on the card by your bed. Breakfast runs until noon in the garden room." },
    { id: "r4", name: "Ask for a review", text: "Thank you for staying with us, {first name}. If you have a minute, a short review helps other travellers find us." },
  ],
}));
function useSamples() {
  const vendor = useMe().vendor.id, all = useStore((s) => s.chats);
  return useMemo(() => all.filter((c) => c.vendor === vendor), [all, vendor]);
}

/* ---------- From BRDRS ---------- */
const toChat = (c: Conversation, vendor: string): Chat => ({
  ref: c.id, vendor, booking: c.booking?.id, number: c.booking?.reference ?? "", guest: c.guest, about: c.about, when: c.when ?? "", photo: c.photo ?? undefined, assigned: c.assignedTo, status: c.status, unread: c.unread, archived: c.archived, closed: !!c.blocked, hides: c.contactsHidden,
  messages: c.lastMessage === null ? [] : [{ id: "last", me: c.lastIsYours, text: c.lastMessage, at: "" }],
});
const PAUSE = 15 * 60_000;
/** The time goes above the first message after a pause. */
function toMessages(all: GuestMessage[], timeZone: string): Message[] {
  let at = "", before = 0;
  return all.map((x) => {
    const sent = new Date(x.sentAt);
    if (sent.getTime() - before > PAUSE) {
      const on = dayOf(x.sentAt, timeZone), time = sent.toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });
      at = on === TODAY ? time : `${on === addDays(TODAY, -1) ? "Yesterday" : on.slice(0, 4) === TODAY.slice(0, 4) ? day(on) : longDay(on)} at ${time}`;
    }
    before = sent.getTime();
    return { id: x.id, me: x.mine, text: x.text, at, files: x.attachments, hidden: x.hidden };
  });
}
/** What somebody typed, once they stop. */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => { const t = setTimeout(() => setSettled(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  return settled;
}

/** Conversations with something new. In the demo, all of them. */
export function useChats() {
  const vendor = useMe().vendor.id, samples = useSamples(), pages = useConversations({ show: "unread" }).data?.pages;
  return useMemo(() => (LIVE ? (pages ?? []).flatMap((p) => p.conversations).map((c) => toChat(c, vendor)) : samples), [pages, samples, vendor]);
}

export type Which = "all" | "unread" | "mine" | "archived";
/** The conversations that fit a filter and what was typed in the search box. */
export function useInbox(which: Which, find: string) {
  const vendor = useMe().vendor.id, samples = useSamples(), search = useSettled(find);
  const query = useConversations({ show: which === "mine" ? "all" : which, assigned: which === "mine" ? "me" : undefined, search: search || undefined }), pages = query.data?.pages;
  const chats = useMemo(() => {
    if (!LIVE) return samples.filter((c) => (which === "archived" ? c.archived : !c.archived && (which === "all" || c.unread > 0)) && `${c.guest} ${c.about} ${c.ref}`.toLowerCase().includes(find.trim().toLowerCase()));
    const all = (pages ?? []).flatMap((p) => p.conversations);
    return [...new Map(all.map((c) => [c.id, toChat(c, vendor)])).values()];
  }, [samples, pages, which, find, vendor]);
  const none = LIVE ? which === "all" && !search && !chats.length : !samples.length;
  return { chats, none, query, more: LIVE && query.hasNextPage ? () => void query.fetchNextPage() : undefined };
}

/** One conversation, by its id. With a booking it's the one about that booking, started if there isn't one. */
export function useOpenChat(ref: string | null, booking: string | null): { chat?: Chat; loading: boolean; error?: unknown; again?: () => void } {
  const vendor = useMe().vendor.id, sample = useSamples().find((c) => c.ref === ref), fresh = useNewChat(ref, booking);
  const started = useBookingConversation(ref && booking), one = useConversation((booking ? started.data?.id : ref) ?? undefined);
  if (!LIVE) return sample ? { chat: sample, loading: false } : fresh;
  const failed = started.error ? started : one;
  return { chat: one.data && toChat(one.data.pages[0], vendor), loading: started.isLoading || one.isLoading, error: failed.error, again: () => void failed.refetch() };
}

/** What has been said in it, with anything still on its way at the end. */
export function useThread(c: Chat) {
  const timeZone = useMe().vendor.timezone, q = useConversation(c.ref), pages = q.data?.pages, leaving = useOutbox((s) => s[c.ref]);
  const messages = useMemo(() => (LIVE ? [...toMessages((pages ?? []).toReversed().flatMap((p) => p.messages), timeZone), ...(leaving ?? [])] : c.messages), [pages, leaving, c.messages, timeZone]);
  return { messages, loading: q.isLoading, unread: pages?.[0].unread ?? 0, older: LIVE && q.hasNextPage ? () => void q.fetchNextPage() : undefined, loadingOlder: q.isFetchingNextPage };
}

/** Messages on their way, or that didn't go, by conversation. */
const useOutbox = create<Record<string, Message[]>>()(() => ({}));
const setLeaving = (ref: string, change: (all: Message[]) => Message[]) => useOutbox.setState((s) => ({ [ref]: change(s[ref] ?? []) }));

/** Sends one, showing it at once. `again` is one that didn't go the first time. */
export function useSend() {
  const client = useQueryClient();
  return async (c: Chat, text: string, photo?: string, { fail, again }: { fail?: boolean; again?: string } = {}) => {
    if (!LIVE) { if (again) dropMessage(c.ref, again); return sendMessage(c, text, photo, fail); }
    const id = again ?? uid(), now: Message = { id, me: true, text, photo, at: "Now", state: "sending" };
    setLeaving(c.ref, (all) => [...all.filter((x) => x.id !== id), now]);
    try {
      await postMessage(c.ref, { text, clientId: id, photo: photo ? new File([await (await fetch(photo)).blob()], "photo.jpg", { type: "image/jpeg" }) : undefined });
      await refreshMessages(client);
      setLeaving(c.ref, (all) => all.filter((x) => x.id !== id));
    } catch (error) {
      setLeaving(c.ref, (all) => all.map((x) => (x.id === id ? { ...x, state: "failed", why: error instanceof UploadError ? error.message : errorMessage(error, "") } : x)));
    }
  };
}

export function useArchiveChat() {
  const { mutateAsync } = useArchive();
  return async (ref: string, archived: boolean) => { if (LIVE) await mutateAsync({ id: ref, archived }); else archiveChat(ref, archived); };
}

export function useReplies() {
  const samples = useStore((s) => s.replies), query = useSavedReplies();
  return { replies: LIVE ? (query.data ?? []) : samples, query };
}
/** Saving and deleting a reply. Undo puts it back as it was. */
export function useReplyChanges() {
  const save = useSaveReply().mutateAsync, remove = useDeleteReply().mutateAsync, all = useReplies().replies;
  return {
    save: async (r: Reply) => { if (LIVE) await save({ ...r, id: all.some((x) => x.id === r.id) ? r.id : undefined }); else saveReply(r); },
    remove: async (r: Reply) => { if (LIVE) await remove(r.id); else removeReply(r.id); },
    putBack: async (r: Reply) => { if (LIVE) await save({ name: r.name, text: r.text }); else setReplies(all); },
  };
}

/* ---------- The demo ---------- */
const chat = (ref: string, change: (c: Chat) => Chat) => useStore.setState((s) => ({ chats: s.chats.map((c) => (c.ref === ref ? change(c) : c)) }));
export const readChat = (ref: string) => chat(ref, (c) => (c.unread ? { ...c, unread: 0 } : c));
const archiveChat = (ref: string, archived: boolean) => chat(ref, (c) => ({ ...c, archived }));
/** A conversation that hasn't started yet, for any booking. `id` is the booking's own id, or its number. */
function useNewChat(ref: string | null, id: string | null): { chat?: Chat; loading: boolean } {
  const vendor = useMe().vendor.id, known = useStore((s) => s.chats.some((c) => c.ref === ref && c.vendor === vendor));
  const booking = useBooking(!LIVE && ref && !known ? (id ?? ref) : ""), b = booking.data;
  if (!b) return { loading: booking.isLoading };
  const what = wantOf(b).replace(/^(an?|the) /, "");
  return { loading: false, chat: { ref: b.reference, vendor, booking: b.id, guest: b.group?.organizer?.name ?? b.guestName, about: what.charAt(0).toUpperCase() + what.slice(1), when: whenOf(b), status: b.status === "REQUESTED" ? "Request" : b.status === "CONFIRMED" ? "Coming up" : "Finished", unread: 0, messages: [] } };
}
function sendMessage(c: Chat, text: string, photo?: string, fail?: boolean) {
  const { ref } = c;
  if (!useStore.getState().chats.some((x) => x.ref === ref)) useStore.setState((s) => ({ chats: [c, ...s.chats] }));
  const id = uid(), state = (next?: Message["state"]) => chat(ref, (c) => ({ ...c, messages: c.messages.map((x) => (x.id === id ? { ...x, state: next } : x)) }));
  chat(ref, (c) => ({ ...c, messages: [...c.messages, { id, me: true, text, photo, at: "Now", state: "sending" }] }));
  setTimeout(() => state(fail || !navigator.onLine ? "failed" : undefined), 700);
}
const dropMessage = (ref: string, id: string) => chat(ref, (c) => ({ ...c, messages: c.messages.filter((x) => x.id !== id) }));
const saveReply = (r: Reply) => useStore.setState((s) => ({ replies: s.replies.some((x) => x.id === r.id) ? s.replies.map((x) => (x.id === r.id ? r : x)) : [...s.replies, r] }));
const removeReply = (id: string) => useStore.setState((s) => ({ replies: s.replies.filter((x) => x.id !== id) }));
const setReplies = (replies: Reply[]) => useStore.setState({ replies });
export const fill = (text: string, c: Pick<Chat, "guest" | "ref" | "number">) => text.replace(/\{first name\}/g, c.guest.split(" ")[0]).replace(/ ?\{booking\}/g, (gap) => { const n = c.number ?? c.ref; return n && (gap.startsWith(" ") ? ` ${n}` : n); });
