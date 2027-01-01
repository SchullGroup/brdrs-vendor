"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Banknote, Smartphone } from "lucide-react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { Failed, Group, Loaded, PillSelect, Split } from "@/components/parts";
import { Btn, Confirm, Notice, Page, PickOne, Sheet, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { toast } from "@/kit/toast";
import { errorMessage, hasCode } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import {
  cameBack,
  currencyName,
  nextPayoutDate,
  useAccountName,
  useBanks,
  useHolds,
  usePayouts,
  usePayoutSettings,
  useSavePayoutAccount,
  useSaveSchedule,
  useUnlinkPayoutAccount,
  type Currency,
  type PayoutAccount,
  type PayoutSchedule,
  type PayoutSettings as Settings,
  type ScheduleInput,
} from "@/lib/api/payments";
import { formatFullDate, formatLongDate, formatMoney, lagosDay } from "@/lib/format";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { banks, walletProviders } from "@/store/vendor-store";
import { tooSoon } from "@/lib/tooSoon";
import { CameBack, FixPayout } from "./fix-payout";
import { InTheWayNotice } from "./in-the-way";

const schedules: { id: PayoutSchedule; title: string }[] = [
  { id: "DAILY", title: "Every day" },
  { id: "WEEKLY", title: "Once a week" },
  { id: "MONTHLY", title: "Once a month" },
];
const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]; // payoutDay 1–7
const monthDays = Array.from({ length: 28 }, (_, i) => i + 1); // every month has them
// Where people are paid into a mobile money wallet. The demo only has Nigeria.
const mobileMoney: Currency[] = LIVE ? ["NGN", "GHS", "KES", "RWF", "XOF"] : ["NGN"];

// "••••8821" → "8821"
const last4 = (text: string | null) => (text ?? "").slice(-4);
// The saved option stays in the list even when it isn't one of ours.
const withSaved = (options: string[], saved: string | null | undefined) =>
  saved && !options.includes(saved) ? [saved, ...options] : options;

// Moves focus to the first field with an error, once the errors have rendered.
function focusFirstError(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

export function PayoutSettings() {
  const settings = usePayoutSettings();
  const [editing, setEditing] = useState<Currency | null>(null);
  const failed = cameBack(usePayouts(1, 20).data);

  return (
    <Page back={{ to: "/payments/payouts", label: "Payouts" }} title="Payout settings" intro="Where we send your money, and how often.">
      {LIVE && failed && <CameBack payout={failed} />}
      {!LIVE && failed && (
        <Notice tone="bad" title={`Payout ${failed.reference} came back`} actions={<FixPayout small />}>
          Your bank sent {formatMoney(failed.netAmount, failed.currency)} back to us. Check the account before the next one goes out.
        </Notice>
      )}
      <Loaded query={settings} what="your payout settings">
        {(data) => (
          <>
            {data.holds?.some((h) => h.byStaff) && <InTheWayNotice currency={data.holds.find((h) => h.byStaff)!.currency ?? data.schedule.settlementCurrency} here />}
            <Split aside={<><Schedule settings={data} />{LIVE && <Holds settings={data} />}</>}>
              <Accounts settings={data} onEdit={setEditing} />
            </Split>
            <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing ? `Your ${currencyName[editing]} account` : ""}>
              {editing && <AccountForm key={editing} settings={data} currency={editing} onDone={() => setEditing(null)} />}
            </Sheet>
          </>
        )}
      </Loaded>
    </Page>
  );
}

/** When money can really leave, for each account, or once if they all say the same. Changed details wait, and nothing goes to an unchecked account. */
function whenPaid({ accounts, holds }: Settings, payoutDay: (from: string) => string, today: string) {
  if (!LIVE) return [{ name: "", when: payoutDay(today) }];
  if (!accounts.length) return [{ name: "", when: "once you’ve added an account" }];
  const all = accounts.map((a) => ({
    name: currencyName[a.currency],
    when: holds?.some((h) => h.currency === a.currency) ? "on hold"
      : a.usableFrom ? `${payoutDay(lagosDay(a.usableFrom))}${a.isVerified ? "" : " at the earliest"}`
      : a.isVerified ? payoutDay(today) : "once we’ve checked your account",
  }));
  return all.every((x) => x.when === all[0].when) ? all.slice(0, 1) : all;
}

