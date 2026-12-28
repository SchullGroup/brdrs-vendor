"use client";

import { Btn, Status, Table, type Tone } from "@/kit/kit";
import type { Branch, BranchStatus } from "@/lib/api/branches";

const status: Record<BranchStatus, { name: string; tone: Tone }> = {
  LIVE: { name: "Live", tone: "good" },
  DRAFT: { name: "Draft", tone: "warn" },
  PAUSED: { name: "Offline", tone: "plain" },
};

export const BranchesTable = ({ branches, onEdit }: { branches: Branch[]; onEdit: (branch: Branch) => void }) => (
  <div className="k-card flush">
    <Table
      label="Your locations"
      rows={branches}
      keyOf={(b) => b.id}
      columns={[
        { head: "Location", cell: (b) => <><b>{b.name}{b.isMain && branches.length > 1 && <span className="font-normal text-(--soft)">, your main one</span>}</b><small>{[b.streetAddress, b.city, b.country].filter(Boolean).join(", ") || "No address yet"}</small></> },
        { head: "Run by", cell: (b) => b.manager?.name ?? <span className="text-(--soft)">Nobody yet</span> },
        { head: "Status", cell: (b) => <div><Status tone={status[b.status].tone}>{status[b.status].name}</Status>{b.verificationStatus !== "APPROVED" && <small>Documents not approved yet</small>}</div> },
        { head: "", end: true, cell: (b) => <Btn small kind="soft" onClick={() => onEdit(b)}>Change<span className="sr-only"> {b.name}</span></Btn> },
      ]}
    />
  </div>
);
