"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { Group, Loaded, Tick } from "@/components/parts";
import { Btn, Card, Page, Toggle } from "@/kit/kit";
import { ApiError, errorMessage } from "@/lib/api/client";
import { useMe, type VendorMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { usePolicies, useSavePolicies, type Channel, type Policies, type PoliciesInput } from "@/lib/api/policies";
import { zoneLabel } from "./status";

/** Three days or more reads better than 72 hours. */
const span = (n: number) => (n >= 72 && n % 24 === 0 ? `${n / 24} days` : `${n} ${n === 1 ? "hour" : "hours"}`);
const hours = (n: number) => (n === 0 ? "Right up to arrival" : `${span(n)} before`);
const charge = (percent: number, of: string) => (percent === 0 ? "Nothing" : `${percent}% of ${of}`);
// The backend's choices, plus the saved value if it isn't one of them.
const choices = (options: number[], current: number) => [...new Set([...options, current])].sort((a, b) => a - b);

type VendorType = VendorMe["vendor"]["type"];

// The customer-facing wording for the settings. Kept in step with them until the vendor edits it.
// A restaurant's must stay word for word: saved text that still matches it is how we know nobody has edited it.
function policyText(p: PoliciesInput, type: VendorType) {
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
  if (type === "RESTAURANT")
    return `Cancel free of charge up to ${p.freeCancellationHours} hours before your reservation. ${later} We'll hold your table for ${p.noShowGraceMinutes} minutes.`;
  const wait = type === "HOTEL" ? `If you're running late, tell us. We wait ${p.noShowGraceMinutes} minutes past your arrival time before we count it as a no-show.` : `We'll wait ${p.noShowGraceMinutes} minutes for you at the start.`;
  const start = type === "HOTEL" ? "you arrive" : "your booking starts";
  return `Cancel free of charge ${p.freeCancellationHours ? `up to ${span(p.freeCancellationHours)}` : "any time"} before ${start}. ${later} ${wait}`;
}

function toInput({ cancellation, group, confirmation, reminders }: Policies, type: VendorType): PoliciesInput {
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
  return { ...values, customerPolicyText: values.customerPolicyText ?? policyText(values, type) };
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
    <Page
      title="Policies and messages"
      intro={LIVE ? "When to call it a no-show, and the reminder we send." : "What happens when plans change, and what we send your guests."}
      actions={
        <>
          <p role="status" className="self-center font-semibold text-(--good) empty:hidden">
            {saved && "Saved"}
          </p>
          <Btn type="submit" form="policies-form" disabled={!policies.data} busy={save.isPending}>Save changes</Btn>
        </>
      }
    >
      <Loaded query={policies} what="your policies">
        {(data) => (
          <PoliciesForm
            key={resets}
            policies={data}
            onEdit={() => setSaved(false)}
            onSubmit={async (input) => {
              setSaved(false);
              await save.mutateAsync(input); // the form shows a failure
              setResets((n) => n + 1);
              setSaved(true);
            }}
          />
        )}
      </Loaded>
    </Page>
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
  if (!LIVE) {
    if (!v.customerPolicyText?.trim()) errors.customerPolicyText = "Write the policy guests see.";
    if (v.confirmationEnabled && v.confirmationChannels.length === 0) errors.confirmationChannels = "Pick at least one way to send it.";
    if (v.confirmationEnabled && !v.confirmationMessage.trim()) errors.confirmationMessage = "Write the confirmation message.";
  }
  if (v.reminderEnabled && v.reminderChannels.length === 0) errors.reminderChannels = "Pick at least one way to send it.";
  if (v.reminderEnabled && !v.reminderMessage.trim()) errors.reminderMessage = "Write the reminder message.";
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
  if (Object.keys(found).length === 0) found.form = errorMessage(error, "We couldn’t save your changes. Try again.");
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
  onSubmit: (input: Partial<PoliciesInput>) => Promise<void>;
}) {
  const me = useMe();
  const { options } = policies;
  const [values, setValues] = useState(() => toInput(policies, me.vendor.type));
  // Wording that still matches its settings follows them as they change.
  const [policyEdited, setPolicyEdited] = useState(() => values.customerPolicyText !== policyText(values, me.vendor.type));
  const [errors, setErrors] = useState<Errors>({});

  function change(patch: Partial<PoliciesInput>) {
    setValues((v) => {
      const next = { ...v, ...patch };
      return policyEdited || "customerPolicyText" in patch ? next : { ...next, customerPolicyText: policyText(next, me.vendor.type) };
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
      const { noShowGraceMinutes, reminderEnabled, reminderHoursBefore, reminderChannels, reminderMessage } = values;
      await onSubmit(LIVE ? { noShowGraceMinutes, reminderEnabled, reminderHoursBefore, reminderChannels, reminderMessage } : { ...values, customerPolicyText: values.customerPolicyText?.trim() ?? null });
    } catch (error) {
      showErrors(form, serverErrors(error));
    }
  }

  const v = values;
  const grace = <Choice id="grace-period" label="Wait before calling it a no-show" value={v.noShowGraceMinutes} options={options.graceMinutes} say={(n) => `${n} minutes`} onChange={(noShowGraceMinutes) => change({ noShowGraceMinutes })} />;

  const channelBoxes = (id: "confirmationChannels" | "reminderChannels", legend: string, channels: Channel[]) => (
    <fieldset aria-describedby={errors[id] ? `${id}-error` : undefined}>
      <legend className="k-legend">{legend}</legend>
      <div className="flex flex-wrap gap-x-7">
        {channels.map((channel, i) => (
          <Tick
            key={channel}
            label={channelLabel[channel]}
            // The first box takes focus when no channel is chosen.
            aria-invalid={errors[id] && i === 0 ? true : undefined}
            checked={v[id].includes(channel)}
            onChange={(e) => change({ [id]: toggle(v[id], channel, e.target.checked) })}
          />
        ))}
      </div>
      {errors[id] && <p id={`${id}-error`} className="text-sm font-semibold text-(--bad)">{errors[id]}</p>}
    </fieldset>
  );

  return (
    <form id="policies-form" noValidate onSubmit={handleSubmit}>
      {errors.form && <p role="alert" className="mb-5 text-(--bad)">{errors.form}</p>}
      <div className="grid items-start gap-9 xl:grid-cols-2 xl:gap-11">
        {/* TODO(backend): the rest is saved, but bookings follow each listing's own cancellation choice and BRDRS's own confirmation. */}
        {LIVE ? (
          <Group title="If someone doesn’t come" note="They don’t get anything back, so you’re paid as usual.">
            {grace}
            <p className="mt-6 text-[15px] leading-relaxed text-(--soft)">What guests get back when they cancel is set on each listing.</p>
            <div className="k-acts mt-3"><Btn small kind="soft" to="/listings">Go to your listings</Btn></div>
          </Group>
        ) : (
        <div className="grid min-w-0 gap-9">
          {/* TODO(copy): BRDRS to confirm which wins when a listing also has one of the standard cancellation policies. */}
          <Group title="If someone cancels or doesn’t come" note="For everything you sell, unless a listing has its own cancellation choice.">
            <div className="k-form">
              <div className="k-two">
                <Choice id="free-cancellation" label="Free to cancel" value={v.freeCancellationHours} options={options.cancellationHours} say={hours} onChange={(freeCancellationHours) => change({ freeCancellationHours })} />
                <Choice id="late-charge" label="After that, you keep" value={v.lateCancellationChargePct} options={options.chargePercents} say={(n) => charge(n, "the booking")} onChange={(lateCancellationChargePct) => change({ lateCancellationChargePct })} />
                <Choice id="no-show-charge" label="If they never arrive, you keep" value={v.noShowChargePct} options={options.chargePercents} say={(n) => charge(n, "the booking")} onChange={(noShowChargePct) => change({ noShowChargePct })} />
                {grace}
              </div>
              <Field id="customerPolicyText" label="What guests read" error={errors.customerPolicyText} hint={policyEdited ? "Your own words, so it no longer changes with the choices above." : "Written from the choices above. Edit it if you like."}>
                <textarea
                  {...control("customerPolicyText", errors.customerPolicyText)}
                  rows={5}
                  maxLength={1500}
                  className={`${inputClass} field-sizing-content`}
                  value={v.customerPolicyText ?? ""}
                  onChange={(e) => {
                    setPolicyEdited(true);
                    change({ customerPolicyText: e.target.value });
                  }}
                />
              </Field>
              <Tick label="Show it before they book" checked={v.showPolicyBeforeBooking} onChange={(e) => change({ showPolicyBeforeBooking: e.target.checked })} />
            </div>
          </Group>

          <Group title={`Groups of ${policies.group.groupMinPartySize} or more`}>
            <div className="k-two">
              <Choice id="group-free-cancellation" label="Free to cancel" value={v.groupFreeCancellationHours} options={options.cancellationHours} say={hours} onChange={(groupFreeCancellationHours) => change({ groupFreeCancellationHours })} />
              <Choice id="group-late-charge" label="After that, you keep" value={v.groupLateCancellationChargePct} options={options.chargePercents} say={(n) => charge(n, "the group’s booking")} onChange={(groupLateCancellationChargePct) => change({ groupLateCancellationChargePct })} />
            </div>
          </Group>
        </div>
        )}

        {/* A shop's orders have no day to be reminded of. */}
        {!(LIVE && me.vendor.type === "SHOP") && <div className="grid min-w-0 gap-5">
          {!LIVE && <Card>
            <Toggle title="Confirmation" note="Sent as soon as you accept a booking" on={v.confirmationEnabled} onChange={(confirmationEnabled) => change({ confirmationEnabled })} />
            {v.confirmationEnabled && (
              <div className="k-form mt-6">
                {/* The design offers email and in-app; an SMS channel saved elsewhere is kept. */}
                {channelBoxes("confirmationChannels", "Send it by", ["EMAIL", "IN_APP"])}
                <Field id="confirmationMessage" label="Message" error={errors.confirmationMessage}>
                  <textarea
                    {...control("confirmationMessage", errors.confirmationMessage)}
                    rows={4}
                    maxLength={1000}
                    className={`${inputClass} field-sizing-content`}
                    value={v.confirmationMessage}
                    onChange={(e) => change({ confirmationMessage: e.target.value })}
                  />
                </Field>
              </div>
            )}
          </Card>}

          <Card>
            <Toggle title="Reminder" note="Sent before they’re due" on={v.reminderEnabled} onChange={(reminderEnabled) => change({ reminderEnabled })} />
            {v.reminderEnabled && (
              <div className="k-form mt-6">
                <Choice id="reminder-timing" label="Send it" value={v.reminderHoursBefore} options={options.reminderHours} say={hours} onChange={(reminderHoursBefore) => change({ reminderHoursBefore })} />
                {channelBoxes("reminderChannels", "Send it by", LIVE ? options.channels : ["EMAIL", "IN_APP", "SMS"])}
                <Field id="reminderMessage" label="Message" error={errors.reminderMessage}>
                  <textarea
                    {...control("reminderMessage", errors.reminderMessage)}
                    rows={4}
                    maxLength={1000}
                    className={`${inputClass} field-sizing-content`}
                    value={v.reminderMessage}
                    onChange={(e) => change({ reminderMessage: e.target.value })}
                  />
                </Field>
              </div>
            )}
          </Card>
          <p className="text-[15px] leading-relaxed text-(--soft)">
            We fill in {options.placeholders.join(", ")} for you. {LIVE ? "Changes count for bookings made from now on. Booking" : "Messages go out in the guest’s own time, and booking"} times are shown in {zoneLabel(me.vendor.timezone)}.
          </p>
        </div>}
      </div>
    </form>
  );
}

const channelLabel: Record<Channel, string> = { EMAIL: "Email", IN_APP: "In the app", SMS: "Text message" };

const Choice = ({ id, label, value, options, say, onChange }: { id: string; label: string; value: number; options: number[]; say: (n: number) => string; onChange: (n: number) => void }) => (
  <Field id={id} label={label}>
    <Select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {choices(options, value).map((n) => (
        <option key={n} value={n}>
          {say(n)}
        </option>
      ))}
    </Select>
  </Field>
);