function Schedule({ settings }: { settings: Settings }) {
  const today = useMe().today;
  const save = useSaveSchedule();
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);
  const [schedule, setSchedule] = useState<ScheduleInput>(() => ({
    schedule: settings.schedule.schedule,
    payoutDay: settings.schedule.payoutDay,
    settlementCurrency: settings.schedule.settlementCurrency,
  }));

  const goes = whenPaid(settings, (from) => formatFullDate(nextPayoutDate(from, schedule.schedule, schedule.payoutDay)), today);

  function change(patch: Partial<ScheduleInput>) {
    setSchedule((s) => {
      const next = { ...s, ...patch };
      // A weekly payout day is 1–7; Friday is the backend's default.
      if (next.schedule === "WEEKLY" && next.payoutDay > 7) next.payoutDay = 5;
      return next;
    });
    setSaved(false);
  }

  return (
    <Group title="When it goes out">
      <form
        className="k-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooSoon()) save.mutate(schedule, { onSuccess: () => setSaved(true) });
        }}
      >
        <PickOne label="How often" value={schedule.schedule} onPick={(id) => change({ schedule: id })} items={schedules} />
        {schedule.schedule !== "DAILY" && (
          <Field id="payout-day" label="On">
            <Select id="payout-day" value={schedule.payoutDay} onChange={(e) => change({ payoutDay: Number(e.target.value) })}>
              {schedule.schedule === "WEEKLY"
                ? weekdayNames.map((name, i) => <option key={name} value={i + 1}>{name}</option>)
                : monthDays.map((n) => <option key={n} value={n}>Day {n} of the month</option>)}
            </Select>
          </Field>
        )}
        <Field id="settlement-currency" label={LIVE ? "Show me first" : "Pay me in"} hint={LIVE ? "Each currency is paid on its own. We don’t change any into another." : undefined}>
          <Select id="settlement-currency" value={schedule.settlementCurrency} onChange={(e) => change({ settlementCurrency: e.target.value as Currency })}>
            {settings.currencyAccounts.map(({ currency }) => <option key={currency} value={currency}>{currencyName[currency]} ({currency})</option>)}
          </Select>
        </Field>
        <p aria-live="polite" className="leading-relaxed text-(--soft)" hidden={settings.holds?.some((h) => !h.currency)}>
          {goes.length > 1 ? <>Next payout{goes.map(({ name, when }) => <span key={name} className="block">{name}: <b className="font-semibold text-(--text)">{when}</b></span>)}</> : <>Next payout: <b className="font-semibold text-(--text)">{goes[0].when}</b></>}
        </p>
        <Failed error={save.error} fallback="We couldn’t save your schedule. Try again." />
        <div className="k-acts">
          <Btn type="submit" busy={save.isPending}>Save schedule</Btn>
          <p role="status" className="font-semibold text-(--good) empty:hidden">{saved && "Saved"}</p>
        </div>
      </form>
    </Group>
  );
}

