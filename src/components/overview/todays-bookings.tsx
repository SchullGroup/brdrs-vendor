"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useBusinessWords } from "@/components/business-words";
import { guests, nights, rooms } from "@/components/bookings/status";
import { Btn, Status } from "@/kit/kit";
import { useBookingList } from "@/lib/api/bookings";
import { useMedia } from "@/lib/api/listing";
import type { Overview } from "@/lib/api/overview";

type Arrival = Overview["todaysBookings"][number];
const SHOWN = 6; // an event can have hundreds

/** The morning's one big thing: who is coming today, and when. */
export function TodaysBookings({ overview, branchId }: { overview: Overview; branchId: string | undefined }) {
  const { todaysBookings: arrivals, bookingsToday, guestNotes, today } = overview;
  const words = useBusinessWords();
  const cover = useMedia().data?.items.find((m) => m.isCover)?.url;
  // The overview has names and times. The bookings list knows the room; the board is complete without it.
  const details = useBookingList(arrivals.length ? { branchId, from: today, to: today, limit: 50 } : null).data?.bookings;
  const due = arrivals.filter((a) => a.status === "CONFIRMED");

  const what = (a: Arrival) => {
    const stay = details?.find((b) => b.id === a.id)?.stay;
    const notes = guestNotes.find((n) => n.bookingId === a.id);
    return [stay ? `${rooms(stay)}, ${nights(stay.nights)}` : null, guests(a.partySize), notes?.dietary, notes?.accessibility].filter(Boolean).join(". ");
  };

  return (
    <section aria-labelledby="today" className="grid overflow-hidden rounded-[26px] bg-(--surface) lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] in-data-[theme=light]:shadow-[0_0_0_1px_var(--line)]">
      <div className="relative isolate flex min-h-60 flex-col justify-end bg-linear-to-br from-(--blue) to-(--blue-2) p-6 text-white sm:min-h-72 sm:p-8 lg:min-h-84">
        {cover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the vendor's own photo, any host */}
            <img src={cover} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
            <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/45 to-black/10" />
          </>
        )}
        <h2 id="today" className="flex items-end gap-4">
          <span className="font-display text-[clamp(84px,11vw,148px)] leading-[0.78] font-extrabold tracking-[-0.06em] tabular-nums">{bookingsToday.count}</span>
          <span className="font-display pb-0.5 text-2xl leading-[1.05] font-bold tracking-[-0.03em] sm:text-[28px]">
            {bookingsToday.count === 1 ? words.arrival : words.arrivals}
            <br />
            today
          </span>
        </h2>
        <p className="mt-5 text-base font-medium text-white/85">
          {bookingsToday.count === 0
            ? "Nobody is due, so it’s a good day for the list below."
            : due.length
              ? `${guests(bookingsToday.guestsExpected)}, the first at ${due[0].startTime}`
              : `${guests(bookingsToday.guestsExpected)}, and everyone is in`}
        </p>
      </div>

      {arrivals.length === 0 ? (
        <div className="grid content-center justify-items-start gap-5 p-6 sm:p-8">
          <p className="max-w-[38ch] text-lg leading-relaxed text-(--soft)">When someone books for today, their name and time show up here.</p>
          <div className="k-acts">
            <Btn kind="soft" to="/bookings">See what’s coming up</Btn>
            <Btn kind="ghost" to="/bookings/availability">Check your dates</Btn>
          </div>
        </div>
      ) : (
        <ol className="grid content-center divide-y divide-(--line) py-3">
          {(arrivals.length > SHOWN ? [...due, ...arrivals.filter((a) => a.status !== "CONFIRMED")].slice(0, SHOWN) : arrivals).map((a) => (
            <li key={a.id}>
              <Link href={`/bookings/details?id=${a.id}`} className="group flex items-center gap-5 px-6 py-5 transition-colors outline-offset-[-3px] focus-visible:outline-3 focus-visible:outline-(--ink) sm:gap-8 sm:px-8 [@media(hover:hover)]:hover:bg-(--raise)">
                <time className={`font-display w-[4.6rem] shrink-0 text-[27px] leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:w-24 sm:text-[34px] ${a.status === "CONFIRMED" ? "" : "text-(--faint)"}`}>{a.startTime}</time>
                <span className="min-w-0 flex-1">
                  <b className="block text-lg leading-snug font-semibold">{a.guestName}</b>
                  <span className="mt-0.5 block text-[15px] leading-normal text-(--soft)">{what(a)}</span>
                </span>
                {a.status === "COMPLETED" && <Status tone="good">Been and gone</Status>}
                {a.status === "NO_SHOW" && <Status>No-show</Status>}
                <ChevronRight aria-hidden className="size-5 shrink-0 text-(--faint) transition-transform [@media(hover:hover)]:group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
          {arrivals.length > SHOWN && <li className="px-6 py-5 sm:px-8"><Btn small kind="soft" to="/bookings">See all {arrivals.length}</Btn></li>}
        </ol>
      )}
    </section>
  );
}
