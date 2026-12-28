import { Plus, X } from "lucide-react";

/* The kit's field, for forms that hold their own ids, errors and focus. */
export const inputClass =
  "min-h-12.5 w-full rounded-[14px] border-[1.5px] border-transparent bg-(--raise) px-4 py-3 text-base text-(--text) transition-colors focus-visible:border-(--ink) focus-visible:outline-0 disabled:opacity-60 aria-invalid:border-(--bad) in-data-[theme=light]:bg-(--surface) in-data-[theme=light]:not-aria-invalid:not-focus-visible:border-(--line-2)";

export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="k-field content-start" data-bad={error ? "" : undefined}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <span id={`${id}-error`} className="err">
          {error}
        </span>
      ) : (
        hint && <span className="hint">{hint}</span>
      )}
    </div>
  );
}

// Props that connect an input to its label and error message.
export const control = (id: string, error?: string) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : undefined,
});

export const Select = (props: React.ComponentProps<"select">) => (
  <div className="k-field">
    <select {...props} />
  </div>
);

// Times ("HH:mm") picked one per time input, such as a tour's departures. An empty input is a
// time not picked yet; pickedTimes() leaves it out.
export function TimeList({
  label,
  times,
  onChange,
  max,
  invalid,
  describedBy,
}: {
  label: string; // names each input for screen readers: "Departure time 2"
  times: string[];
  onChange: (times: string[]) => void;
  max: number;
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {times.map((time, i) => (
        <div key={i} className="flex items-center">
          <input
            type="time"
            aria-label={`${label} ${i + 1}`}
            aria-invalid={invalid && !time ? true : undefined}
            aria-describedby={describedBy}
            className={`${inputClass} w-34! rounded-r-none!`}
            value={time}
            onChange={(e) => onChange(times.map((t, j) => (j === i ? e.target.value : t)))}
          />
          <button
            type="button"
            aria-label={`Remove ${label.toLowerCase()} ${time || i + 1}`}
            onClick={() => onChange(times.filter((_, j) => j !== i))}
            className="grid min-h-12.5 w-11 cursor-pointer place-items-center rounded-r-[14px] bg-(--raise) text-(--soft) hover:bg-(--line-2) hover:text-(--text)"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
      {times.length < max && (
        <button
          type="button"
          aria-invalid={invalid && times.length === 0 ? true : undefined}
          aria-describedby={describedBy}
          onClick={() => onChange([...times, ""])}
          className="k-btn soft min-h-12.5 aria-invalid:shadow-[inset_0_0_0_1.5px_var(--bad)]"
        >
          <Plus className="size-4" aria-hidden />
          Add time
        </button>
      )}
    </div>
  );
}

// The picked times, sorted and without repeats.
export const pickedTimes = (times: string[]) => [...new Set(times.filter(Boolean))].sort();

type AmountOptions = { decimals?: boolean; range?: boolean };

// "500000" → "500,000". `decimals` keeps up to 2 decimal places; `range` allows one "-", as in
// "10,000-20,000". Anything else typed is dropped.
export function groupAmount(text: string, { decimals = false, range = false }: AmountOptions = {}) {
  const dropped = new RegExp(`[^\\d${decimals ? "." : ""}${range ? "-" : ""}]`, "g");
  return text
    .replace(dropped, "")
    .split("-")
    .slice(0, 2)
    .map((part) => {
      const [whole, ...fraction] = part.split(".");
      const grouped = whole.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      return fraction.length ? `${grouped}.${fraction.join("").slice(0, 2)}` : grouped;
    })
    .join("-");
}

// A text input for amounts that adds thousands separators as you type (see groupAmount). The caret
// stays after the same character, so editing mid-number doesn't jump to the end as commas move.
export function AmountInput({
  value,
  onValueChange,
  decimals,
  range,
  ...props
}: Omit<React.ComponentProps<"input">, "value" | "onChange"> &
  AmountOptions & { value: string; onValueChange: (value: string) => void }) {
  return (
    <input
      inputMode={decimals ? "decimal" : "numeric"}
      className={inputClass}
      {...props}
      value={value}
      onChange={(e) => {
        const input = e.target;
        const before = groupAmount(input.value.slice(0, input.selectionStart ?? input.value.length), { decimals, range });
        const kept = before.replace(/,/g, "").length;
        const next = groupAmount(input.value, { decimals, range });
        onValueChange(next);
        requestAnimationFrame(() => {
          let caret = 0;
          for (let seen = 0; caret < next.length && seen < kept; caret++) if (next[caret] !== ",") seen++;
          input.setSelectionRange(caret, caret);
        });
      }}
    />
  );
}
