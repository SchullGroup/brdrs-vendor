"use client";

import { useId, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { ApiError, errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import { usePolicies, useSavePolicies, type Channel, type Policies, type PoliciesInput } from "@/lib/api/policies";
import { zoneLabel } from "./status";

const card = "rounded-lg border border-line bg-white p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;
const checkboxClass = "size-4 shrink-0 accent-brand";

const hours = (n: number) => (n === 0 ? "Up to arrival" : `${n} ${n === 1 ? "hour" : "hours"} before arrival`);
const charge = (percent: number, of: string) => (percent === 0 ? "No charge" : `${percent}% of ${of}`);
// The backend's choices, plus the saved value if it isn't one of them.
const choices = (options: number[], current: number) => [...new Set([...options, current])].sort((a, b) => a - b);

// The customer-facing wording for the settings. Kept in step with them until the vendor edits it.
function policyText(p: PoliciesInput) {
  const late = p.lateCancellationChargePct;
  const noShow = p.noShowChargePct;
  const later =
    late === noShow
      ? noShow === 0
        ? "Later cancellations and no-shows are free of charge."
        : `Later cancellations or a no-show incur ${noShow}% of the booking value.`
      : [
          late === 0 ? "Later cancellations are free of charge." : `Later cancellations incur ${late}% of the booking value.`,
          noShow === 0 ? "No-shows are free of charge." : `A no-show incurs ${noShow}% of the booking value.`,
        ].join(" ");
  return `Cancel free of charge up to ${p.freeCancellationHours} hours before your reservation. ${later} We'll hold your table for ${p.noShowGraceMinutes} minutes.`;
}

function toInput({ cancellation, group, confirmation, reminders }: Policies): PoliciesInput {
  const { suggestedPolicyText: _suggested, ...rest } = cancellation;
  void _suggested;
  const values = {
    ...rest,
    groupFreeCancellationHours: group.groupFreeCancellationHours,
    groupLateCancellationChargePct: group.groupLateCancellationChargePct,
    ...confirmation,
    ...reminders,
  };
  // No wording saved yet: start from the wording for the settings.
  return { ...values, customerPolicyText: values.customerPolicyText ?? policyText(values) };
}

export function Policies() {
  const policies = usePolicies();
  const save = useSavePolicies();
  // Bumped on Save, so the form remounts with the saved values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Booking Policies &amp; Messages</h1>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            form="policies-form"
            disabled={!policies.data || save.isPending}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save settings"}
          </button>
          {/* After the button in the DOM, so while empty its gap doesn't indent the button on phones. */}
          <p role="status" className="text-sm text-success sm:order-first">
            {saved && "Settings saved"}
          </p>
        </div>
      </div>

      {policies.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(policies.error, "We couldn't load your booking policies.")}</p>
          <button type="button" onClick={() => policies.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !policies.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading booking policies…
        </p>
      ) : (
        <PoliciesForm
          key={resets}
          policies={policies.data}
          onEdit={() => setSaved(false)}
          onSubmit={async (input) => {
            setSaved(false);
            await save.mutateAsync(input); // the form shows a failure
            setResets((n) => n + 1);
            setSaved(true);
          }}
        />
      )}
    </>
  );
}

type ErrorKey = "customerPolicyText" | "confirmationChannels" | "confirmationMessage" | "reminderChannels" | "reminderMessage";
type Errors = Partial<Record<ErrorKey | "form", string>>;

// Field ids, so focus can move to the first error.
const errorKeys: ErrorKey[] = [
  "customerPolicyText",
  "confirmationChannels",
  "confirmationMessage",
  "reminderChannels",
  "reminderMessage",
];

function validate(v: PoliciesInput): Errors {
  const errors: Errors = {};
  if (!v.customerPolicyText?.trim()) errors.customerPolicyText = "Enter the policy guests see.";
  if (v.confirmationEnabled && v.confirmationChannels.length === 0)
    errors.confirmationChannels = "Choose at least one way to send it.";
  if (v.confirmationEnabled && !v.confirmationMessage.trim()) errors.confirmationMessage = "Enter the confirmation message.";
  if (v.reminderEnabled && v.reminderChannels.length === 0) errors.reminderChannels = "Choose at least one way to send it.";
  if (v.reminderEnabled && !v.reminderMessage.trim()) errors.reminderMessage = "Enter the reminder message.";
  return errors;
}

