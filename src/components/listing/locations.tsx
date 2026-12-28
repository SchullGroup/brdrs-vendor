"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { Group, Loaded } from "@/components/parts";
import { Btn, Empty, Page, Sheet } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useBranches, type Branch } from "@/lib/api/branches";
import { useCan } from "@/lib/api/me";
import { BranchAccess } from "./branch-access";
import { BranchForm } from "./branch-form";
import { BranchConfirm, type BranchQuestion } from "./branch-status";
import { BranchesTable } from "./branches-table";

export function Locations() {
  const branches = useBranches();
  const can = useCan();
  const canAdd = can("LISTING", "FULL");
  // "new" = the form is adding a location.
  const [picked, setEditing] = useState<Branch | "new" | null>(null);
  // The latest version, so the form's status is right after putting a place back online.
  const editing = picked && picked !== "new" ? (branches.data?.find((b) => b.id === picked.id) ?? picked) : picked;
  const [question, setQuestion] = useState<BranchQuestion | null>(null);

  return (
    <Page
      title="Locations"
      intro="Each place has its own address, hours, availability and documents."
      actions={
        canAdd ? (
          <Btn onClick={() => setEditing("new")}>Add a location</Btn>
        ) : (
          // Managers can edit locations but not add them; front desk sees the page's view-only note.
          can("LISTING", "EDIT") && <p className="text-[15px] text-(--soft)">Only the owner can add a location.</p>
        )
      }
    >
      <Loaded query={branches} what="your locations">
        {(list) =>
          list.length === 0 ? (
            <Empty title="No locations yet" actions={canAdd && <Btn onClick={() => setEditing("new")}><MapPin aria-hidden />Add a location</Btn>}>Add the first place guests will come to.</Empty>
          ) : (
            <BranchesTable branches={list} onEdit={setEditing} />
          )
        }
      </Loaded>
      <Group title="Who works where" action={can("ACCOUNT") && <Btn small kind="soft" to="/settings">Manage your team</Btn>}>
        <BranchAccess />
      </Group>

      <Sheet side open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Add a location" : (editing?.name ?? "")}>
        {editing && (
          <BranchForm
            key={editing === "new" ? "new" : editing.id}
            branch={editing === "new" ? null : editing}
            onSaved={() => {
              setEditing(null);
              toast("Location saved");
            }}
            onCancel={() => setEditing(null)}
            onAsk={(next) => {
              setEditing(null);
              setQuestion(next);
            }}
          />
        )}
      </Sheet>
      <BranchConfirm question={question} onClose={() => setQuestion(null)} />
    </Page>
  );
}
