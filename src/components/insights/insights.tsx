"use client";

import Link from "next/link";
import { zoneLabel } from "@/components/bookings/status";
import { errorMessage } from "@/lib/api/client";
import { type Day, useTrends } from "@/lib/api/insights";
import { useCurrentBranch } from "@/lib/api/me";
import { formatDateRange, formatMoney, formatShortDate } from "@/lib/format";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

const dayName: Record<Day, string> = {
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
  SAT: "Saturday",
  SUN: "Sunday",
};

// 168000 → "168k"
const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

// The top of a y-axis with four clean steps: 18 → 20, 216,000 → 240,000.
function axisMax(max: number) {
  const raw = max / 4;
  if (raw <= 10) return Math.max(1, Math.ceil(raw)) * 4; // whole bookings
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * magnitude).find((step) => step >= raw)! * 4;
}

// Heat-map cells, light to dark by their share of the busiest window. The darkest is a
// deeper blue than the brand so white numbers on it pass contrast.
const shades = ["bg-brand-soft", "bg-[#d4e6fc]", "bg-[#a6cdf8]", "bg-[#1769d1] text-white"];
const shade = (n: number, max: number) => {
  const share = max ? n / max : 0;
  return shades[share <= 0.15 ? 0 : share <= 0.3 ? 1 : share <= 0.5 ? 2 : 3];
};

