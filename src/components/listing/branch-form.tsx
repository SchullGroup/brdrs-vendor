"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  useVendorStore,
  verificationStatus,
  type BranchInput,
  type Weekday,
} from "@/store/vendor-store";

// The design offers day ranges, not free day picking (spec, open question 1).
const dayPresets: { label: string; days: Weekday[] }[] = [
  { label: "Every day", days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] },
  { label: "Monday–Friday", days: ["mon", "tue", "wed", "thu", "fri"] },
  { label: "Monday–Saturday", days: ["mon", "tue", "wed", "thu", "fri", "sat"] },
  { label: "Tuesday–Sunday", days: ["tue", "wed", "thu", "fri", "sat", "sun"] },
];

const presetIndex = (days: Weekday[]) =>
  Math.max(0, dayPresets.findIndex((p) => p.days.join() === days.join()));

const time24 = /^([01]\d|2[0-3]):[0-5]\d$/;

type Values = {
  name: string;
  address: string;
  opensAt: string;
  closesAt: string;
  days: number; // index into dayPresets
  capacity: string;
  managerId: string; // "" = not assigned
};

type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!v.name.trim()) errors.name = "Enter a branch name.";
  if (!v.address.trim()) errors.address = "Enter the branch address.";
  if (!time24.test(v.opensAt)) errors.opensAt = "Use 24-hour time, like 11:00.";
  if (!time24.test(v.closesAt)) errors.closesAt = "Use 24-hour time, like 22:00.";
  if (!/^\d+$/.test(v.capacity) || Number(v.capacity) < 1) errors.capacity = "Enter at least 1 guest.";
  return errors;
}

const inputClass =
  "h-11 w-full rounded-md border border-line bg-white px-3 text-[15px] aria-invalid:border-red-600";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

// Props that connect an input to its label and error message.
const control = (id: string, error?: string) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : undefined,
});

export function BranchForm({
  branchId,
  onSaved,
  onCancel,
}: {
  branchId: string | null; // null = adding a new branch
  onSaved: (id: string) => void;
  onCancel: () => void;
}) {
  const branch = useVendorStore((s) => s.branches.find((b) => b.id === branchId));
  const staff = useVendorStore((s) => s.staff);
  const documents = useVendorStore((s) => s.documents);
  const updateBranch = useVendorStore((s) => s.updateBranch);
  const addBranch = useVendorStore((s) => s.addBranch);

  const [values, setValues] = useState<Values>(() => ({
    name: branch?.name ?? "",
    address: branch?.address ?? "",
    opensAt: branch?.opensAt ?? "",
    closesAt: branch?.closesAt ?? "",
    days: branch ? presetIndex(branch.operatingDays) : 0,
    capacity: branch ? String(branch.capacityPerSlot) : "",
    managerId: branch?.managerId ?? "",
  }));
  const [errors, setErrors] = useState<Errors>({});

  const managers = staff.filter((m) => m.role === "manager" && m.status === "active");
  // A new branch has no documents yet, so it needs verification too.
  const needsVerification =
    !branch || verificationStatus(documents.filter((d) => d.branchId === branch.id)) !== "approved";

  const set = (key: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [key]: key === "days" ? Number(e.target.value) : e.target.value }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const input: BranchInput = {
      name: values.name.trim(),
      address: values.address.trim(),
      opensAt: values.opensAt,
      closesAt: values.closesAt,
      operatingDays: dayPresets[values.days].days,
      capacityPerSlot: Number(values.capacity),
      managerId: values.managerId || null,
    };
    if (branch) {
      updateBranch(branch.id, input);
      onSaved(branch.id);
    } else {
      onSaved(addBranch(input));
    }
  }

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">{branch ? `Edit branch · ${branch.name}` : "Add branch"}</h2>

      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="branch-name" label="Branch name" error={errors.name}>
          <input {...control("branch-name", errors.name)} className={inputClass} value={values.name} onChange={set("name")} />
        </Field>

        <Field id="branch-address" label="Address" error={errors.address}>
          <input
            {...control("branch-address", errors.address)}
            className={inputClass}
            value={values.address}
            onChange={set("address")}
          />
        </Field>

        {/* Text inputs, not type="time": native time pickers show 12-hour time in some locales. */}
        <div className="grid grid-cols-2 gap-5">
          <Field id="branch-opens" label="Opens" error={errors.opensAt}>
            <input
              {...control("branch-opens", errors.opensAt)}
              className={inputClass}
              inputMode="numeric"
              placeholder="HH:MM"
              value={values.opensAt}
              onChange={set("opensAt")}
            />
          </Field>
          <Field id="branch-closes" label="Closes" error={errors.closesAt}>
            <input
              {...control("branch-closes", errors.closesAt)}
              className={inputClass}
              inputMode="numeric"
              placeholder="HH:MM"
              value={values.closesAt}
              onChange={set("closesAt")}
            />
          </Field>
        </div>

        <Field id="branch-days" label="Operating days">
          <div className="relative">
            <select id="branch-days" className={`${inputClass} appearance-none pr-10`} value={values.days} onChange={set("days")}>
              {dayPresets.map((p, i) => (
                <option key={p.label} value={i}>
                  {p.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          </div>
        </Field>

        <Field id="branch-capacity" label="Booking capacity" error={errors.capacity}>
          <div className="relative">
            <input
              {...control("branch-capacity", errors.capacity)}
              className={`${inputClass} pr-32`}
              type="number"
              min={1}
              step={1}
              value={values.capacity}
              onChange={set("capacity")}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[15px] text-muted">
              guests per slot
            </span>
          </div>
        </Field>

        <Field id="branch-manager" label="Branch manager">
          <div className="relative">
            <select
              id="branch-manager"
              className={`${inputClass} appearance-none pr-10`}
              value={values.managerId}
              onChange={set("managerId")}
            >
              <option value="">Not assigned</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          </div>
        </Field>

        {/* The design's "Use the Lagos menu" checkbox goes here. Left out: it assumes the vendor sells food (spec, Decisions). */}

        {needsVerification && (
          <div>
            <p className="text-sm font-medium text-warning">Verification required</p>
            <p className="mt-3 text-sm text-muted">Upload this branch&apos;s documents before publishing.</p>
          </div>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-subtle"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            Save branch
          </button>
        </div>
      </form>
    </section>
  );
}