/** Payouts the owner has stopped, or that BRDRS has. The money keeps adding up meanwhile. */
function Holds({ settings }: { settings: Settings }) {
  const { place, lift } = useHolds(), saving = useSaving();
  const [asking, setAsking] = useState(false), [reason, setReason] = useState(""), [currency, setCurrency] = useState<Currency | "">(""), [tried, setTried] = useState(false);
  const holds = settings.holds ?? [], paidIn = settings.accounts.map((a) => a.currency);
  const close = () => { setAsking(false); setReason(""); setCurrency(""); setTried(false); saving.clear(); };
  const save = async () => {
    if (reason.trim().length < 3) return setTried(true);
    if (await saving.run(() => place.mutateAsync({ reason: reason.trim(), currency: currency || undefined }), "Your payouts are on hold")) close();
  };
  return (
    <Group title="Stop payouts" note={holds.length ? undefined : "If something looks wrong, or your account is about to change."}>
      {holds.length > 0 && (
        <ul className="mb-5 grid gap-5">
          {holds.map((h) => (
            <li key={h.id}>
              <p className="font-semibold">{h.currency ? `Payouts in ${currencyName[h.currency]}` : "All payouts"} on hold</p>
              <p className="mt-1 text-(--soft)">{h.byStaff ? "By BRDRS" : "By you"}, {formatLongDate(h.createdAt)}. {h.reason}</p>
              {h.byStaff
                ? <p className="mt-2 text-(--soft)">Only we can lift this one. <KitLink to="/help/contact?topic=payout" className="k-link">Contact us</KitLink></p>
                : <Btn small kind="soft" className="mt-3" busy={lift.isPending && lift.variables === h.id} onClick={() => lift.mutate(h.id, { onSuccess: () => toast("Payouts are on again") })}>Start payouts again</Btn>}
            </li>
          ))}
        </ul>
      )}
      <Failed error={lift.error} fallback="We couldn’t start them again. Try once more." />
      {!holds.some((h) => !h.currency && !h.byStaff) && <Btn kind="soft" onClick={() => setAsking(true)}>Put payouts on hold</Btn>}
      <Sheet open={asking} onClose={close} title="Put payouts on hold" actions={<><Btn busy={saving.busy} onClick={save}>Put on hold</Btn><Btn kind="soft" onClick={close}>Cancel</Btn></>}>
        <div className="k-form">
          <p className="leading-relaxed text-(--soft)">Nothing new goes out until you start payouts again. One we’ve already sent to your bank carries on. We email every owner.</p>
          {paidIn.length > 1 && (
            <Field id="hold-currency" label="Which payouts">
              <Select id="hold-currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency | "")}>
                <option value="">All of them</option>
                {paidIn.map((c) => <option key={c} value={c}>{currencyName[c]}</option>)}
              </Select>
            </Field>
          )}
          <Field id="hold-reason" label="Why" error={tried && reason.trim().length < 3 ? "Say why, in a few words." : undefined}>
            <input {...control("hold-reason", tried && reason.trim().length < 3 ? "Say why, in a few words." : undefined)} className={inputClass} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {saving.error && <Notice tone="bad" title={saving.error} alert />}
        </div>
      </Sheet>
    </Group>
  );
}

