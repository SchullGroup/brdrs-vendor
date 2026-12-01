"use client";

import { useState } from "react";
import { useBranchAccess, useSaveBranch, type Branch, type BranchInput } from "@/lib/api/branches";
import { errorMessage } from "@/lib/api/client";
import { weekdays, type Branch as WeekHours } from "@/store/vendor-store";
import {
  fromHoursDraft,
  HoursEditor,
  toHoursDraft,
  toRows,
  toWeekHours,
  validateHours,
  type HoursDraft,
  type HoursErrors,
} from "./hours-editor";
import { BranchStatusActions } from "./branch-status";
import { control, Field, inputClass, Select } from "./form-controls";

// Only Nigeria until BRDRS lists the countries it operates in. A saved country outside it is kept.
const countries = ["Nigeria"];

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
  if (v.name.trim().length < 2) errors.name = "Enter a branch name.";
  if (!v.street.trim()) errors.street = "Enter the street address.";
  if (!v.city.trim()) errors.city = "Enter the city.";
  if (!/^\d+$/.test(v.capacity) || Number(v.capacity) < 1) errors.capacity = "Enter at least 1 guest.";
  return errors;
}

// A new branch starts open 11:00–22:00 every day, for the vendor to adjust.
const newBranchHours = toHoursDraft(
  Object.fromEntries(weekdays.map((d) => [d, { opensAt: "11:00", closesAt: "22:00" }])) as WeekHours["hours"],
);

export function BranchForm({
  branch,
  onSaved,
  onCancel,
  onDeleted,
}: {
  branch: Branch | null; // null = adding a new branch
  onSaved: (id: string) => void;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const staff = useBranchAccess();
  const save = useSaveBranch();

  const [values, setValues] = useState<Values>(() => ({
    name: branch?.name ?? "",
    street: branch?.streetAddress ?? "",
    city: branch?.city ?? "",
    country: branch?.country ?? countries[0],
    capacity: branch ? String(branch.guestsPerSlot) : "",
    managerId: branch?.managerStaffId ?? "",
  }));
  const [hours, setHours] = useState<HoursDraft>(() =>
    branch ? toHoursDraft(toWeekHours(branch.openingHours)) : newBranchHours,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [hoursErrors, setHoursErrors] = useState<HoursErrors>({});

  // Active managers. The saved manager stays an option if they're no longer one, so saving doesn't drop them.
  const managers = (staff.data ?? []).filter((m) => m.role === "MANAGER").map(({ id, name }) => ({ id, name }));
  const saved = branch?.manager;
  if (saved && !managers.some((m) => m.id === saved.id)) managers.push(saved);
  const countryOptions = countries.includes(values.country) ? countries : [values.country, ...countries];
  // A new branch has no documents yet, so it needs verification too.
  const needsVerification = !branch || branch.verificationStatus !== "APPROVED";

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
      streetAddress: values.street.trim(),
      city: values.city.trim(),
      country: values.country,
      openingHours: toRows(fromHoursDraft(hours)),
      guestsPerSlot: Number(values.capacity),
      managerStaffId: values.managerId || null,
    };
    save.mutate({ id: branch?.id ?? null, input }, { onSuccess: (saved) => onSaved(saved.id) });
  }

  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="text-lg font-semibold">{branch ? `Edit branch · ${branch.name}` : "Add branch"}</h2>

      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="branch-name" label="Branch name" error={errors.name}>
          <input
            {...control("branch-name", errors.name)}
            maxLength={120}
            className={inputClass}
            value={values.name}
            onChange={set("name")}
          />
        </Field>

        <Field id="branch-street" label="Street address" error={errors.street}>
          <input
            {...control("branch-street", errors.street)}
            maxLength={250}
            className={inputClass}
            value={values.street}
            onChange={set("street")}
          />
        </Field>

        <div className="grid grid-cols-2 gap-5">
          <Field id="branch-city" label="City" error={errors.city}>
            <input
              {...control("branch-city", errors.city)}
              maxLength={100}
              className={inputClass}
              value={values.city}
              onChange={set("city")}
            />
          </Field>
          <Field id="branch-country" label="Country">
            <Select id="branch-country" value={values.country} onChange={set("country")}>
              {countryOptions.map((c) => (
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
              max={5000}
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

        {/* The design's "Use the Lagos menu" checkbox goes here. Left out: the backend stores
            useMainOfferings but nothing reads it yet. */}

        {needsVerification && (
          <div>
            <p className="text-sm font-medium text-warning">Verification required</p>
            <p className="mt-3 text-sm text-muted">Upload this branch&apos;s documents before publishing.</p>
          </div>
        )}

        {save.error && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(save.error, "We couldn't save this branch. Try again.")}
          </p>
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
            disabled={save.isPending}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save branch"}
          </button>
        </div>
      </form>

      {branch && <BranchStatusActions branch={branch} onDeleted={onDeleted} />}
    </section>
  );
}
