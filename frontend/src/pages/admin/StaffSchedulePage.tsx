import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import ConfirmDialog from "../../components/ConfirmDialog";
import ScheduleDayDetailModal from "../../components/ScheduleDayDetailModal";
import ScheduleEditorDrawer, {
  type ScheduleEditorForm,
} from "../../components/ScheduleEditorDrawer";
import { SpaDateField } from "../../components/SpaDateTimeField";
import WeekNavigator from "../../components/WeekNavigator";
import {
  changeScheduleStatus,
  createRepeatingSchedules,
  createSchedule,
  deleteSchedule,
  fetchStaffSchedules,
  updateSchedule,
} from "../../services/scheduleService";
import { fetchStaff } from "../../services/staffService";
import type { BookingStatus } from "../../types/booking";
import type { Pagination } from "../../types/service";
import type { ScheduleStatus, StaffSchedule } from "../../types/schedule";
import type { StaffMember } from "../../types/staff";
import { isPastSpaDate, spaToday } from "../../utils/spaDate";
import {
  BOOKING_STATUS_LABEL,
  formatDateWithWeekday,
  formatShiftRange,
  formatTimeHm,
} from "../../utils/statusLabels";
import { getErrorMessage } from "../../utils/getErrorMessage";

type AffectedBooking = {
  id: string;
  customerName: string;
  serviceName: string;
  startTime: string;
  endTime: string;
  status: string;
};

type ImpactPrompt = {
  kind: "update" | "delete" | "suspend";
  schedule: StaffSchedule | null;
  bookings: AffectedBooking[];
};

type ViewMode = "list" | "week";

function todayIso() {
  return spaToday();
}

function toMinutes(value: string) {
  const [hour, minute] = value.slice(0, 5).split(":").map(Number);
  return hour * 60 + minute;
}

function validateScheduleForm(form: ScheduleEditorForm) {
  const today = spaToday();
  if (toMinutes(form.startTime) >= toMinutes(form.endTime)) {
    return "Giờ bắt đầu phải trước giờ kết thúc.";
  }
  if (form.repeat) {
    if (!form.repeatFrom || !form.repeatTo) return "Hãy chọn khoảng ngày.";
    if (form.repeatFrom < today || form.repeatTo < today) {
      return "Chỉ được xếp lịch từ ngày hiện tại trở đi.";
    }
    if (form.repeatFrom > form.repeatTo) {
      return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
    }
    return "";
  }
  if (!form.date || form.date < today) {
    return "Chỉ được xếp lịch từ ngày hiện tại trở đi.";
  }
  return "";
}

function readImpact(error: unknown) {
  if (!axios.isAxiosError(error)) return null;
  const data = error.response?.data as { code?: string; affectedBookings?: AffectedBooking[] } | undefined;
  if (data?.code === "SCHEDULE_IMPACT" && Array.isArray(data.affectedBookings)) {
    return data.affectedBookings;
  }
  return null;
}

function describeImpact(bookings: AffectedBooking[], lead: string) {
  const lines = bookings.map((booking) => {
    const status =
      booking.status in BOOKING_STATUS_LABEL
        ? BOOKING_STATUS_LABEL[booking.status as BookingStatus]
        : booking.status;
    return `• ${booking.customerName} · ${booking.serviceName} · ${booking.startTime} - ${booking.endTime} · ${status}`;
  });
  return `${lead}\n\n${lines.join("\n")}\n\nLịch hẹn của khách vẫn được giữ nguyên, không bị hủy.`;
}

function parseLocal(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function toLocalIso(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function addDays(iso: string, days: number) {
  const date = parseLocal(iso);
  date.setDate(date.getDate() + days);
  return toLocalIso(date);
}

function startOfWeek(iso: string) {
  const date = parseLocal(iso);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toLocalIso(date);
}

function createEmptyForm(): ScheduleEditorForm {
  const today = todayIso();
  return {
    date: today,
    startTime: "09:00",
    endTime: "17:00",
    status: "AVAILABLE",
    repeat: false,
    repeatFrom: today,
    repeatTo: addDays(today, 6),
    weekdays: [1, 2, 3, 4, 5, 6],
  };
}

function displayStatus(schedule: StaffSchedule) {
  if (schedule.status === "UNAVAILABLE") {
    return { label: "Tạm ngưng", className: "bg-amber-100 text-amber-800" };
  }
  if (schedule.status === "OFF") {
    return { label: "Nghỉ", className: "bg-black/5 text-spa-muted" };
  }
  const capacity = schedule.capacity ?? 0;
  const bookingCount = schedule.bookingCount ?? 0;
  if (capacity > 0 && bookingCount >= capacity) {
    return { label: "Đã kín lịch", className: "bg-rose-100 text-rose-700" };
  }
  return { label: "Sẵn sàng", className: "bg-green-100 text-green-700" };
}

function guestLabel(schedule: StaffSchedule) {
  return `${schedule.bookingCount ?? 0}/${schedule.capacity ?? 0} khách`;
}

function IconEye() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function IconPencil() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20h4l10-10-4-4L4 16v4Z" />
      <path d="m12 6 4 4" />
    </svg>
  );
}

