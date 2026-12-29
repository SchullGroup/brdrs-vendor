"use client";
import { create } from "zustand";
import { useMemo } from "react";
import { useMe } from "@/lib/api/me";
import { useBooking } from "@/lib/api/bookings";
import { uid } from "../lib";
import { wantOf, whenOf } from "../bookings/words";
import type { Pic } from "../photos";

export interface Message { id: string; me: boolean; text: string; at: string; state?: "sending" | "failed"; photo?: string }
export interface Chat { ref: string; /** The business it belongs to. */ vendor: string; /** The booking's id, once there is one. */ booking?: string; guest: string; about: string; when: string; pic?: Pic; status: "Coming up" | "Question" | "Request" | "Finished"; unread: number; archived?: boolean; messages: Message[] }
export interface Reply { id: string; name: string; text: string }

/* TODO(backend): guest messages and saved replies. People and conversations are placeholders. */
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
/** The open business's conversations. */
export function useChats() {
  const vendor = useMe().vendor.id, all = useStore((s) => s.chats);
  return useMemo(() => all.filter((c) => c.vendor === vendor), [all, vendor]);
}
export const useReplies = () => useStore((s) => s.replies);
const chat = (ref: string, change: (c: Chat) => Chat) => useStore.setState((s) => ({ chats: s.chats.map((c) => (c.ref === ref ? change(c) : c)) }));
export const readChat = (ref: string) => chat(ref, (c) => (c.unread ? { ...c, unread: 0 } : c));
export const archiveChat = (ref: string, archived: boolean) => chat(ref, (c) => ({ ...c, archived }));
/** A conversation that hasn't started yet, for any booking. `id` is the booking's own id, or its number. */
export function useNewChat(ref: string | null, id: string | null): { chat?: Chat; loading: boolean } {
  const vendor = useMe().vendor.id, known = useStore((s) => s.chats.some((c) => c.ref === ref && c.vendor === vendor));
  const booking = useBooking(ref && !known ? (id ?? ref) : ""), b = booking.data;
  if (!b) return { loading: booking.isLoading };
  const what = wantOf(b).replace(/^(an?|the) /, "");
  return { loading: false, chat: { ref: b.reference, vendor, booking: b.id, guest: b.group?.organizer?.name ?? b.guestName, about: what.charAt(0).toUpperCase() + what.slice(1), when: whenOf(b), status: b.status === "REQUESTED" ? "Request" : b.status === "CONFIRMED" ? "Coming up" : "Finished", unread: 0, messages: [] } };
}
export function sendMessage(c: Chat, text: string, photo?: string, fail?: boolean) {
  const { ref } = c;
  if (!useStore.getState().chats.some((x) => x.ref === ref)) useStore.setState((s) => ({ chats: [c, ...s.chats] }));
  const id = uid(), state = (next?: Message["state"]) => chat(ref, (c) => ({ ...c, messages: c.messages.map((x) => (x.id === id ? { ...x, state: next } : x)) }));
  chat(ref, (c) => ({ ...c, messages: [...c.messages, { id, me: true, text, photo, at: "Now", state: "sending" }] }));
  setTimeout(() => state(fail || !navigator.onLine ? "failed" : undefined), 700);
}
export const dropMessage = (ref: string, id: string) => chat(ref, (c) => ({ ...c, messages: c.messages.filter((x) => x.id !== id) }));
export const saveReply = (r: Reply) => useStore.setState((s) => ({ replies: s.replies.some((x) => x.id === r.id) ? s.replies.map((x) => (x.id === r.id ? r : x)) : [...s.replies, r] }));
export const removeReply = (id: string) => useStore.setState((s) => ({ replies: s.replies.filter((x) => x.id !== id) }));
export const setReplies = (replies: Reply[]) => useStore.setState({ replies });
export const fill = (text: string, c: Pick<Chat, "guest" | "ref">) => text.replace(/\{first name\}/g, c.guest.split(" ")[0]).replace(/\{booking\}/g, c.ref);
