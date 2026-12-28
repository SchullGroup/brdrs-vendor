"use client";
import { create } from "zustand";
import { day, uid } from "../lib";
import { TODAY_ARRIVALS, useRequests } from "../bookings/store";
import { EARNINGS } from "../payments/data";
import type { Pic } from "../photos";

export interface Message { id: string; me: boolean; text: string; at: string; state?: "sending" | "failed"; photo?: string }
export interface Chat { ref: string; guest: string; about: string; when: string; pic: Pic; status: "Coming up" | "Question" | "Request" | "Finished"; unread: number; archived?: boolean; messages: Message[] }
export interface Reply { id: string; name: string; text: string }

/* TODO(backend): guest messages and saved replies. People and conversations are placeholders. */
const m = (me: boolean, text: string, at: string): Message => ({ id: uid(), me, text, at });
interface State { chats: Chat[]; replies: Reply[] }
const useStore = create<State>()(() => ({
  chats: [
    { ref: "HM-2094", guest: "Kwame Osei", about: "Lagoon room", when: "Fri 15 to Mon 18 Jan", pic: "palmPool", status: "Request", unread: 2, messages: [m(false, "Hi! We’ve just asked for the Lagoon room in January.", "11:42"), m(false, "It’s our anniversary and we land at 2am. Is there someone at the desk that late?", "11:43")] },
    { ref: "HM-2088", guest: "Leah Marchand", about: "Classic room", when: "Arriving today", pic: "whiteLiving", status: "Coming up", unread: 1, messages: [m(false, "Bonjour! Which exit should I use at the airport?", "Yesterday"), m(true, "Use the main arrivals exit and turn left. Our driver, in a blue shirt, will have your name on a board.", "Yesterday"), m(false, "Perfect. My flight is 40 minutes late, just so he knows.", "09:15")] },
    { ref: "HM-2090", guest: "Priya Nair", about: "Corner suite", when: "Arriving today", pic: "darkLoft", status: "Coming up", unread: 0, messages: [m(false, "Can we leave our bags before check-in?", "Sat"), m(true, "Of course. Reception will look after them from 8am, and the pool is yours in the meantime.", "Sat"), m(false, "You’re the best, thank you", "Sat")] },
    { ref: "HM-2071", guest: "Andre Lewis", about: "Marbella Kitchen", when: "Table for 6, Sat 19 Dec", pic: "skewers", status: "Finished", unread: 0, messages: [m(false, "Best suya of the trip. Could I get the recipe for the dip?", "20 Dec"), m(true, "Chef says it’s peanut, ginger and a secret. Come back and he’ll show you.", "20 Dec")] },
    { ref: "HM-2101", guest: "Naomi Clarke", about: "Roof Sessions", when: "Fri 8 Jan", pic: "rooftopBar", status: "Question", unread: 0, messages: [m(false, "Is there a lift to the roof? My mum uses a chair.", "Sun"), m(true, "Yes, the lift goes all the way up and there’s a step-free route to the rail.", "Sun")] },
  ],
  replies: [
    { id: "r1", name: "Airport directions", text: "Hi {first name}, use the main arrivals exit and turn left. Our driver will have your name on a board. If you can’t find them, message me here." },
    { id: "r2", name: "Late check-in", text: "Hi {first name}, no problem. Someone is at the desk all night. Ring the bell at the side gate and have your booking number, {booking}, ready." },
    { id: "r3", name: "Wi-Fi and breakfast", text: "The Wi-Fi details are on the card by your bed. Breakfast runs until noon in the garden room." },
    { id: "r4", name: "Ask for a review", text: "Thank you for staying with us, {first name}. If you have a minute, a short review helps other travellers find us." },
  ],
}));
export const useChats = () => useStore((s) => s.chats);
export const useReplies = () => useStore((s) => s.replies);
const chat = (ref: string, change: (c: Chat) => Chat) => useStore.setState((s) => ({ chats: s.chats.map((c) => (c.ref === ref ? change(c) : c)) }));
export const readChat = (ref: string) => chat(ref, (c) => (c.unread ? { ...c, unread: 0 } : c));
export const archiveChat = (ref: string, archived: boolean) => chat(ref, (c) => ({ ...c, archived }));
/** A conversation that hasn't started yet, for any booking the vendor can message from. */
export function useNewChat(ref: string | null): Chat | undefined {
  const asked = useRequests().find((r) => r.ref === ref), due = TODAY_ARRIVALS.find((a) => a.ref === ref), paid = EARNINGS.find((e) => e.ref === ref);
  const about = asked ? { guest: asked.guest, about: asked.listing, when: day(asked.start), pic: asked.pic, status: asked.state === "waiting" ? ("Request" as const) : ("Coming up" as const) } : due ? { guest: due.guest, about: due.what, when: "Due today", pic: "supper" as const, status: "Coming up" as const } : paid && { guest: paid.guest, about: paid.what, when: day(paid.on), pic: "whiteLiving" as const, status: "Finished" as const };
  return about && ref ? { ref, unread: 0, messages: [], ...about } : undefined;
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