// The backend's validation errors, on the fields they're about.
function serverErrors(error: unknown): Errors {
  const found: Errors = {};
  if (error instanceof ApiError) {
    for (const { path, message } of error.fieldErrors) {
      const key = errorKeys.find((k) => k === path);
      if (key && !found[key]) found[key] = message;
    }
  }
  if (Object.keys(found).length === 0) found.form = errorMessage(error, "We couldn't save your settings. Try again.");
  return found;
}

const toggle = (list: Channel[], channel: Channel, on: boolean) =>
  on ? [...new Set([...list, channel])] : list.filter((c) => c !== channel);

function PoliciesForm({
  policies,
  onEdit,
  onSubmit,
}: {
  policies: Policies;
  onEdit: () => void;
  onSubmit: (input: PoliciesInput) => Promise<void>;
}) {
  const me = useMe();
  const { options } = policies;
  const [values, setValues] = useState(() => toInput(policies));
  // Wording that still matches its settings follows them as they change.
  const [policyEdited, setPolicyEdited] = useState(() => values.customerPolicyText !== policyText(values));
  const [errors, setErrors] = useState<Errors>({});

  function change(patch: Partial<PoliciesInput>) {
    setValues((v) => {
      const next = { ...v, ...patch };
      return policyEdited || "customerPolicyText" in patch ? next : { ...next, customerPolicyText: policyText(next) };
    });
    onEdit();
  }

  function showErrors(form: HTMLFormElement, found: Errors) {
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found = validate(values);
    if (Object.keys(found).length > 0) return showErrors(form, found);
    setErrors({});
    try {
      await onSubmit({ ...values, customerPolicyText: values.customerPolicyText?.trim() ?? null });
    } catch (error) {
      showErrors(form, serverErrors(error));
    }
  }

  const v = values;

  return (
    <form id="policies-form" noValidate onSubmit={handleSubmit} className="mt-6">
      {errors.form && (
        <p role="alert" className="mb-5 text-sm text-red-600">
          {errors.form}
        </p>
      )}
      {/* Two columns from xl: the message boxes need the width below that. */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Cancellation &amp; no-show</h2>
            <div className="mt-5 flex flex-col gap-5">
              <Field id="free-cancellation" label="Free cancellation deadline">
                <Select
                  id="free-cancellation"
                  value={v.freeCancellationHours}
                  onChange={(e) => change({ freeCancellationHours: Number(e.target.value) })}
                >
                  {choices(options.cancellationHours, v.freeCancellationHours).map((n) => (
                    <option key={n} value={n}>
                      {hours(n)}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="late-charge" label="Late cancellation charge">
                  <Select
                    id="late-charge"
                    value={v.lateCancellationChargePct}
                    onChange={(e) => change({ lateCancellationChargePct: Number(e.target.value) })}
                  >
                    {choices(options.chargePercents, v.lateCancellationChargePct).map((n) => (
                      <option key={n} value={n}>
                        {charge(n, "booking value")}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field id="no-show-charge" label="No-show charge">
                  <Select
                    id="no-show-charge"
                    value={v.noShowChargePct}
                    onChange={(e) => change({ noShowChargePct: Number(e.target.value) })}
                  >
                    {choices(options.chargePercents, v.noShowChargePct).map((n) => (
                      <option key={n} value={n}>
                        {charge(n, "booking value")}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field id="grace-period" label="No-show grace period">
                <Select
                  id="grace-period"
                  value={v.noShowGraceMinutes}
                  onChange={(e) => change({ noShowGraceMinutes: Number(e.target.value) })}
                >
                  {choices(options.graceMinutes, v.noShowGraceMinutes).map((n) => (
                    <option key={n} value={n}>
                      {n} minutes
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="customerPolicyText" label="Customer-facing policy" error={errors.customerPolicyText}>
                <textarea
                  {...control("customerPolicyText", errors.customerPolicyText)}
                  rows={4}
                  maxLength={1500}
                  className={textareaClass}
                  value={v.customerPolicyText ?? ""}
                  onChange={(e) => {
                    setPolicyEdited(true);
                    change({ customerPolicyText: e.target.value });
                  }}
                />
              </Field>
              <label className="flex items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  className={checkboxClass}
                  checked={v.showPolicyBeforeBooking}
                  onChange={(e) => change({ showPolicyBeforeBooking: e.target.checked })}
                />
                Show policy before the customer books
              </label>
            </div>
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold">Group bookings</h2>
            <div className="mt-5 flex flex-col gap-5">
              <Field id="group-free-cancellation" label="Free cancellation deadline">
                <Select
                  id="group-free-cancellation"
                  value={v.groupFreeCancellationHours}
                  onChange={(e) => change({ groupFreeCancellationHours: Number(e.target.value) })}
                >
                  {choices(options.cancellationHours, v.groupFreeCancellationHours).map((n) => (
                    <option key={n} value={n}>
                      {hours(n)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="group-late-charge" label="Late cancellation charge">
                <Select
                  id="group-late-charge"
                  value={v.groupLateCancellationChargePct}
                  onChange={(e) => change({ groupLateCancellationChargePct: Number(e.target.value) })}
                >
                  {choices(options.chargePercents, v.groupLateCancellationChargePct).map((n) => (
                    <option key={n} value={n}>
                      {charge(n, "group booking value")}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <p className="mt-5 text-sm text-muted">
              Applies to parties of {policies.group.groupMinPartySize} or more guests.
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Automated confirmation</h2>
            <Toggle
              label="Send when a booking is accepted"
              checked={v.confirmationEnabled}
              onChange={(confirmationEnabled) => change({ confirmationEnabled })}
            />
            <fieldset disabled={!v.confirmationEnabled} className="mt-5 flex flex-col gap-5 disabled:opacity-60">
              {/* The design offers email and in-app; an SMS channel saved elsewhere is kept. */}
              <Channels
                id="confirmationChannels"
                legend="Send confirmation by"
                error={errors.confirmationChannels}
                selected={v.confirmationChannels}
                channels={["EMAIL", "IN_APP"]}
                onChange={(channel, on) => change({ confirmationChannels: toggle(v.confirmationChannels, channel, on) })}
              />
              <Field id="confirmationMessage" label="Confirmation message" error={errors.confirmationMessage}>
                <textarea
                  {...control("confirmationMessage", errors.confirmationMessage)}
                  rows={4}
                  maxLength={1000}
                  className={textareaClass}
                  value={v.confirmationMessage}
                  onChange={(e) => change({ confirmationMessage: e.target.value })}
                />
              </Field>
            </fieldset>
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold">Customer reminders</h2>
            <Toggle
              label="Send before arrival"
              checked={v.reminderEnabled}
              onChange={(reminderEnabled) => change({ reminderEnabled })}
            />
            <fieldset disabled={!v.reminderEnabled} className="mt-5 flex flex-col gap-5 disabled:opacity-60">
              <Field id="reminder-timing" label="Reminder timing">
                <Select
                  id="reminder-timing"
                  value={v.reminderHoursBefore}
                  onChange={(e) => change({ reminderHoursBefore: Number(e.target.value) })}
                >
                  {choices(options.reminderHours, v.reminderHoursBefore).map((n) => (
                    <option key={n} value={n}>
                      {hours(n)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Channels
                id="reminderChannels"
                legend="Send reminder by"
                error={errors.reminderChannels}
                selected={v.reminderChannels}
                channels={["EMAIL", "IN_APP", "SMS"]}
                onChange={(channel, on) => change({ reminderChannels: toggle(v.reminderChannels, channel, on) })}
              />
              <Field id="reminderMessage" label="Reminder message" error={errors.reminderMessage}>
                <textarea
                  {...control("reminderMessage", errors.reminderMessage)}
                  rows={4}
                  maxLength={1000}
                  className={textareaClass}
                  value={v.reminderMessage}
                  onChange={(e) => change({ reminderMessage: e.target.value })}
                />
              </Field>
            </fieldset>
            <p className="mt-5 text-sm text-muted">
              Messages can use {options.placeholders.join(", ")}. They use the guest&apos;s local time; reservations
              are shown in {zoneLabel(me.vendor.timezone)}.
            </p>
          </section>
        </div>
      </div>
    </form>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <div className="mt-5 flex items-center justify-between gap-4">
      <span id={id} className="text-[15px] font-medium">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? "bg-brand" : "bg-line"}`}
      >
        <span
          aria-hidden
          className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-4" : ""
          }`}
        />
      </button>
    </div>
  );
}

const channelLabel: Record<Channel, string> = { EMAIL: "Email", IN_APP: "In-app", SMS: "SMS" };

function Channels({
  id,
  legend,
  error,
  selected,
  channels,
  onChange,
}: {
  id: string;
  legend: string;
  error?: string;
  selected: Channel[];
  channels: Channel[];
  onChange: (channel: Channel, on: boolean) => void;
}) {
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {channels.map((channel, i) => (
          <label key={channel} className="flex items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              className={checkboxClass}
              // The first box takes focus when no channel is chosen.
              aria-invalid={error && i === 0 ? true : undefined}
              checked={selected.includes(channel)}
              onChange={(e) => onChange(channel, e.target.checked)}
            />
            {channelLabel[channel]}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
