"use client";

import { useState } from "react";
import { Failed, Group, Loaded } from "@/components/parts";
import { Avatar, Btn, Confirm, Page, Sheet, Status, Table, type Tone } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { useMe } from "@/lib/api/me";
import {
  useDeactivateStaff,
  useReactivateStaff,
  useResendInvite,
  useRolePermissions,
  useStaff,
  type StaffMember,
} from "@/lib/api/staff";
import { InviteForm } from "./invite-form";
import { StaffForm } from "./staff-form";

const statusOf = (m: StaffMember): { name: string; tone: Tone } =>
  m.status === "ACTIVE"
    ? { name: "Active", tone: "good" }
    : m.status === "DEACTIVATED"
      ? { name: "Turned off", tone: "plain" }
      : m.inviteExpired
        ? { name: "Invitation ran out", tone: "bad" }
        : { name: "Invited", tone: "warn" };

export function Staff() {
  const vendorName = useMe().vendor.name;
  const staff = useStaff();
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [leaving, setLeaving] = useState<StaffMember | null>(null);
  const deactivate = useDeactivateStaff();

  return (
    <Page title="Team" intro={`Who can sign in to ${vendorName}, and what they can change.`} actions={<Btn onClick={() => setInviting(true)}>Invite someone</Btn>}>
      <Loaded query={staff} what="your team">
        {(all) => (
          // People who can't sign in any more go last.
          <StaffTable members={[...all].sort((a, b) => Number(a.status === "DEACTIVATED") - Number(b.status === "DEACTIVATED"))} onOpen={setEditing} />
        )}
      </Loaded>
      <RolePermissions />

      <Sheet open={inviting} onClose={() => setInviting(false)} title="Invite someone to your team">
        <InviteForm onDone={() => setInviting(false)} />
      </Sheet>
      <Sheet side open={!!editing} onClose={() => setEditing(null)} title={editing?.name ?? ""}>
        {editing && (
          <StaffForm
            key={editing.id}
            member={editing}
            onDone={() => setEditing(null)}
            onDeactivate={() => {
              setEditing(null);
              setLeaving(editing);
            }}
          />
        )}
      </Sheet>
      <Confirm
        open={!!leaving}
        onClose={() => {
          deactivate.reset();
          setLeaving(null);
        }}
        danger
        title={`Turn off ${leaving?.name.split(" ")[0]}’s access?`}
        action="Turn off access"
        busy={deactivate.isPending}
        onConfirm={() =>
          leaving &&
          deactivate.mutate(leaving.id, {
            onSuccess: () => {
              setLeaving(null);
              toast(`${leaving.name} can’t sign in any more`);
            },
          })
        }
      >
        <p>They’re signed out straight away. You can turn it back on from this page.</p>
        <div className="mt-3 empty:hidden"><Failed error={deactivate.error} fallback="We couldn’t turn off their access. Try again." /></div>
      </Confirm>
    </Page>
  );
}

function StaffTable({ members, onOpen }: { members: StaffMember[]; onOpen: (m: StaffMember) => void }) {
  const resend = useResendInvite();
  const reactivate = useReactivateStaff();
  const [resent, setResent] = useState<string[]>([]);

  const action = (m: StaffMember) => {
    if (m.status === "INVITED") {
      if (resent.includes(m.id)) return <span className="text-(--soft)">Sent again</span>;
      return (
        <Btn
          small
          kind="soft"
          busy={resend.isPending && resend.variables === m.id}
          onClick={() => resend.mutate(m.id, { onSuccess: ({ emailSent }) => emailSent && setResent((ids) => [...ids, m.id]) })}
        >
          Send again<span className="sr-only"> to {m.email}</span>
        </Btn>
      );
    }
    if (m.status === "DEACTIVATED") {
      return (
        <Btn small kind="soft" busy={reactivate.isPending && reactivate.variables === m.id} onClick={() => reactivate.mutate(m.id)}>
          Turn on<span className="sr-only"> access for {m.name}</span>
        </Btn>
      );
    }
    return (
      <Btn small kind="soft" onClick={() => onOpen(m)}>
        {m.role === "OWNER" ? "View" : "Change"}<span className="sr-only"> access for {m.name}</span>
      </Btn>
    );
  };

  return (
    <div>
      <div className="k-card flush">
        <Table
          label="Your team"
          rows={members}
          keyOf={(m) => m.id}
          columns={[
            { head: "Person", cell: (m) => <span className="flex min-w-0 items-center gap-3.5 text-left"><Avatar name={m.name || m.email} /><span className="min-w-0 wrap-anywhere"><b>{m.name || m.email}</b>{m.name && <small>{m.email}</small>}</span></span> },
            { head: "Role", cell: (m) => m.roleLabel },
            { head: "Status", cell: (m) => <Status tone={statusOf(m).tone}>{statusOf(m).name}</Status> },
            { head: "", end: true, cell: action },
          ]}
        />
      </div>
      <div role="status" className="mt-3 empty:hidden">
        {reactivate.error || resend.error ? (
          <Failed error={reactivate.error ?? resend.error} fallback="That didn’t work. Try again." />
        ) : (
          resend.data?.emailSent === false && <p className="text-(--bad)">The invitation is good again, but the email didn’t go out. Try once more.</p>
        )}
      </div>
    </div>
  );
}

function RolePermissions() {
  const matrix = useRolePermissions();
  return (
    <Group title="What each role can do">
      <Loaded query={matrix} what="the roles">
        {({ roles, permissions }) => (
          <div className="k-card flush">
            <Table
              label="What each role can do"
              rows={permissions}
              keyOf={(p) => p.area}
              columns={[
                { head: "Area", cell: (p) => <b>{p.label}</b> },
                ...roles.map(({ role, label }) => ({ head: label, cell: (p: (typeof permissions)[number]) => p.levels[role].label })),
              ]}
            />
          </div>
        )}
      </Loaded>
    </Group>
  );
}
