"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { control, Field, inputClass, Select } from "@/components/listing/form-controls";
import { formatFullDate } from "@/lib/format";
import { currencyLabel, payoutFrequencyLabel, weekdayLabel } from "@/lib/labels";
import { currentPayoutAccount, nextPayoutDate } from "@/lib/payments";
import {
  banks,
  currencies,
  useVendorStore,
  walletProviders,
  weekdays,
  type Currency,
  type PayoutFrequency,
  type PayoutSchedule,
  type Weekday,
} from "@/store/vendor-store";

const card = "rounded-lg border border-line bg-white p-6";
const primaryClass = "rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90";
const buttonClass = "rounded-md border border-line bg-white px-4 py-2.5 text-[15px] font-medium hover:bg-subtle";
const checkboxClass = "size-4 shrink-0 accent-brand";
const segmentClass = (active: boolean) =>
  `rounded-md border px-4 py-2 text-[15px] ${
    active ? "border-brand bg-brand-soft font-medium text-brand" : "border-line hover:bg-subtle"
  }`;

const frequencies = Object.keys(payoutFrequencyLabel) as PayoutFrequency[];
const payoutWeekdays = weekdays.slice(0, 5); // Monday to Friday
const monthDays = Array.from({ length: 28 }, (_, i) => i + 1); // every month has them

type AccountKind = "bank" | "mobile_money";

const last4 = (digits: string) => digits.slice(-4);
// "+2348123456789" → "+234 812 345 6789"
const formatPhone = (phone: string) => phone.replace(/^\+234(\d{3})(\d{3})(\d{4})$/, "+234 $1 $2 $3");

