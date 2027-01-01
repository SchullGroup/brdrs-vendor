"use client";

import { useState } from "react";
import { useBranchAccess, useBranches, useSaveBranch, type Branch, type BranchInput } from "@/lib/api/branches";
import { useCountries } from "@/lib/api/listing";
import { Failed } from "@/components/parts";
import { Btn, Notice } from "@/kit/kit";
import { weekdays, type Branch as WeekHours } from "@/store/vendor-store";
import { tooSoon } from "@/lib/tooSoon";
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
import { BranchStatusActions, type BranchQuestion } from "./branch-status";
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
  if (v.name.trim().length < 2) errors.name = "Give it a name.";
  if (!v.street.trim()) errors.street = "Add the street.";
  if (!v.city.trim()) errors.city = "Add the city.";
  if (!/^\d+$/.test(v.capacity) || Number(v.capacity) < 1) errors.capacity = "Use a number, 1 or more.";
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
  onAsk,
}: {
  branch: Branch | null; // null = adding a new branch
  onSaved: (id: string) => void;
  onCancel: () => void;
  onAsk: (question: BranchQuestion) => void;
}) {
  const staff = useBranchAccess();
  const save = useSaveBranch();
  const main = useBranches().data?.find((b) => b.isMain);

  const [values, setValues] = useState<Values>(() => ({
    name: branch?.name ?? "",
    street: branch?.streetAddress ?? "",
    city: branch?.city ?? "",
    country: (branch ?? main)?.country ?? "Nigeria",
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
  const countryOptions = useCountries(values.country);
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
    if (Object.keys(found).length > 0 || Object.keys(foundHours).length > 0 || tooSoon()) return;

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

  const input = (key: "name" | "street" | "city" | "capacity", props: React.ComponentProps<"input">) => (
    <input {...control(`branch-${key}`, errors[key])} className={inputClass} value={values[key]} onChange={set(key)} {...props} />
  );

  return (
    <>
      <form noValidate onSubmit={handleSubmit} className="k-form gap-5">
        {needsVerification && (
          <Notice tone="warn" title="This place needs its own documents" actions={branch && <Btn small kind="white" to="/listing/verification">Add documents</Btn>}>
            It can’t go live until they’re approved.{!branch && " Save it first, then add them."}
          </Notice>
        )}
        <Field id="branch-name" label="Name" error={errors.name} hint="Guests see this, so use the area: Ikoyi, or Lekki Phase 1.">{input("name", { maxLength: 120 })}</Field>
        <Field id="branch-street" label="Street" error={errors.street}>{input("street", { maxLength: 250 })}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="branch-city" label="City" error={errors.city}>{input("city", { maxLength: 100 })}</Field>
          <Field id="branch-country" label="Country">
            <Select id="branch-country" value={values.country} onChange={set("country")}>
              {countryOptions.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="branch-capacity" label="Most guests at one time" error={errors.capacity}>
            {input("capacity", { type: "number", min: 1, max: 5000, step: 1 })}
          </Field>
          <Field id="branch-manager" label="Run by">
            <Select id="branch-manager" value={values.managerId} onChange={set("managerId")}>
              <option value="">Nobody yet</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </Field>
        </div>
        <div className="mt-2">
          <h3 id="branch-hours-label" className="mb-1 text-lg font-bold">Opening hours</h3>
          <HoursEditor id="branch-hours" labelledBy="branch-hours-label" value={hours} errors={hoursErrors} onChange={(h) => { setHours(h); setHoursErrors({}); }} />
        </div>

        {/* The design's "Use the Lagos menu" checkbox goes here. Left out: the backend stores
            useMainOfferings but nothing reads it yet. */}

        <Failed error={save.error} fallback="We couldn’t save this location. Try again." />
        <div className="k-acts">
          <Btn type="submit" busy={save.isPending}>Save location</Btn>
          <Btn kind="soft" onClick={onCancel}>Cancel</Btn>
        </div>
      </form>
      {branch && <BranchStatusActions branch={branch} onAsk={onAsk} />}
    </>
  );
}
