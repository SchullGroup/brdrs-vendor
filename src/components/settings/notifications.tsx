"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { alertChannelLabel, alertEventLabel } from "@/lib/labels";
import { timeZones, useVendorStore, type AlertChannel, type AlertEvent, type VendorAlerts } from "@/store/vendor-store";
import { isEmail } from "./staff-form";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const channels = Object.keys(alertChannelLabel) as AlertChannel[];
const events = Object.keys(alertEventLabel) as AlertEvent[];

export function Notifications() {
  const branchId = useVendorStore((s) => s.session.currentBranchId);
  // Bumped on Save, so the form remounts with the stored values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Notification Settings</h1>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            form="notifications-form"
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            Save preferences
          </button>
          {/* After the button in the DOM, so while empty its gap doesn't indent the button on phones. */}
          <p role="status" className="text-sm text-success sm:order-first">
            {saved && "Preferences saved"}
          </p>
        </div>
      </div>

      <NotificationsForm
        key={`${branchId}-${resets}`}
        branchId={branchId}
        onEdit={() => setSaved(false)}
        onSaved={() => {
          setResets((n) => n + 1);
          setSaved(true);
        }}
      />
    </>
  );
}

type Errors = Partial<Record<"email" | "phone", string>>;

// "+2348005550142" → "800 555 0142", the digits after +234
const nationalNumber = (phone: string) => phone.slice(4).replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");

function NotificationsForm({ branchId, onEdit, onSaved }: { branchId: string; onEdit: () => void; onSaved: () => void }) {
  const stored = useVendorStore((s) => s.vendorAlerts[branchId]);
  const saveVendorAlerts = useVendorStore((s) => s.saveVendorAlerts);
  const [alerts, setAlerts] = useState(stored);
  const [phone, setPhone] = useState(() => nationalNumber(stored.smsPhone));
  const [errors, setErrors] = useState<Errors>({});

  function change(patch: Partial<VendorAlerts>) {
    setAlerts((a) => ({ ...a, ...patch }));
    onEdit();
  }
  function toggle(event: AlertEvent, channel: AlertChannel) {
    const current = alerts.events[event];
    change({ events: { ...alerts.events, [event]: { ...current, [channel]: !current[channel] } } });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = alerts.email.trim();
    const digits = phone.replace(/\s/g, "").replace(/^0(?=\d{10}$)/, "");
    const uses = (channel: AlertChannel) => events.some((event) => alerts.events[event][channel]);
    // Each is needed only while an alert uses it, but must be valid once entered.
    const found: Errors = {};
    if ((email || uses("email")) && !isEmail(email)) found.email = "Enter an email address, like name@example.com.";
    if ((digits || uses("sms")) && !/^\d{10}$/.test(digits)) found.phone = "Enter the 10 digits after +234.";
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    saveVendorAlerts(branchId, { ...alerts, email, smsPhone: digits && `+234${digits}` });
    onSaved();
  }

  return (
    <form id="notifications-form" noValidate onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
      <section className={card}>
        <h2 className="text-lg font-semibold">Notifications for your team</h2>

        {/* Below md each event renders as a stacked card; from md it's a normal table. */}
        <table className="mt-5 w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              <th className="px-4 py-3 font-normal">Event</th>
              {channels.map((c) => (
                <th key={c} className="w-36 px-4 py-3 font-normal">
                  {alertChannelLabel[c]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {events.map((event) => (
              <tr
                key={event}
                className="flex flex-col gap-3 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-b md:p-0"
              >
                <th scope="row" className="font-medium md:px-4 md:py-3.5 md:font-normal">
                  {alertEventLabel[event]}
                </th>
                {channels.map((channel) => (
                  <td key={channel} className="flex items-center justify-between md:table-cell md:px-4 md:py-3.5">
                    {/* No column header on the card, so name the channel. */}
                    <span aria-hidden className="text-sm text-muted md:hidden">
                      {alertChannelLabel[channel]}
                    </span>
                    <Switch
                      label={`${alertEventLabel[event]} by ${alertChannelLabel[channel]}`}
                      checked={alerts.events[event][channel]}
                      onChange={() => toggle(event, channel)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Side by side from xl: below that the paired fields don't fit beside the schedule. */}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className={card}>
          <h2 className="text-lg font-semibold">Delivery details</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field id="alert-email" label="Email" error={errors.email}>
              <input
                {...control("alert-email", errors.email)}
                type="email"
                autoComplete="email"
                className={inputClass}
                value={alerts.email}
                onChange={(e) => change({ email: e.target.value })}
              />
            </Field>
            <Field id="alert-phone" label="SMS phone" error={errors.phone}>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px]" aria-hidden>
                  +234
                </span>
                <input
                  {...control("alert-phone", errors.phone)}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  className={`${inputClass} pl-14`}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    onEdit();
                  }}
                />
              </div>
            </Field>
          </div>
          <p className="mt-5 text-sm text-muted">
            These preferences are for vendor alerts. Guest confirmations and reminders are managed in{" "}
            <Link href="/bookings/policies" className="text-brand hover:underline">
              Booking Policies &amp; Messages
            </Link>
            .
          </p>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Delivery schedule</h2>
          <div className="mt-5">
            <Field id="alert-time-zone" label="Time zone">
              <Select id="alert-time-zone" value={alerts.timeZone} onChange={(e) => change({ timeZone: e.target.value })}>
                {timeZones.map((tz) => (
                  <option key={tz.id} value={tz.id}>
                    {tz.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="mt-5 flex items-center justify-between gap-4">
            <span id="urgent-alerts" className="text-[15px]">
              Send urgent booking alerts immediately
            </span>
            <Switch
              labelledBy="urgent-alerts"
              checked={alerts.urgentImmediately}
              onChange={() => change({ urgentImmediately: !alerts.urgentImmediately })}
            />
          </div>
          <p className="mt-5 text-sm text-muted">
            Other alerts are delivered as they occur. Notifications are scoped to your assigned branches.
          </p>
        </section>
      </div>
    </form>
  );
}

function Switch({
  label,
  labelledBy,
  checked,
  onChange,
}: {
  label?: string;
  labelledBy?: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      onClick={onChange}
      className={`relative h-6 w-10 shrink-0 rounded-full align-middle transition-colors ${checked ? "bg-brand" : "bg-line"}`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-4" : ""}`}
      />
    </button>
  );
}
