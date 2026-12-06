import { useRef } from "react";
import { formatDateWithWeekday, formatTimeHm } from "../utils/statusLabels";

function openNativePicker(input: HTMLInputElement | null) {
  if (!input || typeof input.showPicker !== "function") return;
  try {
    input.showPicker();
  } catch {
    input.focus();
  }
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-spa-muted" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
    </svg>
  );
}

type SpaDateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  required?: boolean;
  placeholder?: string;
  compact?: boolean;
};

export function SpaDateField({
  label,
  value,
  onChange,
  min,
  required,
  placeholder = "Chọn ngày",
  compact = false,
}: SpaDateFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={compact ? "block" : "block text-sm"}>
      {compact ? null : <span className="text-spa-dark">{label}</span>}
      <div className={`relative ${compact ? "" : "mt-1"}`}>
        <div
          className={`pointer-events-none flex w-full items-center justify-between gap-3 rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-left text-sm text-spa-dark ${
            compact ? "min-w-44" : ""
          }`}
        >
          <span>{value ? formatDateWithWeekday(value) : placeholder}</span>
          <CalendarIcon />
        </div>
        <input
          ref={inputRef}
          type="date"
          required={required}
          min={min || undefined}
          value={value}
          onClick={(event) => openNativePicker(event.currentTarget)}
          onChange={(event) => {
            const next = event.target.value;
            if (next && min && next < min) return;
            onChange(next);
          }}
          className="absolute inset-0 z-10 cursor-pointer opacity-0"
          aria-label={label}
        />
      </div>
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));

function minuteChoices(current: string) {
  const options = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0"));
  if (current && !options.includes(current)) options.unshift(current);
  return options;
}

type SpaTimeFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export function SpaTimeField({ label, value, onChange }: SpaTimeFieldProps) {
  const normalized = formatTimeHm(value || "09:00");
  const [hour = "09", minute = "00"] = normalized.split(":");
  const minutes = minuteChoices(minute);

  function update(nextHour: string, nextMinute: string) {
    onChange(`${nextHour}:${nextMinute}`);
  }

  return (
    <div className="block text-sm">
      <span className="text-spa-dark">{label}</span>
      <div className="mt-1 flex items-center gap-2">
        <select
          aria-label={`${label} giờ`}
          value={hour}
          onChange={(event) => update(event.target.value, minute)}
          className="w-full rounded-xl border border-black/10 bg-spa-white px-3 py-2"
        >
          {HOURS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <span className="text-spa-muted">:</span>
        <select
          aria-label={`${label} phút`}
          value={minutes.includes(minute) ? minute : minutes[0]}
          onChange={(event) => update(hour, event.target.value)}
          className="w-full rounded-xl border border-black/10 bg-spa-white px-3 py-2"
        >
          {minutes.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
