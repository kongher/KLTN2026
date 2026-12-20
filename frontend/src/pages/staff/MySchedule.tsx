import { useEffect, useMemo, useState } from "react";
import WeekNavigator from "../../components/WeekNavigator";
import { fetchSchedules } from "../../services/scheduleService";
import type { Pagination } from "../../types/service";
import type { ScheduleQuery, ScheduleStatus, StaffSchedule } from "../../types/schedule";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { addSpaDays, spaToday, spaWeekDates, startOfSpaWeek } from "../../utils/spaDate";
import { SCHEDULE_STATUS_LABEL, formatDateWithWeekday, formatTimeHm } from "../../utils/statusLabels";

function statusClass(status: ScheduleStatus) {
  if (status === "AVAILABLE") return "bg-[#C9A46C]/15 text-[#8a6b3c]";
  if (status === "OFF") return "bg-black/5 text-spa-muted";
  return "bg-amber-50 text-amber-800";
}

const SHORT_WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function weekdayIndex(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1)).getUTCDay();
}

async function fetchRange(query: ScheduleQuery) {
  const first = await fetchSchedules({ ...query, page: 1, limit: 50 });
  const items = [...first.data];
  const totalPages = first.pagination?.totalPages || 1;
  for (let page = 2; page <= totalPages && page <= 20; page += 1) {
    const next = await fetchSchedules({ ...query, page, limit: 50 });
    items.push(...next.data);
  }
  return items.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export default function MySchedule() {
  const today = spaToday();
  const [view, setView] = useState<"week" | "list">("week");
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekStart, setWeekStart] = useState(() => startOfSpaWeek(spaToday()));
  const [weekItems, setWeekItems] = useState<StaffSchedule[]>([]);
  const [weekLoading, setWeekLoading] = useState(true);
  const [schedules, setSchedules] = useState<StaffSchedule[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [status, setStatus] = useState<"ALL" | ScheduleStatus>("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const days = useMemo(() => spaWeekDates(weekStart), [weekStart]);

  useEffect(() => {
    let cancelled = false;
    async function loadList() {
      try {
        const result = await fetchSchedules({
          status,
          from: from || undefined,
          to: to || undefined,
          page,
          limit: 20,
        });
        if (!cancelled) {
          setSchedules(result.data);
          setPagination(result.pagination);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch làm việc"));
      }
    }
    void loadList();
    return () => {
      cancelled = true;
    };
  }, [status, from, to, page]);

  useEffect(() => {
    let cancelled = false;
    async function loadWeek() {
      setWeekLoading(true);
      try {
        const items = await fetchRange({
          status,
          from: weekStart,
          to: addSpaDays(weekStart, 6),
        });
        if (!cancelled) {
          setWeekItems(items);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch làm việc"));
      } finally {
        if (!cancelled) setWeekLoading(false);
      }
    }
    void loadWeek();
    return () => {
      cancelled = true;
    };
  }, [weekStart, status]);

  function goToday() {
    const current = spaToday();
    setSelectedDate(current);
    setWeekStart(startOfSpaWeek(current));
  }

  function pickDate(iso: string) {
    if (!iso) return;
    const day = iso.slice(0, 10);
    setSelectedDate(day);
    setWeekStart(startOfSpaWeek(day));
  }

  function jumpToWeek(nextWeekStart: string) {
    const currentToday = spaToday();
    const weekEnd = addSpaDays(nextWeekStart, 6);
    setWeekStart(nextWeekStart);
    setSelectedDate(
      currentToday >= nextWeekStart && currentToday <= weekEnd ? currentToday : nextWeekStart
    );
  }

  function itemsOn(day: string) {
    return weekItems.filter((schedule) => schedule.date.slice(0, 10) === day);
  }

  const selectedItems = itemsOn(selectedDate);
  const visibleStatuses = new Set(
    (view === "week" ? weekItems : schedules).map((schedule) => schedule.status)
  );
  const showStatusFilter = status !== "ALL" || visibleStatuses.size !== 1;

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Nhân viên</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Lịch làm việc của tôi</h2>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full bg-spa-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setView("week")}
            className={`rounded-full px-4 py-2 text-sm ${
              view === "week" ? "bg-[#C9A46C] text-white" : "text-spa-muted"
            }`}
          >
            Theo tuần
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={`rounded-full px-4 py-2 text-sm ${
              view === "list" ? "bg-[#C9A46C] text-white" : "text-spa-muted"
            }`}
          >
            Danh sách
          </button>
        </div>
        {view === "week" ? (
          <WeekNavigator
            weekStart={weekStart}
            selectedDate={selectedDate}
            onJumpWeek={jumpToWeek}
            onToday={goToday}
            onPickDate={pickDate}
          />
        ) : null}
        {showStatusFilter ? (
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "ALL" | ScheduleStatus);
              setPage(1);
            }}
            className="rounded-xl border border-black/10 bg-spa-white px-3 py-2"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="AVAILABLE">Sẵn sàng</option>
            <option value="UNAVAILABLE">Tạm ngưng</option>
            <option value="OFF">Nghỉ</option>
          </select>
        ) : null}
      </div>

      {error ? <p className="mb-3 text-sm text-rose-700">{error}</p> : null}

      {view === "week" ? (
        <div>
          {weekLoading ? <p className="mb-3 text-sm text-spa-muted">Đang tải tuần...</p> : null}
          <div className="mb-3 flex gap-2 overflow-x-auto lg:hidden">
            {days.map((day) => {
              const selected = day === selectedDate;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDate(day)}
                  className={`min-w-14 rounded-2xl px-2 py-2 text-center text-xs ${
                    selected ? "bg-[#C9A46C] text-white" : "bg-spa-white text-spa-dark shadow-sm"
                  } ${day === today && !selected ? "ring-1 ring-[#C9A46C]" : ""}`}
                >
                  <span className="block">{SHORT_WEEKDAY[weekdayIndex(day)]}</span>
                  <span className="mt-0.5 block text-sm font-semibold">{day.slice(8, 10)}</span>
                </button>
              );
            })}
          </div>
          <div className="space-y-2 lg:hidden">
            <p className="text-sm font-medium text-spa-dark">{formatDateWithWeekday(selectedDate)}</p>
            {selectedItems.length === 0 ? (
              <p className="rounded-2xl bg-spa-white px-4 py-8 text-center text-sm text-spa-muted shadow-sm">
                Chưa có ca trong ngày này.
              </p>
            ) : (
              selectedItems.map((schedule) => <ShiftCard key={schedule.id} schedule={schedule} />)
            )}
          </div>
          <div className="hidden overflow-x-auto lg:block">
            <div className="grid min-w-[880px] grid-cols-7 gap-2">
              {days.map((day) => {
                const items = itemsOn(day);
                const selected = day === selectedDate;
                return (
                  <div
                    key={day}
                    className={`min-h-40 rounded-2xl bg-spa-white p-2 shadow-sm ${
                      selected ? "ring-2 ring-[#C9A46C]" : day === today ? "ring-1 ring-[#C9A46C]/60" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDate(day)}
                      className="w-full px-1 text-left text-xs font-medium text-spa-dark"
                    >
                      {formatDateWithWeekday(day)}
                    </button>
                    <div className="mt-2 space-y-2">
                      {items.length === 0 ? (
                        <p className="px-1 py-6 text-center text-xs text-spa-muted">Chưa có ca</p>
                      ) : (
                        items.map((schedule) => <ShiftCard key={schedule.id} schedule={schedule} />)
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <input
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-black/10 bg-spa-white px-3 py-2"
              aria-label="Từ ngày"
            />
            <input
              type="date"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-black/10 bg-spa-white px-3 py-2"
              aria-label="Đến ngày"
            />
          </div>
          <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-black/5 text-spa-muted">
                <tr>
                  <th className="px-4 py-3">Ngày</th>
                  <th className="px-4 py-3">Bắt đầu</th>
                  <th className="px-4 py-3">Kết thúc</th>
                  <th className="px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((schedule) => (
                  <tr key={schedule.id} className="border-t border-black/5">
                    <td className="px-4 py-3 font-medium text-spa-dark">
                      {formatDateWithWeekday(schedule.date)}
                    </td>
                    <td className="px-4 py-3">{formatTimeHm(schedule.startTime)}</td>
                    <td className="px-4 py-3">{formatTimeHm(schedule.endTime)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-3 py-1 text-xs ${statusClass(schedule.status)}`}>
                        {SCHEDULE_STATUS_LABEL[schedule.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {schedules.length === 0 ? (
              <p className="px-4 py-8 text-center text-spa-muted">Chưa có lịch trong bộ lọc này.</p>
            ) : null}
          </div>
          {pagination && pagination.totalPages > 1 ? (
            <div className="mt-4 flex justify-center gap-3 text-sm">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
                className="rounded-full border px-4 py-2 disabled:opacity-40"
              >
                Trước
              </button>
              <span>
                {pagination.page}/{pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="rounded-full border px-4 py-2 disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function ShiftCard({ schedule }: { schedule: StaffSchedule }) {
  const off = schedule.status === "OFF";
  return (
    <article className={`rounded-xl px-2.5 py-2 ${off ? "bg-black/[0.03]" : "border border-[#C9A46C]/25 bg-[#C9A46C]/10"}`}>
      <p className="text-xs font-semibold text-spa-dark">
        {formatTimeHm(schedule.startTime)} – {formatTimeHm(schedule.endTime)}
      </p>
      <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] ${statusClass(schedule.status)}`}>
        {SCHEDULE_STATUS_LABEL[schedule.status]}
      </span>
    </article>
  );
}
