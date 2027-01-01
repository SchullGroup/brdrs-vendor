"use client";

import { Failed } from "@/components/parts";
import { Btn, Confirm } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useDeleteBranch, usePublishBranch, useUnpublishBranch, type Branch } from "@/lib/api/branches";
import { useCan } from "@/lib/api/me";
import { LIVE } from "@/lib/live";

export type BranchQuestion = { branch: Branch; about: "offline" | "delete" };

/**
 * Under the location's form: take a live one offline, publish a paused one again, or delete a
 * draft. The backend refuses a draft with bookings, and never deletes the main location.
 */
export function BranchStatusActions({ branch, onAsk }: { branch: Branch; onAsk: (question: BranchQuestion) => void }) {
  const can = useCan();
  const publish = usePublishBranch();

  if (branch.status === "LIVE") {
    return (
      <Part text={LIVE ? "It’s on your page, so guests can find it." : "Guests can find and book this place."}>
        <Btn kind="ghost" onClick={() => onAsk({ branch, about: "offline" })}>Take it offline</Btn>
      </Part>
    );
  }
  if (branch.status === "PAUSED") {
    return (
      <Part text={LIVE ? "It’s offline, so it isn’t on your page. Its listings are still on sale unless you pause them." : "It’s offline, so guests can’t find or book it."}>
        <Btn kind="soft" busy={publish.isPending} onClick={() => publish.mutate(branch.id, { onSuccess: () => toast(`${branch.name} is live again`) })}>Put it back online</Btn>
        <Failed error={publish.error} fallback="We couldn’t put it back online. Try again." />
      </Part>
    );
  }
  if (branch.isMain || !can("LISTING", "FULL")) return null;
  return (
    <Part text="It’s a draft, so you can still delete it.">
      <Btn kind="ghost" onClick={() => onAsk({ branch, about: "delete" })}>Delete this location</Btn>
    </Part>
  );
}

const Part = ({ text, children }: { text: string; children: React.ReactNode }) => (
  <div className="mt-8 grid justify-items-start gap-4 border-t border-(--line) pt-6">
    <p className="leading-relaxed text-(--soft)">{text}</p>
    {children}
  </div>
);

export function BranchConfirm({ question, onClose }: { question: BranchQuestion | null; onClose: () => void }) {
  const unpublish = useUnpublishBranch();
  const remove = useDeleteBranch();
  const deleting = question?.about === "delete";
  const name = question?.branch.name ?? "";
  const action = deleting ? remove : unpublish;

  function close() {
    unpublish.reset();
    remove.reset();
    onClose();
  }
  return (
    <Confirm
      open={!!question}
      onClose={close}
      danger
      title={deleting ? `Delete ${name}?` : `Take ${name} offline?`}
      action={deleting ? "Delete location" : "Take it offline"}
      busy={action.isPending}
      onConfirm={() =>
        question &&
        action.mutate(question.branch.id, {
          onSuccess: () => {
            toast(deleting ? `${name} deleted` : `${name} is offline`);
            close();
          },
        })
      }
    >
      <p>{deleting ? "Its hours, documents and settings go too. You can’t undo this." : LIVE ? "It leaves your page until you put it back. To stop new bookings there, pause its listings too. Bookings you already have stay as they are." : "Guests can’t find or book it until you put it back. Bookings you already have stay as they are."}</p>
      <div className="mt-3 empty:hidden"><Failed error={action.error} fallback="We couldn’t change this location. Try again." /></div>
    </Confirm>
  );
}
