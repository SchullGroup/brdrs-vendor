"use client";

import { useState } from "react";
import { useDeleteBranch, usePublishBranch, useUnpublishBranch, type Branch } from "@/lib/api/branches";
import { errorMessage } from "@/lib/api/client";
import { useCan } from "@/lib/api/me";

const buttonClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60";
const dangerClass =
  "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Under the branch form: take a live branch offline, publish a paused one again, or delete a
 * draft. The backend refuses a draft with bookings, and never deletes the main branch.
 */
export function BranchStatusActions({ branch, onDeleted }: { branch: Branch; onDeleted: () => void }) {
  const can = useCan();
  const unpublish = useUnpublishBranch();
  const publish = usePublishBranch();
  const remove = useDeleteBranch();
  const [confirming, setConfirming] = useState<"offline" | "delete" | null>(null);
  const error = unpublish.error ?? publish.error ?? remove.error;
  const busy = unpublish.isPending || publish.isPending || remove.isPending;
  const canDelete = branch.status === "DRAFT" && !branch.isMain && can("LISTING", "FULL");

  if (branch.status === "DRAFT" && !canDelete) return null;

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="text-sm font-medium">Branch status</h3>

      {confirming === "offline" ? (
        <Confirm
          title={`Take ${branch.name} offline?`}
          body="Guests can't find or book it until you publish it again. Existing bookings stay as they are."
          action={unpublish.isPending ? "Taking offline…" : "Take offline"}
          busy={busy}
          onCancel={() => setConfirming(null)}
          onConfirm={() => unpublish.mutate(branch.id, { onSuccess: () => setConfirming(null) })}
        />
      ) : confirming === "delete" ? (
        <Confirm
          title={`Delete ${branch.name}?`}
          body="Its hours, documents and settings are removed. This can't be undone."
          action={remove.isPending ? "Deleting…" : "Delete branch"}
          busy={busy}
          onCancel={() => setConfirming(null)}
          onConfirm={() => remove.mutate(branch.id, { onSuccess: onDeleted })}
        />
      ) : branch.status === "LIVE" ? (
        <>
          <p className="mt-2 text-sm text-muted">Live: guests can find and book this branch.</p>
          <button type="button" disabled={busy} onClick={() => setConfirming("offline")} className={`mt-3 ${dangerClass}`}>
            Take offline
          </button>
        </>
      ) : branch.status === "PAUSED" ? (
        <>
          <p className="mt-2 text-sm text-muted">Paused: guests can&apos;t find or book this branch.</p>
          <button type="button" disabled={busy} onClick={() => publish.mutate(branch.id)} className={`mt-3 ${buttonClass}`}>
            {publish.isPending ? "Publishing…" : "Publish again"}
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">A draft with no bookings can be deleted.</p>
          <button type="button" disabled={busy} onClick={() => setConfirming("delete")} className={`mt-3 ${dangerClass}`}>
            Delete branch
          </button>
        </>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {errorMessage(error, "We couldn't change this branch. Try again.")}
        </p>
      )}
    </div>
  );
}

function Confirm({
  title,
  body,
  action,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  action: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div role="alertdialog" aria-labelledby="branch-status-title" className="mt-3 rounded-md border border-line p-4">
      <p id="branch-status-title" className="text-[15px] font-medium">
        {title}
      </p>
      <p className="mt-1 text-sm text-muted">{body}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" autoFocus onClick={onCancel} className={buttonClass}>
          Cancel
        </button>
        <button type="button" disabled={busy} onClick={onConfirm} className={dangerClass}>
          {action}
        </button>
      </div>
    </div>
  );
}
