"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { Failed, Group, Loaded } from "@/components/parts";
import { Btn, Page } from "@/kit/kit";
import {
  useNotificationSettings,
  useSaveNotificationSettings,
  type AlertChannel,
  type NotificationSettings,
} from "@/lib/api/settings";
import { LIVE } from "@/lib/live";
import { timeZones } from "@/store/vendor-store";
import { isEmail } from "./staff-form";

const channels: { channel: AlertChannel; label: string }[] = [
  { channel: "IN_APP", label: "In the portal" },
  { channel: "EMAIL", label: "Email" },
  { channel: "SMS", label: "Text" },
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
    <Page
      title="Notifications"
      intro={LIVE ? "Choose what we tell you about, and how. Everyone on your team sets their own." : "Choose what we tell your team about, and how."}
      actions={
        <>
          <p role="status" className="font-semibold text-(--good) empty:hidden">{saved && "Saved"}</p>
          <Btn type="submit" form="notifications-form" disabled={!settings.data} busy={save.isPending}>Save changes</Btn>
        </>
      }
    >
      <Loaded query={settings} what="your notifications">
        {(data) => (
          <NotificationsForm
            key={resets}
            settings={data}
            save={save}
            onEdit={() => setSaved(false)}
            onSaved={() => {
              setResets((n) => n + 1);
              setSaved(true);
            }}
          />
        )}
      </Loaded>
    </Page>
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
  const [errors, setErrors] = useState<Errors>({});
  // A saved time zone stays in the list even when it isn't one of ours.
  const texts = settings.smsReady !== false;
  const offered = texts ? channels : channels.filter((c) => c.channel !== "SMS");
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
    if (number && !/^\+?[1-9]\d{6,14}$/.test(number)) found.phone = "Enter the number with its country code, like +234 800 000 0000.";
    else if (!number && usesSms && texts) found.phone = "Add a number for texts, or turn texts off.";
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    save.mutate(
      {
        events: Object.fromEntries(
          // Some start with texts on, which the backend refuses without a number.
          events.map((event) => [event.key, number ? event.channels : { ...event.channels, SMS: false }]),
        ),
        delivery: { email: address || null, smsPhone: number || null, timeZone },
      },
      { onSuccess: onSaved },
    );
  }

  return (
    <form id="notifications-form" noValidate onSubmit={handleSubmit} className="grid gap-10">
      <Failed error={save.error} fallback="We couldn’t save your changes. Try again." />
      {/* Below md each event is a small stack; from md it's a normal table. */}
      <table className="k-card flush w-full max-md:block">
        <thead className="max-md:hidden">
          <tr className="text-left text-sm text-(--soft)">
            <th scope="col" className="px-6 py-4 font-medium">Tell us when</th>
            {offered.map((c) => <th key={c.channel} scope="col" className="w-32 px-4 py-4 text-center font-medium">{c.label}</th>)}
          </tr>
        </thead>
        <tbody className="max-md:block">
          {events.map((event) => (
            <tr key={event.key} className="border-t border-(--line) max-md:block max-md:px-5 max-md:py-4 max-md:first:border-t-0">
              <th scope="row" className="text-left font-semibold max-md:block md:px-6 md:py-4">{event.label}</th>
              {offered.map(({ channel, label }) => (
                <td key={channel} className="max-md:flex max-md:min-h-11 max-md:items-center max-md:justify-between md:px-4 md:py-3 md:text-center">
                  {/* No column header on a phone, so name the channel. */}
                  <span aria-hidden className="text-(--soft) md:hidden">{label}</span>
                  <Switch label={`${event.label}: ${label}`} checked={event.channels[channel]} onChange={() => toggle(event.key, channel)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <Group title="Where they go" note={LIVE ? "What guests get is set in Bookings, under Policies and messages." : settings.notes.delivery}>
        <div className="grid max-w-4xl items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
          {texts && (
            <Field id="alert-phone" label="Phone for texts" error={errors.phone} hint={settings.notes.sms}>
              <input
                {...control("alert-phone", errors.phone)}
                type="tel"
                autoComplete="tel"
                placeholder="+234 800 000 0000"
                className={inputClass}
                value={phone}
                onChange={(e) => edit(setPhone)(e.target.value)}
              />
            </Field>
          )}
          {/* Nothing reads it: alerts go out as things happen. Only the demo shows it. */}
          {!LIVE && (
            <Field id="alert-time-zone" label="Time zone" hint={settings.notes.schedule}>
              <Select id="alert-time-zone" value={timeZone} onChange={(e) => edit(setTimeZone)(e.target.value)}>
                {zones.map((tz) => <option key={tz.id} value={tz.id}>{tz.label}</option>)}
              </Select>
            </Field>
          )}
        </div>
      </Group>
    </form>
  );
}

const Switch = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange} className="cursor-pointer rounded-full p-2 align-middle focus-visible:outline-3 focus-visible:outline-(--ink)">
    <span className="k-sw block"><i /></span>
  </button>
);
