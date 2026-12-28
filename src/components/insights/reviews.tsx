"use client";

// Not shown: /insights/reviews sends people to /reputation, which still runs on samples. This holds the working
// calls. TODO(backend): use them there, then delete this file.

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { errorMessage } from "@/lib/api/client";
import {
  useDeleteReviewResponse,
  useRespondToReview,
  useReviews,
  type Review,
  type ReviewFilter,
  type ReviewList,
} from "@/lib/api/insights";
import { useCan, useMe } from "@/lib/api/me";
import { ViewOnlyNote } from "@/components/shell/access";
import { formatDate } from "@/lib/format";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const dangerClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";
const primaryClass =
  "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60";
const pagerButton =
  "rounded-md border border-line px-4 py-2 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;

const filters: { value: ReviewFilter; label: string }[] = [
  { value: "all", label: "All reviews" },
  { value: "needs-response", label: "Needs response" },
  { value: "replied", label: "Replied" },
];
const stars = [5, 4, 3, 2, 1] as const;
const pageSize = 10;

export function Reviews() {
  const vendorName = useMe().vendor.name;
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [rating, setRating] = useState<number | undefined>(undefined); // undefined = all ratings
  // Back to page 1 whenever the filters change.
  const filterKey = `${filter}-${rating}`;
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;
  const list = useReviews({ filter, rating, page, limit: pageSize });
  const data = list.data;

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Reviews</h1>
        {data && data.summary.count > 0 && (
          <div className="w-44">
            <Select
              aria-label="Rating"
              value={rating ?? "all"}
              onChange={(e) => setRating(e.target.value === "all" ? undefined : Number(e.target.value))}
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

      <ViewOnlyNote area="LISTING" min="EDIT" className="mt-4" />
      {list.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(list.error, "We couldn't load your reviews.")}</p>
          <button type="button" onClick={() => list.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading reviews…
        </p>
      ) : data.summary.count === 0 ? (
        <p className={`mt-6 text-[15px] text-muted ${card}`}>
          No reviews yet. Guests can review {vendorName} after their visit.
        </p>
      ) : (
        // Two columns from lg: below that the summary cards sit above the reviews.
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[300px_1fr]">
          <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-1">
            <RatingSummary summary={data.summary} />
            <section className={card}>
              <h2 className="text-lg font-semibold">Response status</h2>
              <p className="mt-5 text-[15px]">Awaiting reply: {data.responseStatus.awaitingReply}</p>
              <p className="mt-4 text-[15px]">Replied: {data.responseStatus.replied}</p>
            </section>
          </div>

          <div className="min-w-0">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-2.5">
              {filters.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`rounded-md border px-4 py-2.5 text-[15px] ${
                    filter === f.value ? "border-brand bg-brand-soft font-medium text-brand" : "border-line bg-white hover:bg-subtle"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {data.reviews.length === 0 ? (
              <p className={`mt-5 text-[15px] text-muted ${card}`}>No reviews match these filters.</p>
            ) : (
              <ul className="mt-5 flex flex-col gap-5">
                {data.reviews.map((r) => (
                  <li key={r.id}>
                    <ReviewCard review={r} />
                  </li>
                ))}
              </ul>
            )}

            {data.pagination.totalPages > 1 && (
              <nav aria-label="Review pages" className="mt-5 flex items-center justify-end gap-3">
                <p className="text-[15px] text-muted">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </p>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPaging({ key: filterKey, page: page - 1 })}
                  className={pagerButton}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPaging({ key: filterKey, page: page + 1 })}
                  className={pagerButton}
                >
                  Next
                </button>
              </nav>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function RatingSummary({ summary }: { summary: ReviewList["summary"] }) {
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Customer rating</h2>
      <p className="mt-5 text-[44px] leading-none font-semibold">
        {summary.average?.toFixed(1) ?? "—"}
        <span className="ml-4">/ 5</span>
      </p>
      <p className="mt-5 text-[15px] text-muted">
        {summary.count} {summary.count === 1 ? "review" : "reviews"} · {summary.label}
      </p>
      <ul className="mt-5 flex flex-col gap-4">
        {stars.map((n) => {
          const count = summary.distribution[n];
          return (
            <li key={n} className="flex items-center gap-3 text-[13px] text-muted">
              <span aria-hidden className="w-6 shrink-0">
                {n} ★
              </span>
              <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                {/* A sliver for zero, as in the design, so the track still reads as a bar. */}
                <span
                  className="block h-full rounded-full bg-brand"
                  style={{ width: count ? `${(count / summary.count) * 100}%` : "2px" }}
                />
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

function ReviewCard({ review }: { review: Review }) {
  const canRespond = useCan()("LISTING", "EDIT");
  const respond = useRespondToReview();
  const remove = useDeleteReviewResponse();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [posted, setPosted] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const id = `response-${review.id}`;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (draft.trim().length < 2) return setError("Write a response before posting it.");
    respond.mutate(
      { id: review.id, response: draft.trim() },
      {
        // Runs once the list has the response, so focus can move to its Edit response button.
        onSuccess: () => {
          flushSync(() => {
            setEditing(false);
            setPosted(true);
          });
          editButton.current?.focus();
        },
      },
    );
  }

  function cancel() {
    flushSync(() => {
      setEditing(false);
      setError("");
      respond.reset();
    });
    editButton.current?.focus();
  }

  return (
    <article className={card}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">{review.authorName}</h2>
        <p className="text-[15px] font-medium text-brand">
          <span className="sr-only">Rated </span>
          {review.rating} / 5 · {formatDate(review.createdAt)}
        </p>
      </div>
      {!review.response && <p className="mt-4 text-sm text-warning">Needs response</p>}
      <p className="mt-4 text-[15px] leading-relaxed">{review.comment}</p>

      {review.response && !editing ? (
        <>
          <div className="mt-5 rounded-md bg-subtle p-4">
            <p className="text-sm font-medium">
              {review.response.respondedBy}
              {review.response.respondedAt && ` · Replied ${formatDate(review.response.respondedAt)}`}
              {review.response.editedAt && " · Edited"}
            </p>
            <p className="mt-2.5 text-sm leading-relaxed whitespace-pre-line">{review.response.text}</p>
          </div>
          {canRespond && confirmingDelete ? (
            <div role="alertdialog" aria-labelledby={`${id}-delete`} className="mt-5 rounded-md border border-line p-4">
              <p id={`${id}-delete`} className="text-[15px] font-medium">
                Delete your response to {review.authorName}?
              </p>
              <p className="mt-1 text-sm text-muted">It comes off your listing, and the review needs a response again.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" autoFocus onClick={() => setConfirmingDelete(false)} className={buttonClass}>
                  Keep response
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() =>
                    remove.mutate(review.id, {
                      onSuccess: () => {
                        setConfirmingDelete(false);
                        setPosted(false);
                      },
                    })
                  }
                  className={dangerClass}
                >
                  {remove.isPending ? "Deleting…" : "Delete response"}
                </button>
              </div>
              {remove.error && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {errorMessage(remove.error, "We couldn't delete your response. Try again.")}
                </p>
              )}
            </div>
          ) : canRespond && (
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
                Edit response<span className="sr-only"> to {review.authorName}</span>
              </button>
              <button type="button" onClick={() => setConfirmingDelete(true)} className={dangerClass}>
                Delete response<span className="sr-only"> to {review.authorName}</span>
              </button>
              <p role="status" className="text-sm text-success">
                {posted && "Response posted"}
              </p>
            </div>
          )}
        </>
      ) : !canRespond ? null : (
        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <Field id={id} label="Your public response" error={error || undefined}>
            <textarea
              {...control(id, error || undefined)}
              rows={3}
              maxLength={1500}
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
          {respond.error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {errorMessage(respond.error, "We couldn't post your response. Try again.")}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            {editing && (
              <button type="button" onClick={cancel} className={buttonClass}>
                Cancel
              </button>
            )}
            <button type="submit" disabled={respond.isPending} className={primaryClass}>
              {respond.isPending ? "Posting…" : editing ? "Save response" : "Post response"}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
