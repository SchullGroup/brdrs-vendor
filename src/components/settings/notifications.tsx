"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { errorMessage } from "@/lib/api/client";
import {
  useNotificationSettings,
  useSaveNotificationSettings,
  type AlertChannel,
  type NotificationSettings,
} from "@/lib/api/settings";
import { timeZones } from "@/store/vendor-store";
import { isEmail } from "./staff-form";

const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const channels: { channel: AlertChannel; label: string }[] = [
  { channel: "IN_APP", label: "In-app" },
  { channel: "EMAIL", label: "Email" },
  { channel: "SMS", label: "SMS" },
];

export function Notifications() {
  const settings = useNotificationSettings();
  const save = useSaveNotificationSettings();
  // Bumped on Save, so the form remounts with the saved values.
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
            disabled={!settings.data || save.isPending}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save preferences"}
          </button>
          {/* After the button in the DOM, so while empty its gap doesn't indent the button on phones. */}
          <p role="status" className="text-sm text-success sm:order-first">
            {saved && "Preferences saved"}
          </p>
        </div>
      </div>

      {settings.isError ? (
        <div role="alert" className={`mt-6 ${card}`}>
          <p className="text-[15px]">{errorMessage(settings.error, "We couldn't load your notification settings.")}</p>
          <button type="button" onClick={() => settings.refetch()} className={`mt-4 ${buttonClass}`}>
            Try again
          </button>
        </div>
      ) : !settings.data ? (
        <p role="status" className="mt-6 text-[15px] text-muted">
          Loading notification settings…
        </p>
      ) : (
        <NotificationsForm
          key={resets}
          settings={settings.data}
          save={save}
          onEdit={() => setSaved(false)}
          onSaved={() => {
            setResets((n) => n + 1);
            setSaved(true);
          }}
        />
      )}
    </>
  );
}

type Errors = Partial<Record<"email" | "phone", string>>;

function NotificationsForm({
  settings,
  save,
  onEdit,
  onSaved,
}: {
  settings: NotificationSettings;
  save: ReturnType<typeof useSaveNotificationSettings>;
  onEdit: () => void;
  onSaved: () => void;
}) {
  const [events, setEvents] = useState(settings.events);
  const [email, setEmail] = useState(settings.delivery.email ?? "");
  const [phone, setPhone] = useState(settings.delivery.smsPhone ?? "");
  const [timeZone, setTimeZone] = useState(settings.delivery.timeZone);
  const [urgent, setUrgent] = useState(settings.delivery.urgentAlertsImmediate);
  const [errors, setErrors] = useState<Errors>({});
  // A saved time zone stays in the list even when it isn't one of ours.
  const zones = timeZones.some((tz) => tz.id === timeZone) ? timeZones : [{ id: timeZone, label: timeZone }, ...timeZones];

  function edit<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      onEdit();
    };
  }
  function toggle(key: string, channel: AlertChannel) {
    setEvents((all) =>
      all.map((e) => (e.key === key ? { ...e, channels: { ...e.channels, [channel]: !e.channels[channel] } } : e)),
    );
    onEdit();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const address = email.trim();
    const number = phone.replace(/[\s()-]/g, "");
    const usesSms = events.some((event) => event.channels.SMS);
    const found: Errors = {};
    // Empty sends email alerts to the sign-in email.
    if (address && !isEmail(address)) found.email = "Enter an email address, like name@example.com.";
    if (number && !/^\+?[1-9]\d{6,14}$/.test(number)) found.phone = "Enter the number with its country code, like +234 800 555 0142.";
    else if (!number && usesSms) found.phone = "Add an SMS phone number, or turn off SMS alerts.";
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    save.mutate(
      {
        events: Object.fromEntries(events.map((event) => [event.key, event.channels])),
        delivery: { email: address || null, smsPhone: number || null, timeZone, urgentAlertsImmediate: urgent },
      },
      { onSuccess: onSaved },
    );
  }

  return (
    <form id="notifications-form" noValidate onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
      {save.error && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(save.error, "We couldn't save your preferences. Try again.")}
        </p>
      )}
      <section className={card}>
        <h2 className="text-lg font-semibold">Notifications for your team</h2>

        {/* Below md each event renders as a stacked card; from md it's a normal table. */}
        <table className="mt-5 w-full text-left text-[15px]">
          <thead className="hidden bg-subtle text-[13px] text-muted md:table-header-group">
            <tr>
              <th className="px-4 py-3 font-normal">Event</th>
              {channels.map((c) => (
                <th key={c.channel} className="w-36 px-4 py-3 font-normal">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="flex flex-col gap-3 md:table-row-group">
            {events.map((event) => (
              <tr
                key={event.key}
                className="flex flex-col gap-3 rounded-md border border-line p-4 md:table-row md:rounded-none md:border-0 md:border-b md:p-0"
              >
                <th scope="row" className="font-medium md:px-4 md:py-3.5 md:font-normal">
                  {event.label}
                </th>
                {channels.map(({ channel, label }) => (
                  <td key={channel} className="flex items-center justify-between md:table-cell md:px-4 md:py-3.5">
                    {/* No column header on the card, so name the channel. */}
                    <span aria-hidden className="text-sm text-muted md:hidden">
                      {label}
                    </span>
                    <Switch
                      label={`${event.label} by ${label}`}
                      checked={event.channels[channel]}
                      onChange={() => toggle(event.key, channel)}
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
                maxLength={150}
                className={inputClass}
                value={email}
                onChange={(e) => edit(setEmail)(e.target.value)}
              />
            </Field>
            <Field id="alert-phone" label="SMS phone" error={errors.phone}>
              <input
                {...control("alert-phone", errors.phone)}
                type="tel"
                autoComplete="tel"
                placeholder="+234 800 555 0142"
                className={inputClass}
                value={phone}
                onChange={(e) => edit(setPhone)(e.target.value)}
              />
              {!errors.phone && <p className="mt-1.5 text-sm text-muted">{settings.notes.sms}</p>}
            </Field>
          </div>
          <p className="mt-5 text-sm text-muted">{settings.notes.delivery}</p>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Delivery schedule</h2>
          <div className="mt-5">
            <Field id="alert-time-zone" label="Time zone">
              <Select id="alert-time-zone" value={timeZone} onChange={(e) => edit(setTimeZone)(e.target.value)}>
                {zones.map((tz) => (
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
            <Switch labelledBy="urgent-alerts" checked={urgent} onChange={() => edit(setUrgent)(!urgent)} />
          </div>
          <p className="mt-5 text-sm text-muted">{settings.notes.schedule}</p>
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
