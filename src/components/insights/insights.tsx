"use client";

import { zoneLabel } from "@/components/bookings/status";
import { useBusinessWords } from "@/components/business-words";
import { Group, Loaded, Split } from "@/components/parts";
import { BarList, LineChart } from "@/kit/charts";
import { Btn, Empty, Page } from "@/kit/kit";
import { type Day, type Trends, useTrends } from "@/lib/api/insights";
import { useCurrentBranch } from "@/lib/api/me";
import { currencySign, formatDateRange, formatMoney, formatShortDate } from "@/lib/format";
import { LIVE } from "@/lib/live";

const dayName: Record<Day, string> = {
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
  SAT: "Saturday",
  SUN: "Sunday",
};

// 5890000 → "₦5.9m", 168000 → "₦168k"
const compact = (n: number, currency: string) =>
  `${currencySign(currency)}${n >= 1e6 ? `${+(n / 1e6).toFixed(1)}m` : n >= 1000 ? `${Math.round(n / 1000)}k` : n}`;

// How much blue a cell gets, by its share of the busiest one. Only a full one is dark enough for white numbers in light mode.
const heat = (n: number, max: number) => {
  const share = max ? n / max : 0;
  return share === 0 ? "bg-(--raise) text-(--soft)"
    : share <= 0.34 ? "bg-[color-mix(in_oklab,var(--blue)_20%,var(--raise))]"
    : share <= 0.67 ? "bg-[color-mix(in_oklab,var(--blue)_42%,var(--raise))] font-semibold"
    : "bg-(--blue) font-bold text-white";
};

export function Insights() {
  const branch = useCurrentBranch();
  const trends = useTrends(branch?.id);
  const range = trends.data?.range;

  return (
    <Page title="Insights" intro={range ? `Your last four full weeks, ${formatDateRange(range.from, range.to)}.` : "Your last four full weeks."}>
      <Loaded query={trends} what="your insights">
        {(data) => (data.bookingVolume.total === 0 ? <><Quiet />{data.reach && <Reach reach={data.reach} booked={data.reach.booked ?? 0} />}</> : <TrendsView data={data} />)}
      </Loaded>
    </Page>
  );
}

const Quiet = () => (
  <Empty mood="waiting" title="No bookings in these four weeks" actions={<Btn to="/listings">Check your listings</Btn>}>
    Once guests start booking, you’ll see which weeks, days and times fill up.
  </Empty>
);

const big = "font-display text-[clamp(44px,6.4vw,76px)] leading-[0.95] font-extrabold tracking-[-0.055em] tabular-nums";

const bookings = (n: number) => `${n} ${n === 1 ? "booking" : "bookings"}`;

function TrendsView({ data }: { data: Trends }) {
  const { bookingVolume, revenue, peakDemand, reach, timezone } = data;
  const { arrivals } = useBusinessWords();
  const insight = peakDemand.insight, booked = revenue.bookings ?? bookingVolume.total;
  const week = (start: string) => `Week of ${formatShortDate(start)}`;

  return (
    <div className="grid gap-12">
      <Split
        aside={
          <Group title="Bookings each week" note={LIVE ? "Confirmed and completed bookings." : bookingVolume.caption}>
            <BarList label="Bookings each week" items={bookingVolume.weeks.map((w) => ({ name: week(w.weekStart), value: w.count }))} />
          </Group>
        }
      >
        <section aria-label="What guests booked">
          <p className={big}>{formatMoney(revenue.total, revenue.currency)}</p>
          <p className="mt-4 text-lg">From {bookings(booked)}. <span className="text-(--soft)">{LIVE ? "Before fees and refunds." : revenue.caption}</span></p>
          {revenue.others?.map((o) => <p key={o.currency} className="mt-1 text-lg">And {formatMoney(o.total, o.currency)} from {bookings(o.bookings)}.</p>)}
          <div className="mt-7">
            <LineChart
              label="Value of bookings each week"
              days={revenue.weeks.map((w) => formatShortDate(w.weekStart))}
              series={[{ name: "Booked", values: revenue.weeks.map((w) => w.amount) }]}
              format={(n) => compact(n, revenue.currency)}
            />
          </div>
        </section>
      </Split>

      {reach && <Reach reach={reach} booked={reach.booked ?? bookingVolume.total} />}

      <Split
        aside={
          <Group title={insight?.title ?? "When you’re busiest"}>
            <p className="leading-relaxed">{insight?.body ?? "This fills in once these weeks have some bookings."}</p>
            {insight && <p className="mt-3 leading-relaxed text-(--soft)">{insight.suggestion}</p>}
            <div className="mt-5"><Btn kind="soft" to="/bookings/availability">Change your availability</Btn></div>
          </Group>
        }
      >
        <Group title={`${arrivals[0].toUpperCase()}${arrivals.slice(1)} by day and time`} note={peakDemand.footnote}>
          {peakDemand.times.length === 0 ? (
            <p className="text-(--soft)">There are no start times or bookings in these weeks.</p>
          ) : (
            <table className="w-full table-fixed border-separate border-spacing-1 text-center text-[15px] sm:border-spacing-1.5">
              <caption className="sr-only">Bookings by start time and weekday</caption>
              <thead className="text-sm text-(--soft)">
                <tr>
                  <th scope="col" className="w-12 text-left font-normal sm:w-16">{zoneLabel(timezone)}</th>
                  {peakDemand.days.map((d) => (
                    <th key={d} scope="col" className="pb-1 font-normal"><abbr title={dayName[d]} className="no-underline">{dayName[d].slice(0, 3)}</abbr></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {peakDemand.times.map((time, r) => (
                  <tr key={time}>
                    <th scope="row" className="text-left text-sm font-normal text-(--soft) tabular-nums">{time}</th>
                    {peakDemand.cells[r].map((n, d) => <td key={d} className={`h-11 rounded-lg tabular-nums ${heat(n, peakDemand.max)}`}>{n}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Group>
      </Split>
    </div>
  );
}

/** How many people looked and booked, and where the ones who booked live. BRDRS counts each look, so the same person can be in it twice. */
function Reach({ reach, booked }: { reach: NonNullable<Trends["reach"]>; booked: number }) {
  const looks = booked > 0 ? Math.max(1, Math.round(reach.looked / booked)) : 0;
  const looking = (
    <Group title="From looking to booking" note={!looks ? undefined : !LIVE ? `About 1 in ${looks} people who looked went on to book.` : looks > 1 ? `About 1 booking for every ${looks} times somebody looked.` : undefined}>
      <BarList label="From looking to booking" items={[{ name: "Looked at your listings", value: reach.looked }, { name: "Checked dates", value: reach.checked }, { name: "Booked", value: booked }]} />
      <div className="mt-5"><Btn kind="soft" to="/grow">See ideas to raise it</Btn></div>
    </Group>
  );
  if (!reach.from.length) return looking;
  return (
    <Split
      aside={
        <Group title="Where they’re coming from" note="The country each guest who booked lives in.">
          <BarList label="Bookings by country" items={reach.from.map((f) => ({ name: f.place, value: f.bookings }))} />
        </Group>
      }
    >
      {looking}
    </Split>
  );
}