function IconDots() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  );
}

export default function StaffSchedulePage() {
  const { staffId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [staff, setStaff] = useState<StaffMember | null>(null);
  const [schedules, setSchedules] = useState<StaffSchedule[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [status, setStatus] = useState<"ALL" | ScheduleStatus>("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ViewMode>("list");
  const [weekStart, setWeekStart] = useState(() => startOfWeek(todayIso()));
  const [selectedDate, setSelectedDate] = useState(() => todayIso());
  const [form, setForm] = useState(createEmptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [drawerError, setDrawerError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<StaffSchedule | null>(null);
  const [pendingSuspend, setPendingSuspend] = useState<StaffSchedule | null>(null);
  const [impact, setImpact] = useState<ImpactPrompt | null>(null);
  const [detailSchedule, setDetailSchedule] = useState<StaffSchedule | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; left: number } | null>(null);

  const title = useMemo(
    () => (staff ? `Lịch làm việc · ${staff.name}` : "Lịch làm việc"),
    [staff]
  );
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)),
    [weekStart]
  );
  const visibleStatuses = new Set(schedules.map((schedule) => schedule.status));
  const showStatusFilter = status !== "ALL" || visibleStatuses.size !== 1;

  function jumpToWeek(nextWeekStart: string) {
    const currentToday = todayIso();
    const weekEnd = addDays(nextWeekStart, 6);
    setWeekStart(nextWeekStart);
    setSelectedDate(
      currentToday >= nextWeekStart && currentToday <= weekEnd ? currentToday : nextWeekStart
    );
  }

  function pickDate(iso: string) {
    if (!iso) return;
    const day = iso.slice(0, 10);
    setSelectedDate(day);
    setWeekStart(startOfWeek(day));
  }

  async function load() {
    if (!staffId) return;
    try {
      const range =
        view === "week"
          ? { from: weekStart, to: addDays(weekStart, 6), page: 1, limit: 50 }
          : { from: from || undefined, to: to || undefined, page, limit: 20 };
      const [member, result] = await Promise.all([
        staff ? Promise.resolve(staff) : fetchStaff(staffId),
        fetchStaffSchedules(staffId, {
          status,
          ...range,
        }),
      ]);
      setStaff(member);
      setSchedules(result.data);
      setPagination(result.pagination);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được lịch làm việc"));
    }
  }

  useEffect(() => {
    if (!staffId) return;
    const currentStaffId = staffId;
    let cancelled = false;
    async function loadPage() {
      try {
        const range =
          view === "week"
            ? { from: weekStart, to: addDays(weekStart, 6), page: 1, limit: 50 }
            : { from: from || undefined, to: to || undefined, page, limit: 20 };
        const [member, result] = await Promise.all([
          staff ? Promise.resolve(staff) : fetchStaff(currentStaffId),
          fetchStaffSchedules(currentStaffId, {
            status,
            ...range,
          }),
        ]);
        if (cancelled) return;
        setStaff(member);
        setSchedules(result.data);
        setPagination(result.pagination);
        setError("");
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch làm việc"));
      }
    }
    void loadPage();
    return () => {
      cancelled = true;
    };
    // staff is read to avoid refetching the member after the first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffId, status, from, to, page, view, weekStart]);

  useEffect(() => {
    if (!openMenuId) return;
    function close() {
      setOpenMenuId(null);
      setMenuAnchor(null);
    }
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [openMenuId]);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      startCreate();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, staffId]);

  function startCreate() {
    setEditingId(null);
    setForm(createEmptyForm());
    setDrawerError("");
    setOpen(true);
  }

  function startEdit(schedule: StaffSchedule) {
    if (isPastSpaDate(schedule.date)) return;
    setEditingId(schedule.id);
    setForm({
      ...createEmptyForm(),
      date: schedule.date,
      startTime: formatTimeHm(schedule.startTime),
      endTime: formatTimeHm(schedule.endTime),
      status: schedule.status,
      repeat: false,
    });
    setDrawerError("");
    setOpen(true);
    setOpenMenuId(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!staffId) return;
    setSaving(true);
    setDrawerError("");
    setMessage("");

    const invalid = validateScheduleForm(form);
    if (invalid) {
      setDrawerError(invalid);
      return;
    }

    try {
      if (editingId) {
        const current = schedules.find((item) => item.id === editingId);
        if (current && isPastSpaDate(current.date)) {
          setDrawerError("Không thể sửa lịch làm việc của ngày đã qua.");
          return;
        }
        await updateSchedule(editingId, {
          staffId,
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          status: form.status,
        });
        setMessage("Đã cập nhật lịch làm việc");
      } else if (form.repeat) {
        if (form.weekdays.length === 0) {
          setDrawerError("Hãy chọn ít nhất một thứ trong tuần.");
          return;
        }
        const result = await createRepeatingSchedules({
          staffId,
          startTime: form.startTime,
          endTime: form.endTime,
          status: form.status,
          from: form.repeatFrom,
          to: form.repeatTo,
          weekdays: form.weekdays,
        });
        const skipped =
          result.skipped.length > 0 ? ` Bỏ qua ${result.skipped.length} ngày đã trùng ca.` : "";
        setMessage(`Đã xếp ${result.createdCount} ca làm việc.${skipped}`);
      } else {
        await createSchedule({
          staffId,
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          status: form.status,
        });
        setMessage("Đã xếp lịch mới");
      }
      setOpen(false);
      await load();
    } catch (err) {
      const bookings = readImpact(err);
      if (bookings && editingId) {
        setImpact({
          kind: "update",
          schedule: schedules.find((item) => item.id === editingId) || null,
          bookings,
        });
        return;
      }
      setDrawerError(getErrorMessage(err, "Không lưu được lịch"));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deleteSchedule(pendingDelete.id);
      setMessage("Đã xóa lịch làm việc");
      setPendingDelete(null);
      await load();
    } catch (err) {
      const bookings = readImpact(err);
      if (bookings) {
        const schedule = pendingDelete;
        setPendingDelete(null);
        setImpact({ kind: "delete", schedule, bookings });
        return;
      }
      setError(getErrorMessage(err));
      setPendingDelete(null);
    }
  }

  async function requestDelete(schedule: StaffSchedule) {
    setOpenMenuId(null);
    setMenuAnchor(null);
    if (isPastSpaDate(schedule.date)) return;
    if ((schedule.bookingCount ?? 0) > 0) {
      try {
        await deleteSchedule(schedule.id);
        setMessage("Đã xóa lịch làm việc");
        await load();
      } catch (err) {
        const bookings = readImpact(err);
        if (bookings) {
          setImpact({ kind: "delete", schedule, bookings });
          return;
        }
        setError(getErrorMessage(err));
      }
      return;
    }
    setPendingDelete(schedule);
  }

  async function applyStatus(schedule: StaffSchedule, acknowledgeImpact = false) {
    const next: ScheduleStatus = schedule.status === "AVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
    try {
      await changeScheduleStatus(schedule.id, next, acknowledgeImpact);
      setMessage(next === "AVAILABLE" ? "Đã bật ca làm việc" : "Đã tạm ngưng ca làm việc");
      setPendingSuspend(null);
      setImpact(null);
      await load();
    } catch (err) {
      const bookings = readImpact(err);
      if (bookings) {
        setPendingSuspend(null);
        setImpact({ kind: "suspend", schedule, bookings });
        return;
      }
      setError(getErrorMessage(err));
      setPendingSuspend(null);
    }
  }

  function requestSuspend(schedule: StaffSchedule) {
    setOpenMenuId(null);
    setMenuAnchor(null);
    if (isPastSpaDate(schedule.date)) return;
    void applyStatus(schedule);
  }

  async function confirmImpact() {
    if (!impact || !staffId) return;
    try {
      if (impact.kind === "update" && editingId) {
        await updateSchedule(editingId, {
          staffId,
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          status: form.status,
          acknowledgeImpact: true,
        });
        setMessage("Đã cập nhật lịch làm việc");
        setOpen(false);
      } else if (impact.kind === "delete" && impact.schedule) {
        await deleteSchedule(impact.schedule.id, true);
        setMessage("Đã xóa lịch làm việc");
      } else if (impact.kind === "suspend" && impact.schedule) {
        await applyStatus(impact.schedule, true);
        setImpact(null);
        return;
      }
      setImpact(null);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Không lưu được lịch"));
      setImpact(null);
    }
  }

  function renderActions(schedule: StaffSchedule) {
    const past = isPastSpaDate(schedule.date);
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Xem chi tiết"
          title="Xem chi tiết"
          className="rounded-full p-2 text-spa-primary hover:bg-spa-primary/10"
          onClick={() => setDetailSchedule(schedule)}
        >
          <IconEye />
        </button>
        {past ? (
          <span className="px-2 text-xs text-spa-muted" title="Không thể sửa hoặc xóa lịch của ngày đã qua">
            Đã qua
          </span>
        ) : null}
        {past ? null : (
        <>
        <button
          type="button"
          aria-label="Sửa"
          title="Sửa"
          className="rounded-full p-2 text-spa-primary hover:bg-spa-primary/10"
          onClick={() => startEdit(schedule)}
        >
          <IconPencil />
        </button>
        <div className="relative">
          <button
            type="button"
            aria-label="Thêm thao tác"
            title="Thêm thao tác"
            className="rounded-full p-2 text-spa-muted hover:bg-black/5"
            onClick={(event) => {
              event.stopPropagation();
              if (openMenuId === schedule.id) {
                setOpenMenuId(null);
                setMenuAnchor(null);
                return;
              }
              const rect = event.currentTarget.getBoundingClientRect();
              const menuWidth = 144;
              const menuHeight = 84;
              const openUp = rect.bottom + menuHeight > window.innerHeight - 12;
              setMenuAnchor({
                top: openUp ? rect.top - menuHeight - 6 : rect.bottom + 6,
                left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
              });
              setOpenMenuId(schedule.id);
            }}
          >
            <IconDots />
          </button>
          {openMenuId === schedule.id && menuAnchor
            ? createPortal(
                <div
                  className="fixed z-[80] w-36 rounded-xl border border-black/5 bg-spa-white py-1 shadow-lg"
                  style={{ top: menuAnchor.top, left: menuAnchor.left }}
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-spa-bg"
                    onClick={() => requestSuspend(schedule)}
                  >
                    {schedule.status === "AVAILABLE" ? "Tạm ngưng" : "Bật lại"}
                  </button>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"
                onClick={() => requestDelete(schedule)}
              >
                Xóa
              </button>
            </div>,
                document.body
              )
            : null}
        </div>
        </>
        )}
      </div>
    );
  }

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Quản lý lịch làm việc</p>
          <h2 className="mt-1 text-2xl font-semibold text-spa-dark">{title}</h2>
          {staff ? (
            <p className="mt-1 text-sm text-spa-muted">
              {staff.email} · {staff.specialization || "Chưa có chuyên môn"}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/admin/schedules" className="rounded-full border bg-spa-white px-5 py-2.5">
            Quay lại danh sách
          </Link>
          <button
            type="button"
            onClick={startCreate}
            className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark"
          >
            Xếp lịch mới
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full bg-spa-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setView("week")}
            className={`rounded-full px-4 py-2 text-sm ${
              view === "week" ? "bg-spa-primary text-white" : "text-spa-muted"
            }`}
          >
            Theo tuần
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={`rounded-full px-4 py-2 text-sm ${
              view === "list" ? "bg-spa-primary text-white" : "text-spa-muted"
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
            onToday={() => {
              const current = todayIso();
              setSelectedDate(current);
              setWeekStart(startOfWeek(current));
            }}
            onPickDate={pickDate}
          />
        ) : (
          <>
            <SpaDateField
              compact
              label="Từ ngày"
              placeholder="Từ ngày"
              value={from}
              onChange={(value) => {
                setFrom(value);
                setPage(1);
              }}
            />
            <SpaDateField
              compact
              label="Đến ngày"
              placeholder="Đến ngày"
              value={to}
              onChange={(value) => {
                setTo(value);
                setPage(1);
              }}
            />
          </>
        )}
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
      {message ? <p className="mb-3 text-sm text-spa-primary">{message}</p> : null}

      {view === "week" ? (
        <div className="overflow-x-auto">
          <div className="grid min-w-[760px] grid-cols-7 gap-2">
            {weekDays.map((day) => {
              const items = schedules.filter((schedule) => schedule.date === day);
              const isToday = day === todayIso();
              return (
                <div
                  key={day}
                  className={`min-h-44 rounded-2xl bg-spa-white p-2 shadow-sm ${
                    isToday ? "ring-1 ring-spa-primary" : ""
                  }`}
                >
                  <p className="px-1 text-xs font-medium text-spa-dark">{formatDateWithWeekday(day)}</p>
                  <div className="mt-2 space-y-2">
                    {items.length === 0 ? (
                      <p className="px-1 py-6 text-center text-xs text-spa-muted">Chưa có ca</p>
                    ) : (
                      items.map((schedule) => {
                        const badge = displayStatus(schedule);
                        return (
                          <article key={schedule.id} className="rounded-xl bg-spa-bg px-2 py-2">
                            <p className="text-xs font-medium text-spa-dark">
                              {formatShiftRange(schedule.startTime, schedule.endTime)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-spa-muted">{guestLabel(schedule)}</p>
                            <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] ${badge.className}`}>
                              {badge.label}
                            </span>
                            <div className="mt-1">{renderActions(schedule)}</div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-black/5 text-spa-muted">
              <tr>
                <th className="px-4 py-3">Ngày</th>
                <th className="px-4 py-3">Giờ làm</th>
                <th className="px-4 py-3">Khách trong ca</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((schedule) => {
                const badge = displayStatus(schedule);
                return (
                  <tr key={schedule.id} className="border-t border-black/5">
                    <td className="px-4 py-3 font-medium text-spa-dark">
                      {formatDateWithWeekday(schedule.date)}
                    </td>
                    <td className="px-4 py-3">{formatShiftRange(schedule.startTime, schedule.endTime)}</td>
                    <td className="px-4 py-3">{guestLabel(schedule)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-3 py-1 text-xs ${badge.className}`}>{badge.label}</span>
                    </td>
                    <td className="px-4 py-3">{renderActions(schedule)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {schedules.length === 0 ? (
            <p className="px-4 py-8 text-center text-spa-muted">Chưa có lịch trong bộ lọc này.</p>
          ) : null}
        </div>
      )}

      {view === "list" && pagination && pagination.totalPages > 1 ? (
        <div className="mt-4 flex justify-center gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
            Trước
          </button>
          <span>
            {pagination.page}/{pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((value) => value + 1)}
          >
            Sau
          </button>
        </div>
      ) : null}

      <ScheduleEditorDrawer
        open={open}
        editing={Boolean(editingId)}
        saving={saving}
        error={drawerError}
        form={form}
        minDate={spaToday()}
        onChange={setForm}
        onClose={() => setOpen(false)}
        onSubmit={(event) => void handleSubmit(event)}
      />

      <ScheduleDayDetailModal
        open={Boolean(detailSchedule)}
        schedule={detailSchedule}
        staffId={staffId || ""}
        onClose={() => setDetailSchedule(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Xóa lịch làm việc?"
        description={
          pendingDelete
            ? `Ca ${formatDateWithWeekday(pendingDelete.date)}, ${formatShiftRange(pendingDelete.startTime, pendingDelete.endTime)} (${guestLabel(pendingDelete)}) sẽ bị xóa và không thể hoàn tác.`
            : ""
        }
        confirmLabel="Xóa lịch"
        tone="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingSuspend)}
        title="Tạm ngưng ca làm việc?"
        description={
          pendingSuspend
            ? `Ca này đang có ${guestLabel(pendingSuspend)}. Tạm ngưng sẽ không tự hủy lịch hẹn đã đặt.`
            : ""
        }
        confirmLabel="Tạm ngưng"
        tone="warning"
        onConfirm={() => {
          if (pendingSuspend) void applyStatus(pendingSuspend);
        }}
        onCancel={() => setPendingSuspend(null)}
      />

      <ConfirmDialog
        open={Boolean(impact)}
        title={
          impact?.kind === "delete"
            ? "Xóa ca đang có lịch hẹn?"
            : impact?.kind === "suspend"
              ? "Tạm ngưng ca đang có lịch hẹn?"
              : "Lịch hẹn sẽ bị ảnh hưởng"
        }
        description={
          impact
            ? describeImpact(
                impact.bookings,
                impact.kind === "delete"
                  ? "Xóa ca này không hủy các lịch hẹn sau:"
                  : impact.kind === "suspend"
                    ? "Tạm ngưng ca này không hủy các lịch hẹn sau:"
                    : "Thay đổi ca này ảnh hưởng các lịch hẹn sau:"
              )
            : ""
        }
        confirmLabel={
          impact?.kind === "delete" ? "Vẫn xóa" : impact?.kind === "suspend" ? "Tạm ngưng" : "Vẫn lưu"
        }
        tone={impact?.kind === "delete" ? "danger" : "warning"}
        onConfirm={() => void confirmImpact()}
        onCancel={() => setImpact(null)}
      />
    </section>
  );
}
