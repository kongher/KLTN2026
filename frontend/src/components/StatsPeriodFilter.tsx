import type { StatsPreset } from "../services/statsService";

const OPTIONS: { id: StatsPreset; label: string }[] = [
  { id: "today", label: "Hôm nay" },
  { id: "yesterday", label: "Hôm qua" },
  { id: "last7", label: "7 ngày" },
  { id: "thisWeek", label: "Tuần này" },
  { id: "thisMonth", label: "Tháng này" },
  { id: "lastMonth", label: "Tháng trước" },
  { id: "allTime", label: "Từ trước đến nay" },
  { id: "custom", label: "Tùy chọn" },
];

export const STAFF_PERIOD_OPTIONS: { id: StatsPreset; label: string }[] = [
  { id: "today", label: "Hôm nay" },
  { id: "yesterday", label: "Hôm qua" },
  { id: "last7", label: "7 ngày" },
  { id: "thisMonth", label: "Tháng này" },
  { id: "lastMonth", label: "Tháng trước" },
  { id: "allTime", label: "Từ trước đến nay" },
  { id: "custom", label: "Tùy chọn" },
];

type StatsPeriodFilterProps = {
  preset: StatsPreset;
  from: string;
  to: string;
  onChange: (next: { preset: StatsPreset; from: string; to: string }) => void;
  options?: { id: StatsPreset; label: string }[];
  variant?: "pills" | "dropdown";
};

export default function StatsPeriodFilter({
  preset,
  from,
  to,
  onChange,
  options = OPTIONS,
  variant = "pills",
}: StatsPeriodFilterProps) {
  const choose = (id: StatsPreset) => {
    onChange({ preset: id, from: id === "custom" ? from : "", to: id === "custom" ? to : "" });
  };

  return (
    <div className="space-y-3">
      {variant === "dropdown" ? (
        <select
          aria-label="Khoảng thời gian"
          value={preset}
          onChange={(event) => choose(event.target.value as StatsPreset)}
          className="w-full max-w-xs rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm text-spa-dark"
        >
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => choose(option.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                preset === option.id ? "bg-[#C9A46C] text-white" : "bg-spa-white text-spa-dark shadow-sm"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      {preset === "custom" ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={from}
            aria-label="Từ ngày"
            onChange={(event) => onChange({ preset: "custom", from: event.target.value, to })}
            className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm"
          />
          <span className="text-sm text-spa-muted">đến</span>
          <input
            type="date"
            value={to}
            aria-label="Đến ngày"
            onChange={(event) => onChange({ preset: "custom", from, to: event.target.value })}
            className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm"
          />
        </div>
      ) : null}
    </div>
  );
}
