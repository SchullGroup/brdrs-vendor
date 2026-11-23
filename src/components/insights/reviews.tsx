"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { formatDate } from "@/lib/format";
import { averageRating } from "@/lib/reviews";
import { selectCurrentBranch, useVendorStore, type Review } from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const primaryClass = "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

type Filter = "all" | "awaiting" | "replied";
const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All reviews" },
  { value: "awaiting", label: "Needs response" },
  { value: "replied", label: "Replied" },
];
const stars = [5, 4, 3, 2, 1];
const pageSize = 10;

export function Reviews() {
  const branch = useVendorStore(selectCurrentBranch);
  const allReviews = useVendorStore((s) => s.reviews);
  const businessName = useVendorStore((s) => s.business.name);
  const [filter, setFilter] = useState<Filter>("all");
  const [rating, setRating] = useState<number | null>(null); // null = all ratings
  const [shown, setShown] = useState(pageSize);
  // Reviews answered on this visit keep their place until the vendor leaves the page.
  const [answeredHere, setAnsweredHere] = useState<string[]>([]);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state), so start fresh on return.
  useLayoutEffect(() => () => setAnsweredHere([]), []);

  if (!branch) return null;

  const reviews = allReviews.filter((r) => r.branchId === branch.id);
  const awaiting = (r: Review) => !r.response || answeredHere.includes(r.id);
  // Awaiting reply first, then newest first.
  const sorted = [...reviews].sort(
    (a, b) => Number(awaiting(b)) - Number(awaiting(a)) || b.postedAt.localeCompare(a.postedAt),
  );
  const matching = sorted.filter(
    (r) =>
      (filter === "all" || (filter === "awaiting" ? awaiting(r) : !!r.response)) && (rating === null || r.rating === rating),
  );
  const awaitingCount = reviews.filter((r) => !r.response).length;

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Reviews</h1>
        {reviews.length > 0 && (
          <div className="w-44">
            <Select
              aria-label="Rating"
              value={rating ?? "all"}
              onChange={(e) => {
                setRating(e.target.value === "all" ? null : Number(e.target.value));
                setShown(pageSize);
              }}
            >
              <option value="all">Rating: All</option>
              {stars.map((n) => (
                <option key={n} value={n}>
                  Rating: {n} {n === 1 ? "star" : "stars"}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {reviews.length === 0 ? (
        <p className={`mt-6 text-[15px] text-muted ${card}`}>
          No reviews yet. Guests can review {branch.name} after their visit.
        </p>
      ) : (
        // Two columns from lg: below that the summary cards sit above the reviews.
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[300px_1fr]">
          <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-1">
            <RatingSummary reviews={reviews} />
            <section className={card}>
              <h2 className="text-lg font-semibold">Response status</h2>
              <p className="mt-5 text-[15px]">Awaiting reply: {awaitingCount}</p>
              <p className="mt-4 text-[15px]">Replied: {reviews.length - awaitingCount}</p>
            </section>
          </div>

          <div className="min-w-0">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-2.5">
              {filters.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => {
                    setFilter(f.value);
                    setShown(pageSize);
                  }}
                  className={`rounded-md border px-4 py-2.5 text-[15px] ${
                    filter === f.value ? "border-brand bg-brand-soft font-medium text-brand" : "border-line bg-white hover:bg-subtle"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {matching.length === 0 ? (
              <p className={`mt-5 text-[15px] text-muted ${card}`}>No reviews match these filters.</p>
            ) : (
              <ul className="mt-5 flex flex-col gap-5">
                {matching.slice(0, shown).map((r) => (
                  <li key={r.id}>
                    <ReviewCard
                      review={r}
                      businessName={businessName}
                      onAnswered={() => setAnsweredHere((ids) => (ids.includes(r.id) ? ids : [...ids, r.id]))}
                    />
                  </li>
                ))}
              </ul>
            )}

            {matching.length > shown && (
              <button type="button" onClick={() => setShown((n) => n + pageSize)} className={`mt-5 ${buttonClass}`}>
                Show more reviews
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function RatingSummary({ reviews }: { reviews: Review[] }) {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Customer rating</h2>
      <p className="mt-5 text-[44px] leading-none font-semibold">
        {averageRating(reviews).toFixed(1)}
        <span className="ml-4">/ 5</span>
      </p>
      <p className="mt-5 text-[15px] text-muted">
        {reviews.length} {reviews.length === 1 ? "review" : "reviews"} · All time
      </p>
      <ul className="mt-5 flex flex-col gap-4">
        {stars.map((n) => {
          const count = reviews.filter((r) => r.rating === n).length;
          return (
            <li key={n} className="flex items-center gap-3 text-[13px] text-muted">
              <span aria-hidden className="w-6 shrink-0">
                {n} ★
              </span>
              <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                {/* A sliver for zero, as in the design, so the track still reads as a bar. */}
                <span className="block h-full rounded-full bg-brand" style={{ width: count ? `${(count / reviews.length) * 100}%` : "2px" }} />
              </span>
              <span aria-hidden className="w-6 shrink-0 text-right">
                {count}
              </span>
              <span className="sr-only">
                {n} {n === 1 ? "star" : "stars"}: {count}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ReviewCard({ review, businessName, onAnswered }: { review: Review; businessName: string; onAnswered: () => void }) {
  const respondToReview = useVendorStore((s) => s.respondToReview);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [posted, setPosted] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const id = `response-${review.id}`;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return setError("Write a response before posting it.");
    // Render the posted response now, so focus can move to its Edit response button.
    flushSync(() => {
      respondToReview(review.id, draft.trim());
      setEditing(false);
      setPosted(true);
    });
    onAnswered();
    editButton.current?.focus();
  }

  function cancel() {
    flushSync(() => {
      setEditing(false);
      setError("");
    });
    editButton.current?.focus();
  }

  return (
    <article className={card}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">{review.guestName}</h2>
        <p className="text-[15px] font-medium text-brand">
          <span className="sr-only">Rated </span>
          {review.rating} / 5 · {formatDate(review.postedAt)}
        </p>
      </div>
      {!review.response && <p className="mt-4 text-sm text-warning">Needs response</p>}
      <p className="mt-4 text-[15px] leading-relaxed">{review.comment}</p>

      {review.response && !editing ? (
        <>
          <div className="mt-5 rounded-md bg-subtle p-4">
            <p className="text-sm font-medium">
              {businessName} · Replied {formatDate(review.response.respondedAt)}
            </p>
            <p className="mt-2.5 text-sm leading-relaxed whitespace-pre-line">{review.response.text}</p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              ref={editButton}
              type="button"
              onClick={() => {
                setDraft(review.response!.text);
                setPosted(false);
                setEditing(true);
              }}
              className={buttonClass}
            >
              Edit response<span className="sr-only"> to {review.guestName}</span>
            </button>
            <p role="status" className="text-sm text-success">
              {posted && "Response posted"}
            </p>
          </div>
        </>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <Field id={id} label="Your public response" error={error || undefined}>
            <textarea
              {...control(id, error || undefined)}
              rows={3}
              // Only when the vendor chose to edit, so the page doesn't jump to the first unanswered review.
              autoFocus={editing}
              className={textareaClass}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setError("");
              }}
            />
          </Field>
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            {editing && (
              <button type="button" onClick={cancel} className={buttonClass}>
                Cancel
              </button>
            )}
            <button type="submit" className={primaryClass}>
              {editing ? "Save response" : "Post response"}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
