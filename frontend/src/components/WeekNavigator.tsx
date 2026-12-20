import { useRef } from "react";
import { addSpaDays, spaToday, startOfSpaWeek } from "../utils/spaDate";
import { formatDateVi } from "../utils/statusLabels";

type WeekNavigatorProps = {
  weekStart: string;
  selectedDate: string;
  onJumpWeek: (weekStart: string) => void;
  onToday: () => void;
  onPickDate: (iso: string) => void;
};

function dayMonth(iso: string) {
  const [, month, day] = iso.slice(0, 10).split("-");
  return `${day}/${month}`;
}

export function formatWeekRangeLabel(weekStart: string) {
  const weekEnd = addSpaDays(weekStart, 6);
  if (weekStart.slice(0, 4) !== weekEnd.slice(0, 4)) {
    return `${formatDateVi(weekStart)} – ${formatDateVi(weekEnd)}`;
  }
  return `${dayMonth(weekStart)} – ${formatDateVi(weekEnd)}`;
}

function openNativePicker(input: HTMLInputElement | null) {
  if (!input) return;
  if (typeof input.showPicker === "function") {
    try {
      input.showPicker();
      return;
    } catch {
      // Fall through to focus when the browser blocks showPicker.
    }
  }
  input.focus();
  input.click();
}

export default function WeekNavigator({
  weekStart,
  selectedDate,
  onJumpWeek,
  onToday,
  onPickDate,
}: WeekNavigatorProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const today = spaToday();
  const thisWeek = startOfSpaWeek(today);
  const previousWeek = addSpaDays(thisWeek, -7);
  const nextWeek = addSpaDays(thisWeek, 7);
  const selectedValue =
    weekStart === thisWeek
      ? "this"
      : weekStart === previousWeek
        ? "previous"
        : weekStart === nextWeek
          ? "next"
          : "custom";

  function handleSelect(value: string) {
    if (value === "previous") onJumpWeek(previousWeek);
    else if (value === "this") onJumpWeek(thisWeek);
    else if (value === "next") onJumpWeek(nextWeek);
    else if (value === "today") onToday();
    else if (value === "custom") openNativePicker(dateInputRef.current);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <select
          value={selectedValue}
          onChange={(event) => handleSelect(event.target.value)}
          className="min-w-40 rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm text-spa-dark"
          aria-label="Chọn tuần"
        >
          <option value="previous">Tuần trước</option>
          <option value="this">Tuần này</option>
          <option value="next">Tuần sau</option>
          <option value="today">Hôm nay</option>
          <option value="custom">Tùy chọn ngày...</option>
        </select>
        <input
          ref={dateInputRef}
          type="date"
          value={selectedDate}
          onChange={(event) => {
            if (event.target.value) onPickDate(event.target.value);
          }}
          className="pointer-events-none absolute h-0 w-0 opacity-0"
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
      <p className="text-sm text-spa-dark">{formatWeekRangeLabel(weekStart)}</p>
    </div>
  );
}
