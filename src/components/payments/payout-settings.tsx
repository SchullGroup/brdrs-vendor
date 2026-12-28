"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Banknote, Smartphone } from "lucide-react";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { Failed, Group, Loaded, Split } from "@/components/parts";
import { useFixed } from "@/features/selling/payments/data";
import { Btn, Confirm, Notice, Page, PickOne, Sheet, Status } from "@/kit/kit";
import { toast } from "@/kit/toast";
import { errorMessage } from "@/lib/api/client";
import { useMe } from "@/lib/api/me";
import {
  nextPayoutDate,
  useAccountName,
  useBanks,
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
import { formatFullDate, formatMoney } from "@/lib/format";
import { banks, walletProviders } from "@/store/vendor-store";

const schedules: { id: PayoutSchedule; title: string }[] = [
  { id: "DAILY", title: "Every day" },
  { id: "WEEKLY", title: "Once a week" },
  { id: "MONTHLY", title: "Once a month" },
];
const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]; // payoutDay 1–7
const monthDays = Array.from({ length: 28 }, (_, i) => i + 1); // every month has them
const currencyName: Record<Currency, string> = {
  NGN: "Nigerian naira",
  USD: "US dollars",
  GBP: "British pounds",
  EUR: "Euros",
};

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
  const fixed = useFixed();
  const failed = usePayouts(1, 20).data?.payouts.find((p) => p.status === "FAILED");

  return (
    <Page back={{ to: "/payments/payouts", label: "Payouts" }} title="Payout settings" intro="Where we send your money, and how often.">
      {failed && !fixed && (
        <Notice tone="bad" title={`Payout ${failed.reference} came back`} actions={<Btn small kind="white" to="/payments/fix">Fix payout details</Btn>}>
          Your bank sent {formatMoney(failed.netAmount, failed.currency)} back to us. Check the account before the next one goes out.
        </Notice>
      )}
      <Loaded query={settings} what="your payout settings">
        {(data) => (
          <>
            <Split aside={<Schedule settings={data} />}>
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
          save.mutate(schedule, { onSuccess: () => setSaved(true) });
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
        <Field id="settlement-currency" label="Pay me in">
          <Select id="settlement-currency" value={schedule.settlementCurrency} onChange={(e) => change({ settlementCurrency: e.target.value as Currency })}>
            {settings.currencyAccounts.map(({ currency }) => <option key={currency} value={currency}>{currencyName[currency]} ({currency})</option>)}
          </Select>
        </Field>
        <p aria-live="polite" className="leading-relaxed text-(--soft)">
          Next payout: <b className="font-semibold text-(--text)">{formatFullDate(nextPayoutDate(today, schedule.schedule, schedule.payoutDay))}</b>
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

function Accounts({ settings, onEdit }: { settings: Settings; onEdit: (currency: Currency) => void }) {
  const unlink = useUnlinkPayoutAccount();
  const [removing, setRemoving] = useState<PayoutAccount | null>(null);

  function ask(account: PayoutAccount | null) {
    unlink.reset();
    setRemoving(account);
  }

  return (
    <Group title="Your accounts" note="One for each currency you’re paid in.">
      <ul className="grid gap-4">
        {settings.currencyAccounts.map(({ currency }) => {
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
                    <p className="mt-3"><Status tone={a.isVerified ? "good" : "warn"}>{a.isVerified ? "Checked" : "Being checked"}</Status></p>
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
      <p className="mt-4 text-[15px] text-(--soft)">{settings.note}</p>

      <Confirm
        open={!!removing}
        onClose={() => ask(null)}
        danger
        title={`Remove this ${removing?.method === "MOBILE_MONEY" ? "wallet" : "bank account"}?`}
        action="Remove account"
        busy={unlink.isPending}
        onConfirm={() =>
          removing &&
          unlink.mutate(removing.currency, {
            onSuccess: () => {
              setRemoving(null);
              toast("Account removed");
            },
          })
        }
      >
        {removing && <p>We delete its details. Payouts in {currencyName[removing.currency]} wait until you add another account.</p>}
        <div className="mt-3 empty:hidden"><Failed error={unlink.error} fallback="We couldn’t remove the account. Try again." /></div>
      </Confirm>
    </Group>
  );
}

/** The account for one currency. Naira can go to a mobile money wallet too. */
function AccountForm({ settings, currency, onDone }: { settings: Settings; currency: Currency; onDone: () => void }) {
  const account = settings.accounts.find((a) => a.currency === currency);
  const [method, setMethod] = useState<PayoutAccount["method"]>(account?.method ?? "BANK");
  const save = useSavePayoutAccount();
  const done = () => {
    toast("Account saved");
    onDone();
  };

  return (
    <div className="k-form gap-5">
      {currency === "NGN" && (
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
          onCancel={onDone}
          onSubmit={(input) => save.mutate({ currency, input: { method: "BANK", ...input } }, { onSuccess: done })}
        />
      ) : (
        <WalletForm
          account={account}
          busy={save.isPending}
          error={save.error}
          onCancel={onDone}
          onSubmit={(input) => save.mutate({ currency: "NGN", input: { method: "MOBILE_MONEY", ...input } }, { onSuccess: done })}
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

type BankInput = { bankName: string; bankCode?: string; accountHolder: string; accountNumber: string };
type BankErrors = Partial<Record<"bank" | "holder" | "accountNumber", string>>;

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
  const [bank, setBank] = useState((nigerian ? bankAccount?.bankCode : bankAccount?.bankName) ?? "");
  // A new account is likely in the same name as the NGN one.
  const ngnHolder = settings.accounts.find((a) => a.currency === "NGN")?.accountHolder;
  const [holder, setHolder] = useState(account?.accountHolder ?? ngnHolder ?? "");
  const [accountNumber, setAccountNumber] = useState("");
  const [errors, setErrors] = useState<BankErrors>({});
  const digits = accountNumber.replace(/\s/g, "");
  const lookup = useAccountName(nigerian ? bank : "", digits);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const found: BankErrors = {};
    if (!bank) found.bank = "Choose a bank.";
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
      onSubmit({ bankName: name, bankCode: bank, accountHolder: lookup.data.accountName, accountNumber: digits });
    } else {
      onSubmit({ bankName: bank, accountHolder: holder.trim(), accountNumber: digits });
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="k-form">
      <Field
        id="bank"
        label="Bank"
        error={errors.bank}
        // Accounts saved before the bank list have a name but no code.
        hint={nigerian && bankAccount && !bankAccount.bankCode && !bank ? `Pick ${bankAccount.bankName} from the list to change it.` : undefined}
      >
        <Select {...control("bank", errors.bank)} value={bank} disabled={nigerian && !banksQuery.data} onChange={(e) => setBank(e.target.value)}>
          <option value="" disabled>{nigerian && banksQuery.isPending ? "Loading banks…" : "Choose a bank"}</option>
          {nigerian
            ? banksQuery.data?.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)
            : withSaved(banks, bankAccount?.bankName).map((b) => <option key={b} value={b}>{b}</option>)}
        </Select>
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
      <Failed error={error} fallback="We couldn’t save the account. Try again." />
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
        errorMessage(lookup.error, "We couldn’t find this account. Check the bank and number.")
      ) : (
        "Your bank tells us the name once you’ve typed the number."
      )}
    </p>
  );
}

type WalletInput = { mobileProvider: string; walletPhone: string; accountHolder: string };
type WalletErrors = Partial<Record<"provider" | "phone" | "holder", string>>;

function WalletForm({
  account,
  busy,
  error,
  onCancel,
  onSubmit,
}: {
  account: PayoutAccount | undefined;
  busy: boolean;
  error: unknown;
  onCancel: () => void;
  onSubmit: (input: WalletInput) => void;
}) {
  const stored = account?.method === "MOBILE_MONEY" ? account : undefined;
  const [provider, setProvider] = useState(stored?.mobileProvider ?? "");
  const [phone, setPhone] = useState(stored?.walletPhone?.replace(/^\+234/, "") ?? ""); // the digits after +234
  const [holder, setHolder] = useState(account?.accountHolder ?? "");
  const [errors, setErrors] = useState<WalletErrors>({});

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // Drop spaces, and the leading 0 of a number written the local way (0812…).
    const digits = phone.replace(/\s/g, "").replace(/^0(?=\d{10}$)/, "");
    const found: WalletErrors = {};
    if (!provider) found.provider = "Choose one.";
    if (!/^\d{10}$/.test(digits)) found.phone = "Enter the 10 digits after +234.";
    if (holder.trim().length < 2) found.holder = "Enter the name on the wallet.";
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return focusFirstError(form);
    onSubmit({ mobileProvider: provider, walletPhone: `+234${digits}`, accountHolder: holder.trim() });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="k-form">
      <Field id="wallet-provider" label="Network" error={errors.provider}>
        <Select {...control("wallet-provider", errors.provider)} value={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="" disabled>Choose a network</option>
          {withSaved(walletProviders, stored?.mobileProvider).map((p) => <option key={p} value={p}>{p}</option>)}
        </Select>
      </Field>
      <Field id="wallet-phone" label="Phone number" error={errors.phone}>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-(--soft)" aria-hidden>+234</span>
          <input
            {...control("wallet-phone", errors.phone)}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            className={`${inputClass} pl-16!`}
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
      <Failed error={error} fallback="We couldn’t save the wallet. Try again." />
      <Actions busy={busy} onCancel={onCancel} />
    </form>
  );
}
