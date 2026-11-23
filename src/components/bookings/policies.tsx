"use client";

import { useId, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { useVendorStore, type BookingPolicy, type GuestMessages } from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-6";
const textareaClass = `${inputClass} h-auto py-2.5 leading-relaxed`;
const checkboxClass = "size-4 shrink-0 accent-brand";

const deadlines = [2, 6, 12, 24, 48, 72];
const charges = [0, 25, 50, 100];
const graceMinutes = [10, 15, 20, 30];
const reminderHours = [2, 6, 12, 24, 48];

const hours = (n: number) => `${n} ${n === 1 ? "hour" : "hours"} before arrival`;
const charge = (percent: number, of: string) => (percent === 0 ? "No charge" : `${percent}% of ${of}`);

// The customer-facing wording for the settings. Kept in step with them until the vendor edits it.
function policyText(p: BookingPolicy) {
  const later =
    p.lateCancellationPercent === p.noShowPercent
      ? p.noShowPercent === 0
        ? "Later cancellations and no-shows are free of charge."
        : `Later cancellations or a no-show incur ${p.noShowPercent}% of the booking value.`
      : [
          p.lateCancellationPercent === 0
            ? "Later cancellations are free of charge."
            : `Later cancellations incur ${p.lateCancellationPercent}% of the booking value.`,
          p.noShowPercent === 0 ? "No-shows are free of charge." : `A no-show incurs ${p.noShowPercent}% of the booking value.`,
        ].join(" ");
  return `Cancel free of charge up to ${p.freeCancellationHours} hours before your reservation. ${later} We'll hold your table for ${p.noShowGraceMinutes} minutes.`;
}

export function Policies() {
  // Bumped on Save, so the form remounts with the stored values.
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
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            Save settings
          </button>
          {/* After the button in the DOM, so while empty its gap doesn't indent the button on phones. */}
          <p role="status" className="text-sm text-success sm:order-first">
            {saved && "Settings saved"}
          </p>
        </div>
      </div>

      <PoliciesForm
        key={resets}
        onEdit={() => setSaved(false)}
        onSaved={() => {
          setResets((n) => n + 1);
          setSaved(true);
        }}
      />
    </>
  );
}

type Errors = Partial<
  Record<"customerPolicy" | "confirmationChannels" | "confirmationMessage" | "reminderChannels" | "reminderMessage", string>
>;

function validate(policy: BookingPolicy, messages: GuestMessages): Errors {
  const errors: Errors = {};
  const { confirmation: c, reminder: r } = messages;
  if (!policy.customerPolicy.trim()) errors.customerPolicy = "Enter the policy guests see.";
  if (c.enabled && !c.email && !c.inApp) errors.confirmationChannels = "Choose at least one way to send it.";
  if (c.enabled && !c.message.trim()) errors.confirmationMessage = "Enter the confirmation message.";
  if (r.enabled && !r.email && !r.inApp && !r.sms) errors.reminderChannels = "Choose at least one way to send it.";
  if (r.enabled && !r.message.trim()) errors.reminderMessage = "Enter the reminder message.";
  return errors;
}