// Moves focus to the first field with an error, once the errors have rendered.
function focusFirstError(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

export function PayoutSettings() {
  // Bumped on Save, so the schedule form remounts with the stored values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  // Next keeps this page alive while hidden (docs: guides/preserving-ui-state); a "saved" from before would be stale.
  useLayoutEffect(() => () => setSaved(false), []);
  const [kind, setKind] = useState<AccountKind>("bank");
  const [bankCurrency, setBankCurrency] = useState<Currency>("NGN");

  function editBankAccount(currency: Currency) {
    flushSync(() => {
      setKind("bank");
      setBankCurrency(currency);
    });
    document.getElementById("bank")?.focus();
  }

  return (
    <>
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-[30px] leading-none font-semibold">Payout Settings</h1>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-success">
            {saved && "Settings saved"}
          </p>
          <button type="submit" form="payout-schedule-form" className={primaryClass}>
            Save settings
          </button>
        </div>
      </div>

      {/* Two columns from xl: below that the forms need the full width. */}
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          <ScheduleForm
            key={resets}
            onEdit={() => setSaved(false)}
            onSaved={() => {
              setResets((n) => n + 1);
              setSaved(true);
            }}
          />
          <LinkedAccount kind={kind} currency={bankCurrency} onKind={setKind} onCurrency={setBankCurrency} />
        </div>
        <div className="flex flex-col gap-5">
          <MobileMoney />
          <CurrencyAccounts onEditBankAccount={editBankAccount} />
        </div>
      </div>
    </>
  );
}

function ScheduleForm({ onEdit, onSaved }: { onEdit: () => void; onSaved: () => void }) {
  const stored = useVendorStore((s) => s.payoutSettings.schedule);
  const savePayoutSchedule = useVendorStore((s) => s.savePayoutSchedule);
  const [schedule, setSchedule] = useState(stored);

  function change(patch: Partial<PayoutSchedule>) {
    setSchedule((s) => ({ ...s, ...patch }));
    onEdit();
  }

  return (
    <form
      id="payout-schedule-form"
      onSubmit={(e) => {
        e.preventDefault();
        savePayoutSchedule(schedule);
        onSaved();
      }}
      className={card}
    >
      <h2 className="text-lg font-semibold">Payout schedule</h2>
      <div role="group" aria-label="Payout frequency" className="mt-5 flex flex-wrap gap-2">
        {frequencies.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={schedule.frequency === f}
            onClick={() => change({ frequency: f })}
            className={segmentClass(schedule.frequency === f)}
          >
            {payoutFrequencyLabel[f]}
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {schedule.frequency === "weekly" && (
          <Field id="payout-day" label="Payout day">
            <Select
              id="payout-day"
              value={schedule.weekday}
              onChange={(e) => change({ weekday: e.target.value as Weekday })}
            >
              {payoutWeekdays.map((d) => (
                <option key={d} value={d}>
                  {weekdayLabel[d]}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {schedule.frequency === "monthly" && (
          <Field id="payout-day" label="Payout day">
            <Select
              id="payout-day"
              value={schedule.monthDay}
              onChange={(e) => change({ monthDay: Number(e.target.value) })}
            >
              {monthDays.map((n) => (
                <option key={n} value={n}>
                  Day {n} of the month
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field id="settlement-currency" label="Settlement currency">
          {/* NGN only until it's clear what settling in USD would mean (.scratch/payments/spec.md). */}
          <Select id="settlement-currency" defaultValue="NGN">
            <option value="NGN">NGN — {currencyLabel.NGN}</option>
          </Select>
        </Field>
      </div>
      <p className="mt-5 text-sm text-muted">Next scheduled payout: {formatFullDate(nextPayoutDate(schedule))}.</p>
    </form>
  );
}

function LinkedAccount({
  kind,
  currency,
  onKind,
  onCurrency,
}: {
  kind: AccountKind;
  currency: Currency;
  onKind: (kind: AccountKind) => void;
  onCurrency: (currency: Currency) => void;
}) {
  const hasWallet = useVendorStore((s) => s.payoutSettings.mobileWallet !== null);
  // Bumped on Cancel and Update, so the form remounts with the stored values.
  const [resets, setResets] = useState(0);
  const [saved, setSaved] = useState(false);
  useLayoutEffect(() => () => setSaved(false), []);

  const formProps = {
    onEdit: () => setSaved(false),
    onSaved: () => {
      setResets((n) => n + 1);
      setSaved(true);
    },
  };

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Edit linked bank account</h2>
      <div role="group" aria-label="Account type" className="mt-5 flex flex-wrap gap-2">
        {(
          [
            ["bank", "Bank account"],
            ["mobile_money", "Mobile money"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => {
              onKind(k);
              setSaved(false);
            }}
            className={segmentClass(kind === k)}
          >
            {label}
          </button>
        ))}
      </div>

      {kind === "bank" ? (
        <BankAccountForm
          key={`${currency}-${resets}`}
          currency={currency}
          onCurrency={(c) => {
            onCurrency(c);
            setSaved(false);
          }}
          {...formProps}
        />
      ) : (
        <WalletDestinationForm key={resets} {...formProps} />
      )}

      {(kind === "bank" || hasWallet) && (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <p role="status" className="mr-auto text-sm text-success">
            {saved && "Account updated"}
          </p>
          <button
            type="button"
            onClick={() => {
              setResets((n) => n + 1);
              setSaved(false);
            }}
            className={buttonClass}
          >
            Cancel
          </button>
          <button type="submit" form="linked-account-form" className={primaryClass}>
            Update account
          </button>
        </div>
      )}
    </section>
  );
}

type BankErrors = Partial<Record<"bank" | "holder" | "accountNumber" | "useForPayouts", string>>;

function BankAccountForm({
  currency,
  onCurrency,
  onEdit,
  onSaved,
}: {
  currency: Currency;
  onCurrency: (currency: Currency) => void;
  onEdit: () => void;
  onSaved: () => void;
}) {
  const stored = useVendorStore((s) => s.payoutSettings.bankAccounts[currency]);
  const ngnHolder = useVendorStore((s) => s.payoutSettings.bankAccounts.NGN?.holder);
  const ngnDestination = useVendorStore((s) => s.payoutSettings.ngnDestination);
  const hasWallet = useVendorStore((s) => s.payoutSettings.mobileWallet !== null);
  const saveBankAccount = useVendorStore((s) => s.saveBankAccount);
  const saveNgnDestination = useVendorStore((s) => s.saveNgnDestination);
  const [bank, setBank] = useState(stored?.bank ?? "");
  const [holder, setHolder] = useState(stored?.holder ?? ngnHolder ?? ""); // a new account is likely in the same name
  const [accountNumber, setAccountNumber] = useState(""); // "" keeps the saved number
  const [useForPayouts, setUseForPayouts] = useState(ngnDestination === "bank");
  const [errors, setErrors] = useState<BankErrors>({});

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const digits = accountNumber.replace(/\s/g, "");
    const found: BankErrors = {};
    if (!bank) found.bank = "Choose a bank.";
    if (!holder.trim()) found.holder = "Enter the account holder's name.";
    if ((digits || !stored) && !/^\d{10}$/.test(digits)) found.accountNumber = "Enter the 10-digit account number.";
    if (currency === "NGN" && !useForPayouts && !hasWallet) {
      found.useForPayouts = "Link a mobile-money wallet before you stop using this account for NGN payouts.";
    }
    // Render the errors now, so focus can move to the first one.
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return focusFirstError(form);

    const account = { bank, holder: holder.trim(), accountNumber: digits || stored?.accountNumber || "" };
    const changed =
      !stored || account.bank !== stored.bank || account.holder !== stored.holder || account.accountNumber !== stored.accountNumber;
    // BRDRS checks a new or changed account before paying into it.
    if (changed) saveBankAccount(currency, { ...account, verified: false });
    if (currency === "NGN") saveNgnDestination(useForPayouts ? "bank" : "mobile_money");
    onSaved();
  }

  return (
    <form id="linked-account-form" noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
      <Field id="bank" label="Bank" error={errors.bank}>
        <Select
          {...control("bank", errors.bank)}
          value={bank}
          onChange={(e) => {
            setBank(e.target.value);
            onEdit();
          }}
        >
          <option value="" disabled>
            Select bank
          </option>
          {banks.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="account-holder" label="Account holder" error={errors.holder}>
        <input
          {...control("account-holder", errors.holder)}
          className={inputClass}
          autoComplete="organization"
          value={holder}
          onChange={(e) => {
            setHolder(e.target.value);
            onEdit();
          }}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="account-number" label="Account number" error={errors.accountNumber}>
          <input
            {...control("account-number", errors.accountNumber)}
            className={inputClass}
            inputMode="numeric"
            autoComplete="off"
            maxLength={13} // 10 digits, with room for spaces
            placeholder={stored ? `••••••${last4(stored.accountNumber)}` : "10-digit account number"}
            value={accountNumber}
            onChange={(e) => {
              setAccountNumber(e.target.value);
              onEdit();
            }}
          />
          {stored && !errors.accountNumber && (
            <p className="mt-1.5 text-sm text-muted">Leave blank to keep this account number.</p>
          )}
        </Field>
        <Field id="account-currency" label="Account currency">
          {/* Each currency has its own account, so switching loads that currency's account. */}
          <Select id="account-currency" value={currency} onChange={(e) => onCurrency(e.target.value as Currency)}>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {stored &&
        (stored.verified ? (
          <p className="text-sm font-medium text-success">Account verified</p>
        ) : (
          <p className="text-sm font-medium text-warning">Verification pending</p>
        ))}

      {/* USD payouts always go to the USD bank account; only NGN can go to a wallet. */}
      {currency === "NGN" && (
        <div>
          <label className="flex items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              className={checkboxClass}
              {...control("use-for-payouts", errors.useForPayouts)}
              checked={useForPayouts}
              onChange={(e) => {
                setUseForPayouts(e.target.checked);
                onEdit();
              }}
            />
            Use this account for NGN payouts
          </label>
          {errors.useForPayouts && (
            <p id="use-for-payouts-error" className="mt-1.5 text-sm text-red-600">
              {errors.useForPayouts}
            </p>
          )}
        </div>
      )}
    </form>
  );
}

function WalletDestinationForm({ onEdit, onSaved }: { onEdit: () => void; onSaved: () => void }) {
  const wallet = useVendorStore((s) => s.payoutSettings.mobileWallet);
  const ngnDestination = useVendorStore((s) => s.payoutSettings.ngnDestination);
  const saveNgnDestination = useVendorStore((s) => s.saveNgnDestination);
  const [useForPayouts, setUseForPayouts] = useState(ngnDestination === "mobile_money");

  if (!wallet) {
    return (
      <p className="mt-5 text-[15px] text-muted">
        No wallet linked yet. Link one under Mobile money option, then choose it here.
      </p>
    );
  }

  return (
    <form
      id="linked-account-form"
      onSubmit={(e) => {
        e.preventDefault();
        // NGN always has a bank account, so turning the wallet off sends payouts there.
        saveNgnDestination(useForPayouts ? "mobile_money" : "bank");
        onSaved();
      }}
      className="mt-5 flex flex-col gap-5"
    >
      <p className="text-[15px]">
        {wallet.provider} · {formatPhone(wallet.phone)} · {wallet.holder}
      </p>
      <label className="flex items-center gap-3 text-[15px]">
        <input
          type="checkbox"
          className={checkboxClass}
          checked={useForPayouts}
          onChange={(e) => {
            setUseForPayouts(e.target.checked);
            onEdit();
          }}
        />
        Use this wallet for NGN payouts
      </label>
    </form>
  );
}

type WalletErrors = Partial<Record<"provider" | "phone" | "holder", string>>;

function MobileMoney() {
  const stored = useVendorStore((s) => s.payoutSettings.mobileWallet);
  const bankHolder = useVendorStore((s) => s.payoutSettings.bankAccounts.NGN?.holder);
  const linkMobileWallet = useVendorStore((s) => s.linkMobileWallet);
  const [provider, setProvider] = useState(stored?.provider ?? "");
  const [phone, setPhone] = useState(stored ? stored.phone.slice(4) : ""); // the digits after +234
  const [holder, setHolder] = useState(stored?.holder ?? bankHolder ?? "");
  const [errors, setErrors] = useState<WalletErrors>({});
  const [saved, setSaved] = useState(false);
  useLayoutEffect(() => () => setSaved(false), []);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // Drop spaces, and the leading 0 of a number written the local way (0812…).
    const digits = phone.replace(/\s/g, "").replace(/^0(?=\d{10}$)/, "");
    const found: WalletErrors = {};
    if (!provider) found.provider = "Choose a provider.";
    if (!/^\d{10}$/.test(digits)) found.phone = "Enter the 10 digits after +234.";
    if (!holder.trim()) found.holder = "Enter the wallet holder's name.";
    flushSync(() => setErrors(found));
    if (Object.keys(found).length > 0) return focusFirstError(form);

    linkMobileWallet({ provider, phone: `+234${digits}`, holder: holder.trim() });
    setPhone(digits);
    setSaved(true);
  }

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Mobile money option</h2>
      <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
        <Field id="wallet-provider" label="Provider" error={errors.provider}>
          <Select
            {...control("wallet-provider", errors.provider)}
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setSaved(false);
            }}
          >
            <option value="" disabled>
              Select provider
            </option>
            {walletProviders.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="wallet-phone" label="Wallet phone number" error={errors.phone}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px]" aria-hidden>
              +234
            </span>
            <input
              {...control("wallet-phone", errors.phone)}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              className={`${inputClass} pl-14`}
              value={phone}
              onChange={(e) => {
              setPhone(e.target.value);
              setSaved(false);
            }}
            />
          </div>
        </Field>
        <Field id="wallet-holder" label="Wallet holder" error={errors.holder}>
          <input
            {...control("wallet-holder", errors.holder)}
            className={inputClass}
            value={holder}
            onChange={(e) => {
              setHolder(e.target.value);
              setSaved(false);
            }}
          />
        </Field>
        <Field id="wallet-currency" label="Currency">
          {/* Mobile-money wallets hold naira only. */}
          <Select id="wallet-currency" defaultValue="NGN">
            <option value="NGN">NGN</option>
          </Select>
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={buttonClass}>
            {stored ? "Update wallet" : "Link mobile-money wallet"}
          </button>
          <p role="status" className="text-sm text-success">
            {saved && "Wallet saved"}
          </p>
        </div>
      </form>
      <p className="mt-5 text-sm text-muted">
        Choose Mobile money to make a linked wallet your payout destination.
      </p>
    </section>
  );
}

function CurrencyAccounts({ onEditBankAccount }: { onEditBankAccount: (currency: Currency) => void }) {
  const settings = useVendorStore((s) => s.payoutSettings);
  const ngn = currentPayoutAccount(settings);
  const ngnBank = settings.bankAccounts.NGN;
  const usd = settings.bankAccounts.USD;
  const pending = <span className="text-warning"> · Verification pending</span>;

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Currency accounts</h2>
      <div className="mt-5 flex flex-col gap-4 text-[15px]">
        <p>
          NGN: {ngn.kind === "mobile_money" ? `${ngn.name} wallet` : ngn.name} · {ngn.last4}
          {ngn.kind === "bank" && !ngnBank?.verified && pending}
        </p>
        <p>
          USD: {usd ? `${usd.bank} · ${last4(usd.accountNumber)}` : "No linked account"}
          {usd && !usd.verified && pending}
        </p>
      </div>
      <button type="button" onClick={() => onEditBankAccount("USD")} className={`mt-5 ${buttonClass}`}>
        {usd ? "Edit USD bank account" : "Link USD bank account"}
      </button>
      <p className="mt-5 text-sm text-muted">
        USD transactions are settled separately. They are not combined with NGN payouts.
      </p>
    </section>
  );
}