export function Insights() {
  const branch = useCurrentBranch();
  const trends = useTrends(branch?.id);

  if (trends.isError) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Insights</h1>
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(trends.error, "We couldn't load your insights.")}</p>
          <button type="button" onClick={() => trends.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      </>
    );
  }
  if (!trends.data) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Insights</h1>
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading insights…
        </p>
      </>
    );
  }

  const { range, bookingVolume, revenue, peakDemand, timezone } = trends.data;
  const period = formatDateRange(range.from, range.to);
  const weekStarts = bookingVolume.weeks.map((w) => w.weekStart);
  const bookingsMax = axisMax(Math.max(...bookingVolume.weeks.map((w) => w.count)));
  const grossMax = axisMax(Math.max(...revenue.weeks.map((w) => w.amount)));
  const insight = peakDemand.insight;

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Insights</h1>
        {/* The last four complete weeks: the backend's default period. */}
        <p className="rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium">{period}</p>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-lg font-semibold">Booking volume</h2>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="text-[30px] leading-none font-semibold">
              {bookingVolume.total} {bookingVolume.total === 1 ? "booking" : "bookings"}
            </span>
            <span className="text-sm text-muted">Weekly totals</span>
          </p>
          <Plot weeks={weekStarts} max={bookingsMax} format={String}>
            <Columns values={bookingVolume.weeks.map((w) => w.count)} max={bookingsMax} />
          </Plot>
          <WeekTable
            caption="Bookings by week"
            rows={bookingVolume.weeks.map((w) => ({ weekStart: w.weekStart, value: String(w.count) }))}
          />
          <p className="mt-6 text-[13px] text-muted">{bookingVolume.caption}</p>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Gross booking revenue · {revenue.currency}</h2>
          <p className="mt-4 text-[30px] leading-none font-semibold">{formatMoney(revenue.total, revenue.currency)}</p>
          <Plot weeks={weekStarts} max={grossMax} format={compact}>
            <Line values={revenue.weeks.map((w) => w.amount)} max={grossMax} />
          </Plot>
          <WeekTable
            caption="Gross booking revenue by week"
            rows={revenue.weeks.map((w) => ({ weekStart: w.weekStart, value: formatMoney(w.amount, revenue.currency) }))}
          />
          <p className="mt-6 text-[13px] text-muted">{revenue.caption}</p>
        </section>
      </div>

      <section className={`mt-6 ${card}`}>
        <h2 className="text-lg font-semibold">Peak demand · Bookings by day &amp; service time</h2>
        <div className="mt-5 grid gap-x-8 gap-y-6 xl:grid-cols-[1fr_17rem]">
          <div>
            {peakDemand.times.length === 0 ? (
              <p className="text-[15px] text-muted">This branch has no service times or bookings in this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-72 table-fixed border-separate border-spacing-1 text-center text-sm sm:border-spacing-1.5">
                  <caption className="sr-only">Bookings by start time and weekday, {period}</caption>
                  <thead className="text-[13px] text-muted">
                    <tr>
                      <th scope="col" className="w-11 text-left font-normal sm:w-14">
                        {zoneLabel(timezone)}
                      </th>
                      {peakDemand.days.map((d) => (
                        <th key={d} scope="col" className="pb-1 font-normal">
                          <abbr title={dayName[d]} className="no-underline">
                            {dayName[d].slice(0, 3)}
                          </abbr>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {peakDemand.times.map((time, r) => (
                      <tr key={time}>
                        <th scope="row" className="text-left text-[13px] font-normal text-muted">
                          {time}
                        </th>
                        {peakDemand.cells[r].map((n, d) => (
                          <td key={d} className={`h-9 rounded-sm tabular-nums ${shade(n, peakDemand.max)}`}>
                            {n}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-4 text-[13px] text-muted">{peakDemand.footnote}</p>
          </div>

          <div className="text-[15px]">
            {insight ? (
              <>
                <h3 className="font-semibold">{insight.title}</h3>
                <p className="mt-4">{insight.body}</p>
                <p className="mt-4 text-muted">{insight.suggestion}</p>
              </>
            ) : (
              <p className="text-muted">The busiest service shows here once this period has bookings.</p>
            )}
            <Link href="/bookings/availability" className={`mt-5 inline-block ${buttonClass}`}>
              Adjust availability
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

// The frame both charts share: gridlines with y-axis labels, one column per week, and the
// week dates below. Hidden from screen readers, which get WeekTable instead.
function Plot({
  weeks,
  max,
  format,
  children,
}: {
  weeks: string[]; // week starts
  max: number;
  format: (n: number) => string;
  children: React.ReactNode;
}) {
  return (
    <div aria-hidden className="mt-10 pl-9">
      <div className="relative h-44">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${i * 25}%` }}>
            <span className="absolute top-0 right-full mr-2 -translate-y-1/2 text-xs text-muted tabular-nums">
              {format((max * i) / 4)}
            </span>
          </div>
        ))}
        {children}
      </div>
      <div className="mt-2 grid grid-flow-col auto-cols-fr text-center text-xs text-muted">
        {weeks.map((w) => (
          <span key={w}>{formatShortDate(w)}</span>
        ))}
      </div>
    </div>
  );
}

function Columns({ values, max }: { values: number[]; max: number }) {
  return (
    <div className="absolute inset-0 grid grid-flow-col auto-cols-fr">
      {values.map((v, i) => (
        <div key={i} className="flex flex-col items-center justify-end">
          <span className="mb-1 text-xs tabular-nums">{v}</span>
          <div className="w-3/5 max-w-10 rounded-t bg-brand" style={{ height: `${(v / max) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

function Line({ values, max }: { values: number[]; max: number }) {
  const points = values.map((v, i) => ({ v, x: ((i + 0.5) / values.length) * 100, y: (v / max) * 100 }));
  return (
    <div className="absolute inset-0">
      {/* Stretched to the plot; the stroke keeps its width. */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <polyline
          points={points.map((p) => `${p.x},${100 - p.y}`).join(" ")}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {points.map((p, i) => (
        <div key={i} className="absolute" style={{ left: `${p.x}%`, bottom: `${p.y}%` }}>
          <span className="absolute bottom-2 left-0 -translate-x-1/2 text-xs whitespace-nowrap tabular-nums">{compact(p.v)}</span>
          <span className="absolute size-2.5 -translate-1/2 rounded-full bg-brand ring-2 ring-white" />
        </div>
      ))}
    </div>
  );
}

function WeekTable({ caption, rows }: { caption: string; rows: { weekStart: string; value: string }[] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Week beginning</th>
          <th scope="col">Value</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((w) => (
          <tr key={w.weekStart}>
            <th scope="row">{formatShortDate(w.weekStart)}</th>
            <td>{w.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