function PoliciesForm({ onEdit, onSaved }: { onEdit: () => void; onSaved: () => void }) {
  const storedPolicy = useVendorStore((s) => s.bookingPolicy);
  const storedMessages = useVendorStore((s) => s.guestMessages);
  const saveBookingSettings = useVendorStore((s) => s.saveBookingSettings);
  const [policy, setPolicy] = useState(storedPolicy);
  const [messages, setMessages] = useState(storedMessages);
  // Wording that still matches its settings follows them as they change.
  const [policyEdited, setPolicyEdited] = useState(() => storedPolicy.customerPolicy !== policyText(storedPolicy));
  const [errors, setErrors] = useState<Errors>({});

  function changePolicy(patch: Partial<BookingPolicy>) {
    setPolicy((p) => {
      const next = { ...p, ...patch };
      return policyEdited || "customerPolicy" in patch ? next : { ...next, customerPolicy: policyText(next) };
    });
    onEdit();
  }
  function changeGroup(patch: Partial<BookingPolicy["group"]>) {
    changePolicy({ group: { ...policy.group, ...patch } });
  }
  function changeConfirmation(patch: Partial<GuestMessages["confirmation"]>) {
    setMessages((m) => ({ ...m, confirmation: { ...m.confirmation, ...patch } }));
    onEdit();
  }
  function changeReminder(patch: Partial<GuestMessages["reminder"]>) {
    setMessages((m) => ({ ...m, reminder: { ...m.reminder, ...patch } }));
    onEdit();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(policy, messages);
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    saveBookingSettings({ ...policy, customerPolicy: policy.customerPolicy.trim() }, messages);
    onSaved();
  }

  const { confirmation, reminder } = messages;

  return (
    <form id="policies-form" noValidate onSubmit={handleSubmit} className="mt-6">
      {/* Two columns from xl: the message boxes need the width below that. */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Cancellation &amp; no-show</h2>
            <div className="mt-5 flex flex-col gap-5">
              <Field id="free-cancellation" label="Free cancellation deadline">
                <Select
                  id="free-cancellation"
                  value={policy.freeCancellationHours}
                  onChange={(e) => changePolicy({ freeCancellationHours: Number(e.target.value) })}
                >
                  {deadlines.map((n) => (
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
                    value={policy.lateCancellationPercent}
                    onChange={(e) => changePolicy({ lateCancellationPercent: Number(e.target.value) })}
                  >
                    {charges.map((n) => (
                      <option key={n} value={n}>
                        {charge(n, "booking value")}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field id="no-show-charge" label="No-show charge">
                  <Select
                    id="no-show-charge"
                    value={policy.noShowPercent}
                    onChange={(e) => changePolicy({ noShowPercent: Number(e.target.value) })}
                  >
                    {charges.map((n) => (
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
                  value={policy.noShowGraceMinutes}
                  onChange={(e) => changePolicy({ noShowGraceMinutes: Number(e.target.value) })}
                >
                  {graceMinutes.map((n) => (
                    <option key={n} value={n}>
                      {n} minutes
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="customer-policy" label="Customer-facing policy" error={errors.customerPolicy}>
                <textarea
                  {...control("customer-policy", errors.customerPolicy)}
                  rows={4}
                  className={textareaClass}
                  value={policy.customerPolicy}
                  onChange={(e) => {
                    setPolicyEdited(true);
                    changePolicy({ customerPolicy: e.target.value });
                  }}
                />
              </Field>
              <label className="flex items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  className={checkboxClass}
                  checked={policy.showBeforeBooking}
                  onChange={(e) => changePolicy({ showBeforeBooking: e.target.checked })}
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
                  value={policy.group.freeCancellationHours}
                  onChange={(e) => changeGroup({ freeCancellationHours: Number(e.target.value) })}
                >
                  {deadlines.map((n) => (
                    <option key={n} value={n}>
                      {hours(n)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="group-late-charge" label="Late cancellation charge">
                <Select
                  id="group-late-charge"
                  value={policy.group.lateCancellationPercent}
                  onChange={(e) => changeGroup({ lateCancellationPercent: Number(e.target.value) })}
                >
                  {charges.map((n) => (
                    <option key={n} value={n}>
                      {charge(n, "group booking value")}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <p className="mt-5 text-sm text-muted">Applies to parties of {policy.group.minGuests} or more guests.</p>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <h2 className="text-lg font-semibold">Automated confirmation</h2>
            <Toggle
              label="Send when a booking is accepted"
              checked={confirmation.enabled}
              onChange={(enabled) => changeConfirmation({ enabled })}
            />
            <fieldset disabled={!confirmation.enabled} className="mt-5 flex flex-col gap-5 disabled:opacity-60">
              <Channels
                id="confirmation-channels"
                legend="Send confirmation by"
                error={errors.confirmationChannels}
                channels={[
                  { label: "Email", checked: confirmation.email, onChange: (email) => changeConfirmation({ email }) },
                  { label: "In-app", checked: confirmation.inApp, onChange: (inApp) => changeConfirmation({ inApp }) },
                ]}
              />
              <Field id="confirmation-message" label="Confirmation message" error={errors.confirmationMessage}>
                <textarea
                  {...control("confirmation-message", errors.confirmationMessage)}
                  rows={4}
                  className={textareaClass}
                  value={confirmation.message}
                  onChange={(e) => changeConfirmation({ message: e.target.value })}
                />
              </Field>
            </fieldset>
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold">Customer reminders</h2>
            <Toggle label="Send before arrival" checked={reminder.enabled} onChange={(enabled) => changeReminder({ enabled })} />
            <fieldset disabled={!reminder.enabled} className="mt-5 flex flex-col gap-5 disabled:opacity-60">
              <Field id="reminder-timing" label="Reminder timing">
                <Select
                  id="reminder-timing"
                  value={reminder.hoursBefore}
                  onChange={(e) => changeReminder({ hoursBefore: Number(e.target.value) })}
                >
                  {[...new Set([...reminderHours, reminder.hoursBefore])]
                    .sort((a, b) => a - b)
                    .map((n) => (
                      <option key={n} value={n}>
                        {hours(n)}
                      </option>
                    ))}
                </Select>
              </Field>
              <Channels
                id="reminder-channels"
                legend="Send reminder by"
                error={errors.reminderChannels}
                channels={[
                  { label: "Email", checked: reminder.email, onChange: (email) => changeReminder({ email }) },
                  { label: "In-app", checked: reminder.inApp, onChange: (inApp) => changeReminder({ inApp }) },
                  { label: "SMS", checked: reminder.sms, onChange: (sms) => changeReminder({ sms }) },
                ]}
              />
              <Field id="reminder-message" label="Reminder message" error={errors.reminderMessage}>
                <textarea
                  {...control("reminder-message", errors.reminderMessage)}
                  rows={4}
                  className={textareaClass}
                  value={reminder.message}
                  onChange={(e) => changeReminder({ message: e.target.value })}
                />
              </Field>
            </fieldset>
            <p className="mt-5 text-sm text-muted">
              Messages use the guest&apos;s local time; reservations are shown in WAT.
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

function Channels({
  id,
  legend,
  error,
  channels,
}: {
  id: string;
  legend: string;
  error?: string;
  channels: { label: string; checked: boolean; onChange: (checked: boolean) => void }[];
}) {
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {channels.map((c, i) => (
          <label key={c.label} className="flex items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              className={checkboxClass}
              // The first box takes focus when no channel is chosen.
              aria-invalid={error && i === 0 ? true : undefined}
              checked={c.checked}
              onChange={(e) => c.onChange(e.target.checked)}
            />
            {c.label}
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
