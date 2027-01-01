"use client";

import type { ReactNode } from "react";
import { Banknote, CalendarClock, CalendarX, CircleAlert, CircleHelp, MessageCircle, Store, Undo2, Utensils } from "lucide-react";
import { bookingHref, guests } from "@/components/bookings/status";
import { Group } from "@/components/parts";
import { openTo } from "@/features/selling/listings/Overview";
import { titleOf, useListings } from "@/features/selling/listings/store";
import { useChats } from "@/features/selling/messages/store";
import { Avatar, Btn, Empty, Loading, RowLink } from "@/kit/kit";
import { useAllFeeds } from "@/lib/api/calendar";
import { ApiError } from "@/lib/api/client";
import { useListingRows } from "@/lib/api/listings";
import { useCan } from "@/lib/api/me";
import { useConversations, useQuestions } from "@/lib/api/messages";
import type { Overview } from "@/lib/api/overview";
import { cameBack, useCases, usePayouts } from "@/lib/api/payments";
import { useAskedChanges, useTableRequests } from "@/lib/api/requests";
import { formatLongDate, formatMoney } from "@/lib/format";
import { LIVE } from "@/lib/live";

type Row = { key: string; to: string; icon: ReactNode; title: string; note: string };

const Glyph = ({ of: Icon, bad }: { of: typeof Store; bad?: boolean }) => (
  <span aria-hidden className={`grid size-10.5 shrink-0 place-items-center rounded-full ${bad ? "bg-(--bad-bg) text-(--bad)" : "bg-(--raise) text-(--soft)"}`}>
    <Icon className="size-5" />
  </span>
);

const listed = (names: string[], all = names.length) => (all > 2 ? `${names[0]}, ${names[1]} and ${all - 2} more` : names.join(" and "));

/** Messages, listings and connected calendars. In the demo they come from samples kept for each business. */
function usePortalRows() {
  const can = useCan();
  const chats = useChats().filter((c) => c.unread && !c.archived);
  const all = useListings();
  const listings = all.filter((l) => l.status === "changes");
  // The same questions the hooks above ask, for how they're getting on. The chats are only the first page of them.
  const unread = useConversations({ show: "unread" });
  const mine = useListingRows();
  const feeds = useAllFeeds();
  const tables = useTableRequests("WAITING");
  const changes = useAskedChanges();
  const questions = useQuestions(true, 1);
  const waiting = unread.data?.pages[0].unread.conversations ?? chats.length;
  const asked = changes.data?.changes ?? [];
  const wanted = tables.data?.items ?? [];
  const stopped = feeds.data?.feeds.filter((f) => f.state === "FAILED") ?? [];
  const rows: Row[] = [
    ...(asked.length
      ? [{
          key: "changes",
          to: "/bookings/requests",
          icon: <Glyph of={CalendarClock} />,
          title: asked.length === 1 ? `${asked[0].booking.guestName} asked to change a booking` : `${asked.length} guests asked to change a booking`,
          note: asked.length === 1 ? asked[0].words : listed(asked.map((c) => c.booking.guestName)),
        }]
      : []),
    ...(wanted.length
      ? [{
          key: "tables",
          to: "/bookings/requests",
          icon: <Glyph of={Utensils} />,
          title: wanted.length === 1 ? `${wanted[0].from} asked for a table` : `${wanted.length} people asked for a table`,
          note: wanted.length === 1 ? `${formatLongDate(wanted[0].date)}${wanted[0].time ? ` at ${wanted[0].time}` : ""}. ${guests(wanted[0].guests)}.` : listed(wanted.map((t) => t.from)),
        }]
      : []),
    ...(can("BOOKINGS") && waiting
      ? [{
          key: "messages",
          to: waiting === 1 && chats[0] ? `/messages?with=${chats[0].ref}` : "/messages",
          icon: <Glyph of={MessageCircle} />,
          title: waiting === 1 && chats[0] ? `${chats[0].guest} sent you a message` : `${waiting} guests are waiting for a reply`,
          note: waiting === 1 && chats[0] ? (chats[0].messages.at(-1)?.text ?? "") : listed(chats.map((c) => c.guest), waiting),
        }]
      : []),
    ...(questions.data?.waiting
      ? [{
          key: "questions",
          to: "/messages?view=questions",
          icon: <Glyph of={CircleHelp} />,
          title: questions.data.waiting === 1 ? `${questions.data.questions[0].askedBy} asked about ${questions.data.questions[0].listing.title}` : `${questions.data.waiting} questions about your listings`,
          note: questions.data.questions[0].question,
        }]
      : []),
    ...(can("LISTING") ? listings : []).map((l) => ({
      key: l.id,
      to: openTo(l),
      icon: <Glyph of={Store} />,
      title: `${titleOf(l)} needs changes`,
      note: "It can’t go live until they’re done.",
    })),
    ...stopped.map((f) => ({
      key: f.id,
      to: `/listings/calendar?id=${f.listingId}`,
      icon: <Glyph of={CalendarX} bad />,
      title: `Your ${f.name} calendar has stopped working`,
      note: `Dates booked there don’t close here${all.some((l) => l.id === f.listingId) ? ` for ${titleOf(all.find((l) => l.id === f.listingId)!)}` : ""}, so you could be booked twice.`,
    })),
  ];
  const twice = (feeds.data?.clashes ?? []).map((c): Row => ({
    key: c.id,
    to: `/listings/calendar?id=${c.listingId}`,
    icon: <Glyph of={CalendarX} bad />,
    title: c.sure ? `${c.room} is booked twice` : `Booked here and on ${c.other}`,
    note: `${c.guest}${c.sure ? ` here and someone on ${c.other}` : `, ${c.room}`}, from ${formatLongDate(c.from)}.${c.sure ? "" : " Check you can host them both."}`,
  }));
  return { twice, rows, queries: [unread, mine, feeds, tables, changes, questions] };
}