/** Asked for again before anything about where money goes is changed. */
export function OwnPassword({ value, onChange, error, missing }: { value: string; onChange: (v: string) => void; error: unknown; missing: boolean }) {
  const said = missing ? "Type your password." : hasCode(error, "WRONG_PASSWORD") ? "That password isn’t right. Try again." : undefined;
  if (hasCode(error, "NO_PASSWORD")) {
    return (
      <Notice tone="warn" title="You need a password first" alert actions={<Btn small kind="white" to="/forgot-password">Set a password</Btn>}>
        You sign in without one at the moment. We’ll email you a code to make one, then you can come back and save this.
      </Notice>
    );
  }
  return (
    <Field id="own-password" label="Your BRDRS password" error={said} hint="So we know it’s you moving the money.">
      <input {...control("own-password", said)} type="password" className={inputClass} autoComplete="current-password" maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
/** The rest of what can go wrong, which the password field doesn't say. */
const otherwise = (error: unknown) => (hasCode(error, "WRONG_PASSWORD", "NO_PASSWORD") ? null : error);

function Accounts({ settings, onEdit }: { settings: Settings; onEdit: (currency: Currency) => void }) {
  const unlink = useUnlinkPayoutAccount();
  const [removing, setRemoving] = useState<PayoutAccount | null>(null), [password, setPassword] = useState(""), [tried, setTried] = useState(false);
  // Connected, everything the business has earned in gets a row, and any other can be added.
  const rows = settings.currencyAccounts.map((c) => c.currency);
  const others = (Object.keys(currencyName) as Currency[]).filter((c) => !rows.includes(c));

  function ask(account: PayoutAccount | null) {
    unlink.reset();
    setPassword("");
    setTried(false);
    setRemoving(account);
  }

  return (
    <Group title="Your accounts" note="One for each currency you’re paid in.">
      <ul className="grid gap-4">
        {rows.map((currency) => {
          const a = settings.accounts.find((x) => x.currency === currency);
          const Icon = a?.method === "MOBILE_MONEY" ? Smartphone : Banknote;
          return (
            <li key={currency} className="k-card grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
              <span aria-hidden className="grid size-12 place-items-center rounded-full bg-(--raise) text-(--soft)"><Icon className="size-6" /></span>
              <div className="min-w-0">
                <h3 className="text-lg font-bold">{currencyName[currency]}</h3>
                {a ? (
                  <>
                    <p className="mt-1">{a.method === "BANK" ? a.bankName : `${a.mobileProvider} wallet`}, ending {last4(a.accountNumberMasked ?? a.walletPhone)}</p>
                    <p className="text-(--soft)">{a.accountHolder}</p>
                    <p className="mt-3"><Status tone={a.isVerified && !a.usableFrom ? "good" : "warn"}>{a.usableFrom ? `Can be paid from ${formatLongDate(a.usableFrom)}` : a.isVerified ? "Checked" : "Being checked"}</Status></p>
                  </>
                ) : (
                  <p className="mt-1 text-(--soft)">No account yet. Add one to be paid in {currencyName[currency]}.</p>
                )}
              </div>
              <div className="k-acts">
                <Btn small kind="soft" onClick={() => onEdit(currency)}>{a ? "Change" : "Add account"}<span className="sr-only"> for {currencyName[currency]}</span></Btn>
                {a && <Btn small kind="ghost" onClick={() => ask(a)}>Remove<span className="sr-only"> the {currencyName[currency]} account</span></Btn>}
              </div>
            </li>
          );
        })}
      </ul>
      {LIVE && (
        <div className="mt-4">
          <PillSelect label="Add an account in another currency" value="" onChange={(e) => onEdit(e.target.value as Currency)}>
            <option value="" disabled>Another currency</option>
            {others.map((c) => <option key={c} value={c}>{currencyName[c]}</option>)}
          </PillSelect>
        </div>
      )}
      <p className="mt-4 text-[15px] text-(--soft)">{LIVE && "We email every owner when these details change, and wait a few days before paying into a changed account. "}{settings.note}</p>

      <Confirm
        open={!!removing}
        onClose={() => ask(null)}
        danger
        title={`Remove this ${removing?.method === "MOBILE_MONEY" ? "wallet" : "bank account"}?`}
        action="Remove account"
        busy={unlink.isPending}
        onConfirm={() => {
          if (!removing) return;
          if (LIVE && !password) return setTried(true);
          unlink.mutate({ currency: removing.currency, password: LIVE ? password : undefined }, {
            onSuccess: () => {
              ask(null);
              toast("Account removed");
            },
            onError: () => setPassword(""),
          });
        }}
      >
        {removing && <p>We delete its details. Payouts in {currencyName[removing.currency]} wait until you add another account.</p>}
        {LIVE && removing && <div className="mt-5"><OwnPassword value={password} onChange={setPassword} error={unlink.error} missing={tried && !password && !unlink.error} /></div>}
        <div className="mt-3 empty:hidden"><Failed error={otherwise(unlink.error)} fallback="We couldn’t remove the account. Try again." /></div>
      </Confirm>
    </Group>
  );
}

/** The account for one currency. Some can go to a mobile money wallet too. */
export function AccountForm({ settings, currency, onDone, onCancel = onDone }: { settings: Settings; currency: Currency; onDone: () => void; onCancel?: () => void }) {
  const account = settings.accounts.find((a) => a.currency === currency);
  const [method, setMethod] = useState<PayoutAccount["method"]>(account?.method ?? "BANK");
  const save = useSavePayoutAccount();
  const done = () => {
    toast("Account saved");
    onDone();
  };

  return (
    <div className="k-form gap-5">
      {mobileMoney.includes(currency) && (
        <PickOne
          cols
          label="Kind of account"
          value={method}
          onPick={(id) => {
            setMethod(id);
            save.reset();
          }}
          items={[{ id: "BANK", title: "Bank account" }, { id: "MOBILE_MONEY", title: "Mobile money" }]}
        />
      )}
      {account && account.method !== method && (
        <Notice title={account.method === "BANK" ? "This replaces your bank account" : "This replaces your wallet"}>
          {currencyName[currency]} go to one place at a time.
        </Notice>
      )}
      {method === "BANK" ? (
        <BankAccountForm
          settings={settings}
          currency={currency}
          busy={save.isPending}
          error={save.error}
          onCancel={onCancel}
          onSubmit={(input) => save.mutate({ currency, input: { method: "BANK", ...input } }, { onSuccess: done })}
        />
      ) : (
        <WalletForm
          currency={currency}
          account={account}
          busy={save.isPending}
          error={save.error}
          onCancel={onCancel}
          onSubmit={(input) => save.mutate({ currency, input: { method: "MOBILE_MONEY", ...input } }, { onSuccess: done })}
        />
      )}
    </div>
  );
}

const Actions = ({ busy, onCancel }: { busy: boolean; onCancel: () => void }) => (
  <div className="k-acts mt-2">
    <Btn type="submit" busy={busy}>Save account</Btn>
    <Btn kind="soft" onClick={onCancel}>Cancel</Btn>
  </div>
);

type BankInput = { bankName: string; bankCode?: string; accountHolder: string; accountNumber: string; password?: string };
type BankErrors = Partial<Record<"bank" | "holder" | "accountNumber" | "password", string>>;

function BankAccountForm({
  settings,
  currency,
  busy,
  error,
  onCancel,
  onSubmit,
}: {
  settings: Settings;
  currency: Currency;
  busy: boolean;
  error: unknown;
  onCancel: () => void;
  onSubmit: (input: BankInput) => void;
}) {
  const account = settings.accounts.find((a) => a.currency === currency);
  const bankAccount = account?.method === "BANK" ? account : undefined;
  // NGN accounts are Nigerian: the bank comes from the provider's list (by code) and the holder's
  // name from the bank. Other currencies take a bank name and a typed holder.
  const nigerian = currency === "NGN";
  const banksQuery = useBanks();
  const [chosen, setBank] = useState((nigerian ? bankAccount?.bankCode : bankAccount?.bankName) ?? "");
  // A saved bank that has left the list has to be picked again.
  const bank = nigerian && banksQuery.data && !banksQuery.data.some((b) => b.code === chosen) ? "" : chosen;
  // A new account is likely in the same name as the NGN one.
  const ngnHolder = settings.accounts.find((a) => a.currency === "NGN")?.accountHolder;
  const [holder, setHolder] = useState(account?.accountHolder ?? ngnHolder ?? "");
  const [accountNumber, setAccountNumber] = useState(""), [password, setPassword] = useState("");
  const [errors, setErrors] = useState<BankErrors>({});
  const digits = accountNumber.replace(/\s/g, "");
  const lookup = useAccountName(nigerian ? bank : "", digits);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found: BankErrors = {};
    if (bank.trim().length < 2) found.bank = nigerian || !LIVE ? "Choose a bank." : "Type the name of the bank.";
    if (LIVE && !password) found.password = "Type your password.";
    if (nigerian) {
      if (!/^\d{10}$/.test(digits)) found.accountNumber = "Enter all 10 digits.";
    } else {
      if (holder.trim().length < 2) found.holder = "Enter the name on the account.";
      if (!/^\d{6,20}$/.test(digits)) found.accountNumber = "Enter the full number: 6 to 20 digits.";
    }
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return focusFirstError(form);
    if (nigerian) {
      // No name yet: the status line says it's being looked up, or why it wasn't found.
      if (!lookup.data) return;
      const name = banksQuery.data?.find((b) => b.code === bank)?.name ?? bankAccount?.bankName ?? "";
      onSubmit({ bankName: name, bankCode: bank, accountHolder: lookup.data.accountName, accountNumber: digits, password: password || undefined });
    } else {
      onSubmit({ bankName: bank.trim(), accountHolder: holder.trim(), accountNumber: digits, password: password || undefined });
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="k-form">
      <Field
        id="bank"
        label="Bank"
        error={errors.bank}
        // Accounts saved before the bank list have a name but no code, and some banks have closed since.
        hint={nigerian && bankAccount && !bank && !banksQuery.isPending ? `Pick ${bankAccount.bankName} from the list to change it.` : undefined}
      >
        {LIVE && !nigerian ? <input {...control("bank", errors.bank)} className={inputClass} autoComplete="off" maxLength={100} value={bank} onChange={(e) => setBank(e.target.value)} /> : <Select {...control("bank", errors.bank)} value={bank} disabled={nigerian && !banksQuery.data} onChange={(e) => setBank(e.target.value)}>
          <option value="" disabled>{nigerian && banksQuery.isPending ? "Loading banks…" : "Choose a bank"}</option>
          {nigerian
            ? banksQuery.data?.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)
            : withSaved(banks, bankAccount?.bankName).map((b) => <option key={b} value={b}>{b}</option>)}
        </Select>}
      </Field>
      {nigerian && banksQuery.isError && (
        <Notice tone="bad" alert title="We couldn’t load the list of banks" actions={<Btn small kind="white" onClick={() => banksQuery.refetch()}>Try again</Btn>}>
          {errorMessage(banksQuery.error, "Check your connection.")}
        </Notice>
      )}
      <Field
        id="account-number"
        label="Account number"
        error={errors.accountNumber}
        // BRDRS only sends back the last 4 digits, and needs the whole number to save.
        hint={bankAccount ? `We only keep the last four, ${last4(bankAccount.accountNumberMasked)}, on show. Type the full number again to change anything.` : undefined}
      >
        <input
          {...control("account-number", errors.accountNumber)}
          className={inputClass}
          inputMode="numeric"
          autoComplete="off"
          maxLength={nigerian ? 13 : 24} // the digits, with room for spaces
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
        />
      </Field>
      {nigerian ? (
        <AccountName lookup={lookup} />
      ) : (
        <Field id="account-holder" label="Name on the account" error={errors.holder} hint="Exactly as your bank has it.">
          <input
            {...control("account-holder", errors.holder)}
            className={inputClass}
            autoComplete="organization"
            maxLength={150}
            value={holder}
            onChange={(e) => setHolder(e.target.value)}
          />
        </Field>
      )}
      {LIVE && <OwnPassword value={password} onChange={setPassword} error={error} missing={!!errors.password && !password} />}
      <Failed error={otherwise(error)} fallback="We couldn’t save the account. Try again." />
      <Actions busy={busy} onCancel={onCancel} />
    </form>
  );
}

// The NGN account's holder, as the bank has it. Shown once the bank and number are filled in.
function AccountName({ lookup }: { lookup: ReturnType<typeof useAccountName> }) {
  return (
    <p role="status" className={lookup.isError ? "text-(--bad)" : "text-(--soft)"}>
      {lookup.data ? (
        <>Name on the account: <b className="font-semibold text-(--text)">{lookup.data.accountName}</b></>
      ) : lookup.fetchStatus === "fetching" ? (
        "Looking up the name…"
      ) : lookup.isError ? (
        <>
          {errorMessage(lookup.error, "We couldn’t find this account. Check the bank and number.")}
          {LIVE && <>. Check the bank and number, or <button type="button" className="font-semibold underline" onClick={() => lookup.refetch()}>ask the bank again</button>.</>}
        </>
      ) : (
        "Your bank tells us the name once you’ve typed the number."
      )}
    </p>
  );
}

type WalletInput = { mobileProvider: string; walletPhone: string; accountHolder: string; password?: string };
type WalletErrors = Partial<Record<"provider" | "phone" | "holder" | "password", string>>;

function WalletForm({
  currency,
  account,
  busy,
  error,
  onCancel,
  onSubmit,
}: {
  currency: Currency;
  account: PayoutAccount | undefined;
  busy: boolean;
  error: unknown;
  onCancel: () => void;
  onSubmit: (input: WalletInput) => void;
}) {
  const stored = account?.method === "MOBILE_MONEY" ? account : undefined;
  const [provider, setProvider] = useState(stored?.mobileProvider ?? "");
  // Nigerian numbers are typed without the +234. Any other country's needs its own code.
  const nigerian = currency === "NGN", [password, setPassword] = useState("");
  const [phone, setPhone] = useState(LIVE ? "" : (stored?.walletPhone?.replace(/^\+234/, "") ?? "")); // connected, it's typed in full each time, as a bank number is
  const [holder, setHolder] = useState(account?.accountHolder ?? "");
  const [errors, setErrors] = useState<WalletErrors>({});

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // Drop spaces, and the leading 0 of a number written the local way (0812…).
    const digits = phone.replace(/\s/g, "").replace(/^0(?=\d{10}$)/, "");
    const found: WalletErrors = {};
    if (provider.trim().length < 2) found.provider = nigerian ? "Choose one." : "Type the name of the network.";
    if (nigerian ? !/^\d{10}$/.test(digits) : !/^\+\d{7,15}$/.test(digits)) found.phone = nigerian ? "Enter the 10 digits after +234." : "Start with the country code, such as +233.";
    if (LIVE && !password) found.password = "Type your password.";
    if (holder.trim().length < 2) found.holder = "Enter the name on the wallet.";
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return focusFirstError(form);
    onSubmit({ mobileProvider: provider.trim(), walletPhone: nigerian ? `+234${digits}` : digits, accountHolder: holder.trim(), password: password || undefined });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="k-form">
      <Field id="wallet-provider" label="Network" error={errors.provider}>
        {!nigerian ? <input {...control("wallet-provider", errors.provider)} className={inputClass} autoComplete="off" maxLength={60} value={provider} onChange={(e) => setProvider(e.target.value)} /> : <Select {...control("wallet-provider", errors.provider)} value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="" disabled>Choose a network</option>
          {withSaved(walletProviders, stored?.mobileProvider).map((p) => <option key={p} value={p}>{p}</option>)}
        </Select>}
      </Field>
      <Field id="wallet-phone" label="Phone number" error={errors.phone} hint={LIVE && stored ? `Now the one ending ${last4(stored.walletPhone)}. Type the full number again to change anything.` : undefined}>
        <div className="relative">
          {nigerian && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-(--soft)" aria-hidden>+234</span>}
          <input
            {...control("wallet-phone", errors.phone)}
            type="tel"
            inputMode="numeric"
            autoComplete={nigerian ? "tel-national" : "tel"}
            className={`${inputClass} ${nigerian ? "pl-16!" : ""}`}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      </Field>
      <Field id="wallet-holder" label="Name on the wallet" error={errors.holder}>
        <input
          {...control("wallet-holder", errors.holder)}
          className={inputClass}
          maxLength={150}
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
        />
      </Field>
      {LIVE && <OwnPassword value={password} onChange={setPassword} error={error} missing={!!errors.password && !password} />}
      <Failed error={otherwise(error)} fallback="We couldn’t save the wallet. Try again." />
      <Actions busy={busy} onCancel={onCancel} />
    </form>
  );
}
