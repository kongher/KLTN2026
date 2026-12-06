import type { FormEvent } from "react";
import { SpaDateField, SpaTimeField } from "./SpaDateTimeField";
import type { ScheduleStatus } from "../types/schedule";
import { formatShiftRange } from "../utils/statusLabels";

const WEEKDAYS = [
  { value: 1, label: "T2" },
  { value: 2, label: "T3" },
  { value: 3, label: "T4" },
  { value: 4, label: "T5" },
  { value: 5, label: "T6" },
  { value: 6, label: "T7" },
  { value: 0, label: "CN" },
];

export type ScheduleEditorForm = {
  date: string;
  startTime: string;
  endTime: string;
  status: ScheduleStatus;
  repeat: boolean;
  repeatFrom: string;
  repeatTo: string;
  weekdays: number[];
};

type ScheduleEditorDrawerProps = {
  open: boolean;
  editing: boolean;
  saving: boolean;
  error: string;
  form: ScheduleEditorForm;
  minDate: string;
  onChange: (form: ScheduleEditorForm) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
};

export default function ScheduleEditorDrawer({
  open,
  editing,
  saving,
  error,
  form,
  minDate,
  onChange,
  onClose,
  onSubmit,
}: ScheduleEditorDrawerProps) {
  if (!open) return null;

  function toggleWeekday(value: number) {
    const exists = form.weekdays.includes(value);
    onChange({
      ...form,
      weekdays: exists ? form.weekdays.filter((day) => day !== value) : [...form.weekdays, value],
    });
  }

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-black/40" onClick={saving ? undefined : onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-editor-title"
        onSubmit={onSubmit}
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-spa-bg shadow-2xl"
      >
        <div className="border-b border-black/5 bg-spa-white px-5 py-4">
          <h3 id="schedule-editor-title" className="text-lg font-semibold text-spa-dark">
            {editing ? "Sửa lịch làm việc" : "Xếp lịch mới"}
          </h3>
          <p className="mt-1 text-sm text-spa-muted">
            {formatShiftRange(form.startTime, form.endTime) || "Chọn giờ làm việc"}
          </p>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {error ? <p className="text-sm text-rose-700">{error}</p> : null}

          {editing || !form.repeat ? (
            <>
              <SpaDateField
                label="Ngày"
                required={!form.repeat}
                min={minDate}
                value={form.date}
                onChange={(date) => onChange({ ...form, date })}
              />
              <p className="-mt-2 text-xs text-spa-muted">Chỉ chọn được từ hôm nay trở đi.</p>
            </>
          ) : null}

          {!editing ? (
            <label className="flex items-center gap-2 text-sm text-spa-dark">
              <input
                type="checkbox"
                checked={form.repeat}
                onChange={(event) => onChange({ ...form, repeat: event.target.checked })}
              />
              Lặp lại theo khoảng ngày
            </label>
          ) : null}

          {!editing && form.repeat ? (
            <div className="space-y-3 rounded-2xl bg-spa-white p-4">
              <SpaDateField
                label="Từ ngày"
                required
                min={minDate}
                value={form.repeatFrom}
                onChange={(repeatFrom) =>
                  onChange({
                    ...form,
                    repeatFrom,
                    repeatTo: form.repeatTo < repeatFrom ? repeatFrom : form.repeatTo,
                  })
                }
              />
              <SpaDateField
                label="Đến ngày"
                required
                min={form.repeatFrom && form.repeatFrom > minDate ? form.repeatFrom : minDate}
                value={form.repeatTo}
                onChange={(repeatTo) => onChange({ ...form, repeatTo })}
              />
              <p className="text-xs text-spa-muted">Chỉ chọn được từ hôm nay trở đi.</p>
              <div>
                <p className="text-sm">Các thứ trong tuần</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const active = form.weekdays.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleWeekday(day.value)}
                        className={`rounded-full px-3 py-1.5 text-sm ${
                          active
                            ? "bg-spa-primary text-white"
                            : "border border-black/10 bg-spa-bg text-spa-muted"
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          <label className="block text-sm">
            Trạng thái
            <select
              className="mt-1 w-full rounded-xl border bg-spa-white px-3 py-2"
              value={form.status}
              onChange={(event) =>
                onChange({ ...form, status: event.target.value as ScheduleStatus })
              }
            >
              <option value="AVAILABLE">Sẵn sàng</option>
              <option value="UNAVAILABLE">Tạm ngưng</option>
              <option value="OFF">Nghỉ</option>
            </select>
          </label>
          <SpaTimeField
            label="Bắt đầu"
            value={form.startTime}
            onChange={(startTime) => onChange({ ...form, startTime })}
          />
          <SpaTimeField
            label="Kết thúc"
            value={form.endTime}
            onChange={(endTime) => onChange({ ...form, endTime })}
          />
        </div>

        <div className="flex gap-3 border-t border-black/5 bg-spa-white px-5 py-4">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-60"
          >
            {saving ? "Đang lưu..." : "Lưu lịch"}
          </button>
          <button type="button" onClick={onClose} className="rounded-full border px-5 py-2.5">
            Hủy
          </button>
        </div>
      </form>
    </div>
  );
}
