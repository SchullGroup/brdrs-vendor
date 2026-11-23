"use client";

import Link from "next/link";
import { formatDateRange, formatMoney, formatShortDate } from "@/lib/format";
import { vendorTypeLabel, weekdayLabel, weekdayShortLabel } from "@/lib/labels";
import { useVendorStore, weekdays, type Service, type WeeklyTrend } from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";

// ISO date → the ISO date n days later
function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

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
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  const data = useVendorStore((s) => s.insights[branchId]);
  const slots = useVendorStore((s) => s.availability[branchId]?.slots);
  const vendorType = useVendorStore((s) => s.business.vendorType);

  if (!data) {
    return (
      <>
        <h1 className="text-[30px] leading-none font-semibold">Insights</h1>
        <p className={`mt-6 text-[15px] text-muted ${card}`}>
          Insights appear here after this branch&apos;s first full week of completed bookings.
        </p>
      </>
    );
  }

  const { weeks, peakDemand } = data;
  const period = formatDateRange(weeks[0].weekStart, addDays(weeks.at(-1)!.weekStart, 6));
  const bookings = weeks.reduce((sum, w) => sum + w.bookings, 0);
  const gross = weeks.reduce((sum, w) => sum + w.gross, 0);
  const bookingsMax = axisMax(Math.max(...weeks.map((w) => w.bookings)));
  const grossMax = axisMax(Math.max(...weeks.map((w) => w.gross)));

  const cells = peakDemand.flatMap((row) => weekdays.map((day) => ({ time: row.time, day, n: row.bookings[day] })));
  const busiest = cells.reduce((a, b) => (b.n > a.n ? b : a));
  const peakTotal = cells.reduce((sum, c) => sum + c.n, 0);
  const service = slots && (Object.keys(slots) as Service[]).find((s) => slots[s].includes(busiest.time));

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Insights</h1>
        {/* The last four complete weeks; BRDRS reports no other period yet. */}
        <p className="rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium">{period}</p>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-lg font-semibold">Booking volume</h2>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="text-[30px] leading-none font-semibold">{bookings} bookings</span>
            <span className="text-sm text-muted">Completed weekly totals</span>
          </p>
          <Plot weeks={weeks} max={bookingsMax} format={String}>
            <Columns values={weeks.map((w) => w.bookings)} max={bookingsMax} />
          </Plot>
          <WeekTable caption="Completed bookings by week" weeks={weeks} value={(w) => String(w.bookings)} />
          <p className="mt-6 text-[13px] text-muted">Week beginning · {vendorTypeLabel[vendorType]} reservations</p>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Gross booking revenue · NGN</h2>
          <p className="mt-4 text-[30px] leading-none font-semibold">{formatMoney(gross)}</p>
          <Plot weeks={weeks} max={grossMax} format={compact}>
            <Line values={weeks.map((w) => w.gross)} max={grossMax} />
          </Plot>
          <WeekTable caption="Gross booking revenue by week" weeks={weeks} value={(w) => formatMoney(w.gross)} />
          <p className="mt-6 text-[13px] text-muted">Week beginning · Before fees and refunds</p>
        </section>
      </div>

      <section className={`mt-6 ${card}`}>
        <h2 className="text-lg font-semibold">Peak demand · Bookings by day &amp; service time</h2>
        <div className="mt-5 grid gap-x-8 gap-y-6 xl:grid-cols-[1fr_17rem]">
          <div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-72 table-fixed border-separate border-spacing-1 text-center text-sm sm:border-spacing-1.5">
                <caption className="sr-only">Completed bookings by start time and weekday, {period}</caption>
                <thead className="text-[13px] text-muted">
                  <tr>
                    <th scope="col" className="w-11 text-left font-normal sm:w-14">
                      WAT
                    </th>
                    {weekdays.map((d) => (
                      <th key={d} scope="col" className="pb-1 font-normal">
                        <abbr title={weekdayLabel[d]} className="no-underline">
                          {weekdayShortLabel[d]}
                        </abbr>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {peakDemand.map((row) => (
                    <tr key={row.time}>
                      <th scope="row" className="text-left text-[13px] font-normal text-muted">
                        {row.time}
                      </th>
                      {weekdays.map((d) => (
                        <td key={d} className={`h-9 rounded-sm tabular-nums ${shade(row.bookings[d], busiest.n)}`}>
                          {row.bookings[d]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[13px] text-muted">
              {peakTotal} bookings in this period · Darker cells indicate busier service windows.
            </p>
          </div>

          <div className="text-[15px]">
            <h3 className="font-semibold">
              Plan for {weekdayLabel[busiest.day]} {service ?? `at ${busiest.time}`}
            </h3>
            <p className="mt-4">
              {weekdayLabel[busiest.day]} at {busiest.time} is the busiest window, with {busiest.n} of the {peakTotal}{" "}
              bookings in this period.
            </p>
            <p className="mt-4 text-muted">
              Consider an extra front-of-house teammate for this service. Check party sizes and group requests before
              finalizing cover.
            </p>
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
  weeks: WeeklyTrend[];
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
          <span key={w.weekStart}>{formatShortDate(w.weekStart)}</span>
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

function WeekTable({ caption, weeks, value }: { caption: string; weeks: WeeklyTrend[]; value: (w: WeeklyTrend) => string }) {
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
        {weeks.map((w) => (
          <tr key={w.weekStart}>
            <th scope="row">{formatShortDate(w.weekStart)}</th>
            <td>{value(w)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
