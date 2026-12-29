"use client";

/* Parts the bookings, payments, business and settings pages share, built on the portal kit. */
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Btn, Empty, Loading } from "@/kit/kit";
import { errorMessage } from "@/lib/api/client";

type Query<T> = { data: T | undefined; error: unknown; isError: boolean; isFetching: boolean; refetch: () => unknown };

/** Waits for a query, says so when it fails, and hands over the data. `what` finishes "Loading…" and "We couldn't load…". */
export function Loaded<T>({ query, what, children }: { query: Query<T>; what: string; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (!query.isError) return <Loading>Loading {what}…</Loading>;
  return (
    <div role="alert">
      <Empty mood="oops" title={`We couldn’t load ${what}`} actions={<Btn busy={query.isFetching} onClick={() => query.refetch()}>Try again</Btn>}>
        {errorMessage(query.error, "Something went wrong on our side. Nothing you saved has been lost.")}
      </Empty>
    </div>
  );
}

/** A titled part of a page with no box around it. */
export function Group({ title, note, action, id: given, children }: { title: ReactNode; note?: ReactNode; action?: ReactNode; id?: string; children: ReactNode }) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <section className="min-w-0" aria-labelledby={id}>
      <div className="k-card-head">
        <h2 id={id} tabIndex={-1} className="outline-0">{title}</h2>
        {action}
        {note && <p>{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** The page's main column, with a quieter one beside it on wide screens. */
export const Split = ({ aside, children }: { aside: ReactNode; children: ReactNode }) => (
  <div className="grid items-start gap-9 min-[1180px]:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)] min-[1180px]:gap-11">
    <div className="grid min-w-0 gap-8">{children}</div>
    <aside className="grid min-w-0 gap-8">{aside}</aside>
  </div>
);

export function Pager({ page, totalPages, onPage, label }: { page: number; totalPages: number; onPage: (page: number) => void; label: string }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={label} className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-[15px] text-(--soft)">Page {page} of {totalPages}</p>
      <div className="flex gap-2">
        <Btn small kind="soft" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Btn>
        <Btn small kind="soft" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Btn>
      </div>
    </nav>
  );
}

/** A filter with too many choices for a row of pills. */
export const PillSelect = ({ label, children, ...rest }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <span className="relative inline-flex">
    <select aria-label={label} className="k-pill max-w-full appearance-none pr-11 pointer-coarse:text-base!" {...rest}>{children}</select>
    <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-(--soft)" />
  </span>
);

const stepButton = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-transform active:scale-[.94] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-(--ink) [@media(hover:hover)]:hover:bg-(--raise)";

/** Moves through days, weeks or months. The label says where you are. */
export const Stepper = ({ children, back, on, backLabel, onLabel, disabled }: { children: ReactNode; back: () => void; on: () => void; backLabel: string; onLabel: string; disabled?: boolean }) => (
  <div className="flex items-center gap-1">
    <button type="button" aria-label={backLabel} disabled={disabled} onClick={back} className={stepButton}><ChevronLeft aria-hidden className="size-5" /></button>
    <p aria-live="polite" className="text-center text-[15px] font-semibold tabular-nums">{children}</p>
    <button type="button" aria-label={onLabel} disabled={disabled} onClick={on} className={stepButton}><ChevronRight aria-hidden className="size-5" /></button>
  </div>
);

/** What went wrong with the last save, beside the button that failed. */
export const Failed = ({ error, fallback }: { error: unknown; fallback: string }) =>
  error ? <p role="alert" className="text-[15px] leading-relaxed text-(--bad)">{errorMessage(error, fallback)}</p> : null;

export const Tick = ({ label, note, className = "", ...rest }: { label: ReactNode; note?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className={`flex min-h-11 cursor-pointer items-center gap-3 text-base has-disabled:cursor-not-allowed has-disabled:opacity-60 ${className}`}>
    <input type="checkbox" className="size-5 shrink-0 accent-(--blue)" {...rest} />
    <span>{label}{note && <small className="block text-sm text-(--soft)">{note}</small>}</span>
  </label>
);

/** "Sample Bank · Marbella Group Ltd · ending 0000 · NGN" → "Sample Bank, ending 0000" */
export function bankOf(destination: string) {
  const parts = destination.split(" · ");
  return [parts[0], parts.find((p) => p.startsWith("ending"))].filter(Boolean).join(", ");
}