/** Everything that stops until the vendor does something, worst first. */
export function NeedsDecision({ items, requests }: { items: Overview["needsDecision"]; requests: number }) {
  const can = useCan();
  const portal = usePortalRows();
  // Front desk can't see money, so don't ask for it.
  const money = can("PAYMENTS");
  const payouts = usePayouts(1, 20, money);
  const open = useCases({ filter: "open", page: 1, limit: 50 }, money);
  const failed = cameBack(payouts.data);
  const cases = open.data?.cases ?? [];
  const refunds = cases.filter((c) => c.kind === "REFUND");
  const disputes = cases.filter((c) => c.status === "RESPONSE_DUE");

  const rows: Row[] = [
    ...(failed ? [failed] : []).map((p) => ({
      key: p.id,
      to: can("PAYMENTS", "EDIT") ? "/payments/fix" : "/payments/payouts",
      icon: <Glyph of={Banknote} bad />,
      title: `${formatMoney(p.netAmount, p.currency)} came back from your bank`,
      note: `Payout ${p.reference}. ${can("PAYMENTS", "EDIT") ? "Check the account it goes to and we’ll send it again." : "The business owner can fix the account it goes to."}`,
    })),
    ...disputes.map((c) => ({
      key: c.id,
      to: `/payments/dispute?id=${c.id}`,
      icon: <Glyph of={CircleAlert} bad />,
      title: `${c.guestName} disputed ${formatMoney(c.amount, c.currency)}`,
      note: `${c.reason}.${c.respondBy ? ` Answer by ${formatLongDate(c.respondBy)}.` : ""}`,
    })),
    ...portal.twice,
    ...items.map((r) => ({
      key: r.id,
      to: bookingHref({ ...r, status: "REQUESTED" }),
      icon: <Avatar name={r.guestName} />,
      title: `${r.guestName} wants to book`,
      note: `${formatLongDate(r.date)} at ${r.startTime}. ${guests(r.partySize)}${r.type === "GROUP" ? ", as a group" : ""}.`,
    })),
    ...portal.rows,
    ...refunds.map((c) => ({
      key: c.id,
      to: `/payments/refunds?id=${c.id}`,
      icon: <Glyph of={Undo2} />,
      title: `${c.guestName} asked for ${formatMoney(c.amount, c.currency)} back`,
      note: `${c.reason}. Booking ${c.bookingReference}.`,
    })),
  ];

  // "Nothing is waiting" is only true once everything has answered.
  const asked = LIVE ? [...portal.queries, payouts, open] : [];
  const unknown = asked.filter((q) => q.data === undefined && q.error && !(q.error instanceof ApiError && q.error.status === 403));
  const missed = unknown.length > 0 && (
    <p role="alert" className="mt-4 text-[15px] text-(--soft)">
      We couldn’t check everything. <button type="button" className="cursor-pointer font-semibold text-(--ink) underline underline-offset-4" onClick={() => unknown.forEach((q) => void q.refetch())}>Try again</button>
    </p>
  );
  if (rows.length === 0 && (unknown.length > 0 || asked.some((q) => q.isLoading)))
    return <Group title="Waiting for you">{missed || <Loading>Loading what’s waiting…</Loading>}</Group>;
  if (rows.length === 0) {
    return (
      <Group title="Waiting for you">
        <Empty mood="happy" title="Nothing is waiting">
          New requests, messages and anything that needs fixing show up here.
        </Empty>
      </Group>
    );
  }
  // Only the next five requests are listed.
  const more = Math.max(0, requests - items.length);
  const n = rows.length + more;
  return (
    <Group title={`${n} ${n === 1 ? "thing is" : "things are"} waiting for you`} action={items.length > 0 && <Btn small kind="soft" to="/bookings/requests">{more ? `All ${requests} requests` : "All requests"}</Btn>}>
      <div className="k-card flush [&>.k-row-link:first-child]:shadow-none">
        {rows.map((r) => <RowLink key={r.key} to={r.to} icon={r.icon} title={r.title} note={r.note} />)}
      </div>
      {missed}
    </Group>
  );
}

