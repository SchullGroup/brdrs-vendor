"use client";

import type { ReactNode } from "react";
import { Banknote, CircleAlert, MessageCircle, Store, Undo2 } from "lucide-react";
import { useAnswers } from "@/components/bookings/answers";
import { guests } from "@/components/bookings/status";
import { Group } from "@/components/parts";
import { openTo } from "@/features/selling/listings/Overview";
import { titleOf, useListings } from "@/features/selling/listings/store";
import { useChats } from "@/features/selling/messages/store";
import { useDisputes, useFixed } from "@/features/selling/payments/data";
import { Avatar, Btn, Empty, RowLink } from "@/kit/kit";
import { useCan, useMe } from "@/lib/api/me";
import type { Overview } from "@/lib/api/overview";
import { useCases, usePayouts } from "@/lib/api/payments";
import { formatLongDate, formatMoney } from "@/lib/format";

type Row = { key: string; to: string; icon: ReactNode; title: string; note: string };

const Glyph = ({ of: Icon, bad }: { of: typeof Store; bad?: boolean }) => (
  <span aria-hidden className={`grid size-10.5 shrink-0 place-items-center rounded-full ${bad ? "bg-(--bad-bg) text-(--bad)" : "bg-(--raise) text-(--soft)"}`}>
    <Icon className="size-5" />
  </span>
);

const listed = (names: string[]) => (names.length > 2 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(" and "));

/* Messages, disputes and listings have no API yet: their pages run on samples that belong to Hotel Marbella (v-1).
   TODO(backend): ask for these per business and drop the check. */
const SAMPLE_VENDOR = "v-1";

function usePortalRows(): Row[] {
  const sample = useMe().vendor.id === SAMPLE_VENDOR;
  const can = useCan();
  const chats = useChats().filter((c) => c.unread && !c.archived);
  const disputes = useDisputes().filter((d) => d.state === "answer");
  const listings = useListings().filter((l) => l.status === "changes");
  if (!sample) return [];
  return [
    ...(can("PAYMENTS") ? disputes : []).map((d) => ({
      key: d.id,
      to: `/payments/dispute?id=${d.id}`,
      icon: <Glyph of={CircleAlert} bad />,
      title: `${d.guest} disputed ${formatMoney(d.amount)}`,
      note: `${d.reason}. Answer by ${formatLongDate(d.due)}.`,
    })),
    ...(chats.length
      ? [{
          key: "messages",
          to: chats.length === 1 ? `/messages?with=${chats[0].ref}` : "/messages",
          icon: <Glyph of={MessageCircle} />,
          title: chats.length === 1 ? `${chats[0].guest} sent you a message` : `${chats.length} guests are waiting for a reply`,
          note: chats.length === 1 ? chats[0].messages.at(-1)!.text : listed(chats.map((c) => c.guest)),
        }]
      : []),
    ...(can("LISTING") ? listings : []).map((l) => ({
      key: l.id,
      to: openTo(l),
      icon: <Glyph of={Store} />,
      title: `${titleOf(l)} needs changes`,
      note: "It can’t go live until they’re done.",
    })),
  ];
}

/** Everything that stops until the vendor does something, worst first. */
export function NeedsDecision({ items }: { items: Overview["needsDecision"] }) {
  const can = useCan();
  const answers = useAnswers();
  const rest = usePortalRows();
  const fixed = useFixed();
  const failed = usePayouts(1, 10).data?.payouts.filter((p) => p.status === "FAILED") ?? [];
  const refunds = useCases({ filter: "open", page: 1, limit: 50 }).data?.cases.filter((c) => c.kind === "REFUND") ?? [];
  const requests = items.filter((r) => answers.waiting(r.reference));

  const rows: Row[] = [
    ...(can("PAYMENTS") && !fixed ? failed : []).map((p) => ({
      key: p.id,
      to: "/payments/fix",
      icon: <Glyph of={Banknote} bad />,
      title: `${formatMoney(p.netAmount, p.currency)} came back from your bank`,
      note: `Payout ${p.reference}. Check the account it goes to and we’ll send it again.`,
    })),
    ...requests.map((r) => ({
      key: r.id,
      to: answers.href(r),
      icon: <Avatar name={r.guestName} />,
      title: `${r.guestName} wants to book`,
      note: `${formatLongDate(r.date)} at ${r.startTime}. ${guests(r.partySize)}${r.type === "GROUP" ? ", as a group" : ""}.`,
    })),
    ...rest,
    ...(can("PAYMENTS") ? refunds : []).map((c) => ({
      key: c.id,
      to: `/payments/refunds?id=${c.id}`,
      icon: <Glyph of={Undo2} />,
      title: `${c.guestName} asked for ${formatMoney(c.amount, c.currency)} back`,
      note: `${c.reason}. Booking ${c.bookingReference}.`,
    })),
  ];

  if (rows.length === 0) {
    return (
      <Group title="Waiting for you">
        <Empty mood="happy" title="Nothing is waiting">
          New requests, messages and anything that needs fixing show up here.
        </Empty>
      </Group>
    );
  }
  return (
    <Group title={`${rows.length} ${rows.length === 1 ? "thing is" : "things are"} waiting for you`} action={requests.length > 0 && <Btn small kind="soft" to="/bookings/requests">All requests</Btn>}>
      <div className="k-card flush [&>.k-row-link:first-child]:shadow-none">
        {rows.map((r) => <RowLink key={r.key} to={r.to} icon={r.icon} title={r.title} note={r.note} />)}
      </div>
    </Group>
  );
}

