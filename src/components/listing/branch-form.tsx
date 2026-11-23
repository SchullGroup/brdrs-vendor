"use client";

import { useState } from "react";
import {
  countries,
  useVendorStore,
  verificationStatus,
  weekdays,
  type Branch,
  type BranchInput,
} from "@/store/vendor-store";
import {
  fromHoursDraft,
  HoursEditor,
  toHoursDraft,
  validateHours,
  type HoursDraft,
  type HoursErrors,
} from "./hours-editor";
import { control, Field, inputClass, Select } from "./form-controls";

type Values = {
  name: string;
  street: string;
  city: string;
  country: string;
  capacity: string;
  managerId: string; // "" = not assigned
};

type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!v.name.trim()) errors.name = "Enter a branch name.";
  if (!v.street.trim()) errors.street = "Enter the street address.";
  if (!v.city.trim()) errors.city = "Enter the city.";
  if (!/^\d+$/.test(v.capacity) || Number(v.capacity) < 1) errors.capacity = "Enter at least 1 guest.";
  return errors;
}

// A new branch starts open 11:00–22:00 every day, for the vendor to adjust.
const newBranchHours = toHoursDraft(
  Object.fromEntries(weekdays.map((d) => [d, { opensAt: "11:00", closesAt: "22:00" }])) as Branch["hours"],
);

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
    street: branch?.address.street ?? "",
    city: branch?.address.city ?? "",
    country: branch?.address.country ?? countries[0],
    capacity: branch ? String(branch.capacityPerSlot) : "",
    managerId: branch?.managerId ?? "",
  }));
  const [hours, setHours] = useState<HoursDraft>(() => (branch ? toHoursDraft(branch.hours) : newBranchHours));
  const [errors, setErrors] = useState<Errors>({});
  const [hoursErrors, setHoursErrors] = useState<HoursErrors>({});

  const managers = staff.filter((m) => m.role === "manager" && m.status === "active");
  // A new branch has no documents yet, so it needs verification too.
  const needsVerification =
    !branch || verificationStatus(documents.filter((d) => d.branchId === branch.id)) !== "approved";

  const set = (key: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = validate(values);
    const foundHours = validateHours(hours);
    setErrors(found);
    setHoursErrors(foundHours);
    if (Object.keys(found).length > 0 || Object.keys(foundHours).length > 0) return;

    const input: BranchInput = {
      name: values.name.trim(),
      address: { street: values.street.trim(), city: values.city.trim(), country: values.country },
      hours: fromHoursDraft(hours),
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

        <Field id="branch-street" label="Street address" error={errors.street}>
          <input
            {...control("branch-street", errors.street)}
            className={inputClass}
            value={values.street}
            onChange={set("street")}
          />
        </Field>

        <div className="grid grid-cols-2 gap-5">
          <Field id="branch-city" label="City" error={errors.city}>
            <input {...control("branch-city", errors.city)} className={inputClass} value={values.city} onChange={set("city")} />
          </Field>
          <Field id="branch-country" label="Country">
            <Select id="branch-country" value={values.country} onChange={set("country")}>
              {countries.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div>
          <p id="branch-hours-label" className="mb-2 text-sm font-medium">
            Opening hours
          </p>
          <HoursEditor id="branch-hours" labelledBy="branch-hours-label" value={hours} errors={hoursErrors} onChange={setHours} />
        </div>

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
          <Select id="branch-manager" value={values.managerId} onChange={set("managerId")}>
            <option value="">Not assigned</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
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
