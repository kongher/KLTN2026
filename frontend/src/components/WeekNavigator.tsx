import { SpaDateField } from "./SpaDateTimeField";
import { addSpaDays } from "../utils/spaDate";
import { formatDateWithWeekday } from "../utils/statusLabels";

type WeekNavigatorProps = {
  weekStart: string;
  selectedDate: string;
  onShift: (days: number) => void;
  onToday: () => void;
  onPickDate: (iso: string) => void;
};

const buttonClass =
  "rounded-full border border-[#C9A46C]/40 bg-spa-white px-3 py-2 text-sm text-spa-dark hover:bg-[#C9A46C]/10";

export default function WeekNavigator({
  weekStart,
  selectedDate,
  onShift,
  onToday,
  onPickDate,
}: WeekNavigatorProps) {
  const weekEnd = addSpaDays(weekStart, 6);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={buttonClass} onClick={() => onShift(-7)}>
        Tuần trước
      </button>
      <p className="px-1 text-center text-sm text-spa-dark sm:min-w-72">
        {formatDateWithWeekday(weekStart)} – {formatDateWithWeekday(weekEnd)}
      </p>
      <button type="button" className={buttonClass} onClick={() => onShift(7)}>
        Tuần sau
      </button>
      <button type="button" className={buttonClass} onClick={onToday}>
        Hôm nay
      </button>
      <SpaDateField
        compact
        label="Chọn ngày"
        placeholder="Chọn ngày"
        value={selectedDate}
        onChange={onPickDate}
      />
    </div>
  );
}
