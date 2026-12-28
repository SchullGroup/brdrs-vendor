"use client";

import { Loaded } from "@/components/parts";
import { Table } from "@/kit/kit";
import { useBranchAccess } from "@/lib/api/branches";

export function BranchAccess() {
  const staff = useBranchAccess();
  return (
    <Loaded query={staff} what="your team">
      {(members) => (
        <div className="k-card flush">
          <Table
            label="Who works where"
            rows={members}
            keyOf={(m) => m.id}
            empty={<p className="p-6 text-(--soft)">Nobody but you so far.</p>}
            columns={[
              { head: "Person", cell: (m) => <b>{m.name}</b> },
              { head: "Role", cell: (m) => m.roleLabel },
              { head: "Locations", cell: (m) => (m.allBranches ? "All of them" : m.branches.map((b) => b.name).join(", ") || "None") },
            ]}
          />
        </div>
      )}
    </Loaded>
  );
}
