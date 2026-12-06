import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ActionDropdown from "../../components/ActionDropdown";
import BookingStatusSelect from "../../components/BookingStatusSelect";
import ConfirmDialog from "../../components/ConfirmDialog";
import RejectBookingDialog from "../../components/RejectBookingDialog";
import WeekNavigator from "../../components/WeekNavigator";
import {
  completeStaffBooking,
  confirmStaffBooking,
  fetchStaffBookings,
  markStaffBookingNoShow,
  rejectStaffBooking,
  startStaffBooking,
} from "../../services/bookingService";
import type { Booking, BookingQuery, BookingStatus } from "../../types/booking";
import type { Pagination } from "../../types/service";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { addSpaDays, spaToday, spaWeekDates, startOfSpaWeek } from "../../utils/spaDate";
import {
  BOOKING_PAYMENT_STATUS_LABEL,
  BOOKING_STATUS_LABEL,
  formatDateVi,
  formatDateWithWeekday,
  formatTimeHm,
} from "../../utils/statusLabels";

function formatTime(value: string) {
  return value.slice(0, 5);
}

const STATUS_BADGE: Record<BookingStatus, string> = {
  PENDING_PAYMENT: "bg-stone-100 text-stone-700",
  PENDING: "bg-amber-50 text-amber-800",
  CONFIRMED: "bg-[#C9A46C]/15 text-[#8a6b3c]",
  IN_PROGRESS: "bg-spa-primary/10 text-spa-primary",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-black/5 text-spa-muted",
  REJECTED: "bg-rose-50 text-rose-700",
  NO_SHOW: "bg-rose-50 text-rose-800",
};

const SHORT_WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function weekdayIndex(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1)).getUTCDay();
}

async function fetchWeekBookings(from: string, to: string) {
  const query: BookingQuery = { from, to, limit: 50 };
  const first = await fetchStaffBookings({ ...query, page: 1 });
  const items = [...first.data];
  const totalPages = first.pagination?.totalPages || 1;
  for (let page = 2; page <= totalPages && page <= 20; page += 1) {
    const next = await fetchStaffBookings({ ...query, page });
    items.push(...next.data);
  }
  return items;
}

export default function StaffBookings() {
  const today = spaToday();
  const [view, setView] = useState<"week" | "list">("week");
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekStart, setWeekStart] = useState(() => startOfSpaWeek(spaToday()));
  const [weekBookings, setWeekBookings] = useState<Booking[]>([]);
  const [weekLoading, setWeekLoading] = useState(true);
  const [weekTick, setWeekTick] = useState(0);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [status, setStatus] = useState<"ALL" | BookingStatus>("ALL");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingComplete, setPendingComplete] = useState<Booking | null>(null);
  const [pendingAction, setPendingAction] = useState<
    { type: "confirm" | "reject" | "start" | "noShow"; booking: Booking } | null
  >(null);
  const [busy, setBusy] = useState(false);

  const days = useMemo(() => spaWeekDates(weekStart), [weekStart]);

  async function load() {
    setLoading(true);
    try {
      const result = await fetchStaffBookings({
        status,
        search: search || undefined,
        page,
        limit: 10,
      });
      setBookings(result.data);
      setPagination(result.pagination);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được lịch hẹn"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, search, page]);

  useEffect(() => {
    let cancelled = false;
    async function loadWeek() {
      setWeekLoading(true);
      try {
        const items = await fetchWeekBookings(weekStart, addSpaDays(weekStart, 6));
        if (!cancelled) {
          setWeekBookings(items);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch hẹn trong tuần"));
      } finally {
        if (!cancelled) setWeekLoading(false);
      }
    }
    void loadWeek();
    return () => {
      cancelled = true;
    };
  }, [weekStart, weekTick]);

  function refreshAfterChange() {
    setWeekTick((value) => value + 1);
    return load();
  }

  function goToday() {
    const current = spaToday();
    setSelectedDate(current);
    setWeekStart(startOfSpaWeek(current));
  }

  function pickDate(iso: string) {
    if (!iso) return;
    setSelectedDate(iso.slice(0, 10));
    setWeekStart(startOfSpaWeek(iso));
  }

  function shiftWeek(daysToAdd: number) {
    setWeekStart((current) => addSpaDays(current, daysToAdd));
    setSelectedDate((current) => addSpaDays(current, daysToAdd));
  }

  const dayBookings = weekBookings
    .filter((booking) => booking.bookingDate.slice(0, 10) === selectedDate)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const stats = [
    {
      label: selectedDate === today ? "Hôm nay" : formatDateVi(selectedDate),
      value: dayBookings.length,
    },
    {
      label: "Chờ xác nhận",
      value: dayBookings.filter((booking) => booking.status === "PENDING").length,
    },
    {
      label: "Đang thực hiện",
      value: dayBookings.filter((booking) => booking.status === "IN_PROGRESS").length,
    },
    {
      label: "Hoàn thành",
      value: dayBookings.filter((booking) => booking.status === "COMPLETED").length,
    },
  ];

  async function runPendingAction(rejectReason?: string) {
    if (!pendingAction) return;
    setBusy(true);
    try {
      if (pendingAction.type === "confirm") {
        await confirmStaffBooking(pendingAction.booking.id);
        setMessage("Đã xác nhận lịch hẹn.");
      } else if (pendingAction.type === "start") {
        await startStaffBooking(pendingAction.booking.id);
        setMessage("Đã bắt đầu thực hiện dịch vụ.");
      } else if (pendingAction.type === "noShow") {
        await markStaffBookingNoShow(pendingAction.booking.id);
        setMessage("Đã ghi nhận khách không đến.");
      } else {
        await rejectStaffBooking(pendingAction.booking.id, rejectReason || "");
        setMessage("Đã từ chối lịch hẹn.");
      }
      setPendingAction(null);
      await refreshAfterChange();
    } catch (err) {
      setError(getErrorMessage(err));
      setPendingAction(null);
    } finally {
      setBusy(false);
    }
  }

  async function runComplete() {
    if (!pendingComplete) return;
    setBusy(true);
    try {
      await completeStaffBooking(pendingComplete.id);
      setMessage("Đã đánh dấu hoàn thành lịch hẹn");
      setPendingComplete(null);
      await refreshAfterChange();
    } catch (err) {
      setError(getErrorMessage(err));
      setPendingComplete(null);
    } finally {
      setBusy(false);
    }
  }

  function bookingsOn(day: string) {
    return weekBookings
      .filter((booking) => booking.bookingDate.slice(0, 10) === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Lịch hẹn</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Lịch hẹn cá nhân</h2>
        <p className="mt-2 text-sm text-spa-muted">
          Xem lịch theo tuần hoặc danh sách. Xác nhận, bắt đầu và hoàn thành dịch vụ vẫn ở danh sách và trang chi tiết.
        </p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((item) => (
          <article key={item.label} className="rounded-2xl border border-[#C9A46C]/25 bg-spa-white px-4 py-3 shadow-sm">
            <p className="text-xs uppercase tracking-[0.14em] text-[#8a6b3c]">{item.label}</p>
            <p className="mt-1 text-2xl font-semibold text-spa-dark">{weekLoading ? "…" : item.value}</p>
          </article>
        ))}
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
            onShift={shiftWeek}
            onToday={goToday}
            onPickDate={pickDate}
          />
        ) : (
          <SpaDateOnly selectedDate={selectedDate} onPickDate={pickDate} />
        )}
      </div>

      {error ? <p className="mb-3 text-sm text-rose-700">{error}</p> : null}
      {message ? <p className="mb-3 text-sm text-spa-primary">{message}</p> : null}

      {view === "week" ? (
        <WeekBoard
          days={days}
          today={today}
          selectedDate={selectedDate}
          loading={weekLoading}
          bookingsOn={bookingsOn}
          onSelectDate={setSelectedDate}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "ALL" | BookingStatus);
                setPage(1);
              }}
              className="rounded-xl border border-black/10 bg-spa-white px-3 py-2"
            >
              <option value="ALL">Tất cả</option>
              <option value="PENDING">Chờ xác nhận</option>
              <option value="CONFIRMED">Đã xác nhận</option>
              <option value="IN_PROGRESS">Đang thực hiện</option>
              <option value="COMPLETED">Hoàn thành</option>
              <option value="NO_SHOW">Khách không đến</option>
              <option value="REJECTED">Từ chối</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setSearch(searchInput.trim());
                setPage(1);
              }}
            >
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Tìm mã lịch, khách hàng..."
                className="min-w-[220px] rounded-xl border border-black/10 bg-spa-white px-3 py-2"
              />
              <button
                type="submit"
                className="rounded-full bg-spa-primary px-4 py-2 text-sm text-white hover:bg-spa-dark"
              >
                Tìm
              </button>
            </form>
          </div>

          {loading ? <p className="mb-3 text-sm text-spa-muted">Đang tải...</p> : null}

          <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-black/5 text-spa-muted">
                <tr>
                  <th className="px-4 py-3">Mã lịch</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Dịch vụ</th>
                  <th className="px-4 py-3">Ngày</th>
                  <th className="px-4 py-3">Giờ</th>
                  <th className="px-4 py-3">Giá</th>
                  <th className="px-4 py-3">Lịch hẹn</th>
                  <th className="px-4 py-3">Thanh toán</th>
                  <th className="px-4 py-3">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id} className="border-t border-black/5">
                    <td className="px-4 py-3 font-mono text-xs text-spa-dark">{booking.bookingCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-spa-dark">{booking.customer?.name || "—"}</div>
                      <div className="text-xs text-spa-muted">{booking.customer?.phone || ""}</div>
                    </td>
                    <td className="px-4 py-3">{booking.service?.name || "—"}</td>
                    <td className="px-4 py-3">{booking.bookingDate}</td>
                    <td className="px-4 py-3">
                      {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
                    </td>
                    <td className="px-4 py-3">{formatPrice(booking.totalPrice)}</td>
                    <td className="px-4 py-3">
                      <BookingStatusSelect
                        status={booking.status}
                        onComplete={
                          booking.status === "IN_PROGRESS" ? () => setPendingComplete(booking) : undefined
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {booking.paymentStatus ? BOOKING_PAYMENT_STATUS_LABEL[booking.paymentStatus] : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {booking.status === "PENDING" ? (
                          <ActionDropdown
                            items={[
                              {
                                label: "Xác nhận",
                                onClick: () => setPendingAction({ type: "confirm", booking }),
                              },
                              {
                                label: "Từ chối",
                                onClick: () => setPendingAction({ type: "reject", booking }),
                                tone: "danger",
                              },
                            ]}
                          />
                        ) : null}
                        {booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS" ? (
                          <ActionDropdown
                            items={[
                              ...(booking.status === "CONFIRMED"
                                ? [{ label: "Bắt đầu", onClick: () => setPendingAction({ type: "start", booking }) }]
                                : []),
                              ...(booking.status === "IN_PROGRESS"
                                ? [{ label: "Hoàn thành", onClick: () => setPendingComplete(booking) }]
                                : []),
                              {
                                label: "Khách không đến",
                                onClick: () => setPendingAction({ type: "noShow", booking }),
                                tone: "danger" as const,
                              },
                            ]}
                          />
                        ) : null}
                        <Link to={`/staff/bookings/${booking.id}`} className="text-spa-primary hover:underline">
                          Chi tiết
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && bookings.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-spa-muted">
                      Không có lịch hẹn phù hợp.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 ? (
            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-full border px-4 py-2 text-sm disabled:opacity-40"
              >
                Trước
              </button>
              <span className="text-sm text-spa-muted">
                Trang {pagination.page}/{pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-full border px-4 py-2 text-sm disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={pendingAction?.type === "confirm" || pendingAction?.type === "start" || pendingAction?.type === "noShow"}
        title={
          pendingAction?.type === "start"
            ? "Bắt đầu thực hiện dịch vụ?"
            : pendingAction?.type === "noShow"
              ? "Khách không đến?"
              : "Xác nhận lịch hẹn?"
        }
        description={
          pendingAction && pendingAction.type !== "reject"
            ? `${pendingAction.booking.customer?.name || "Khách"} — ${pendingAction.booking.service?.name || "dịch vụ"}. Trạng thái thanh toán không đổi.`
            : ""
        }
        confirmLabel={
          pendingAction?.type === "start"
            ? "Bắt đầu"
            : pendingAction?.type === "noShow"
              ? "Xác nhận vắng mặt"
              : "Xác nhận"
        }
        tone={pendingAction?.type === "noShow" ? "warning" : "default"}
        loading={busy}
        onConfirm={() => void runPendingAction()}
        onCancel={() => setPendingAction(null)}
      />

      <RejectBookingDialog
        open={pendingAction?.type === "reject"}
        description={
          pendingAction?.type === "reject"
            ? `Từ chối lịch của ${pendingAction.booking.customer?.name || "khách"} — ${pendingAction.booking.service?.name || "dịch vụ"}. Khách sẽ thấy trạng thái Từ chối.`
            : ""
        }
        loading={busy}
        onConfirm={(rejectReason) => void runPendingAction(rejectReason)}
        onCancel={() => setPendingAction(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingComplete)}
        title="Hoàn thành lịch hẹn?"
        description={
          pendingComplete
            ? `Đánh dấu lịch "${pendingComplete.service?.name || "dịch vụ"}" của ${pendingComplete.customer?.name || "khách"} đã hoàn tất sau khi làm xong dịch vụ.`
            : ""
        }
        confirmLabel="Hoàn thành"
        cancelLabel="Hủy"
        loading={busy}
        onConfirm={() => void runComplete()}
        onCancel={() => setPendingComplete(null)}
      />
    </section>
  );
}

function SpaDateOnly({
  selectedDate,
  onPickDate,
}: {
  selectedDate: string;
  onPickDate: (iso: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-sm text-spa-muted">Thống kê theo ngày</p>
      <label className="relative">
        <span className="pointer-events-none flex min-w-36 items-center rounded-xl border border-[#C9A46C]/40 bg-spa-white px-3 py-2 text-sm text-spa-dark">
          {formatDateVi(selectedDate)}
        </span>
        <input
          type="date"
          value={selectedDate}
          aria-label="Chọn ngày thống kê"
          onChange={(event) => onPickDate(event.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

function BookingCard({ booking }: { booking: Booking }) {
  return (
    <Link
      to={`/staff/bookings/${booking.id}`}
      className="block rounded-xl border border-[#C9A46C]/25 bg-[#C9A46C]/10 px-2.5 py-2 text-left hover:border-[#C9A46C]"
    >
      <p className="text-xs font-semibold text-spa-dark">
        {formatTimeHm(booking.startTime)} – {formatTimeHm(booking.endTime)}
      </p>
      <p className="mt-1 truncate text-sm font-medium text-spa-dark">{booking.customer?.name || "Khách"}</p>
      <p className="truncate text-xs text-spa-muted">{booking.service?.name || "Dịch vụ"}</p>
      <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] ${STATUS_BADGE[booking.status]}`}>
        {BOOKING_STATUS_LABEL[booking.status]}
      </span>
    </Link>
  );
}

function WeekBoard({
  days,
  today,
  selectedDate,
  loading,
  bookingsOn,
  onSelectDate,
}: {
  days: string[];
  today: string;
  selectedDate: string;
  loading: boolean;
  bookingsOn: (day: string) => Booking[];
  onSelectDate: (day: string) => void;
}) {
  const selectedItems = bookingsOn(selectedDate);

  return (
    <div>
      {loading ? <p className="mb-3 text-sm text-spa-muted">Đang tải tuần...</p> : null}
      <div className="mb-3 flex gap-2 overflow-x-auto lg:hidden">
        {days.map((day) => {
          const selected = day === selectedDate;
          const count = bookingsOn(day).length;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDate(day)}
              className={`min-w-14 rounded-2xl px-2 py-2 text-center text-xs ${
                selected ? "bg-[#C9A46C] text-white" : "bg-spa-white text-spa-dark shadow-sm"
              } ${day === today && !selected ? "ring-1 ring-[#C9A46C]" : ""}`}
            >
              <span className="block">{SHORT_WEEKDAY[weekdayIndex(day)]}</span>
              <span className="mt-0.5 block text-sm font-semibold">{day.slice(8, 10)}</span>
              <span className={`mt-0.5 block ${selected ? "text-white/80" : "text-spa-muted"}`}>{count}</span>
            </button>
          );
        })}
      </div>
      <div className="space-y-2 lg:hidden">
        <p className="text-sm font-medium text-spa-dark">{formatDateWithWeekday(selectedDate)}</p>
        {selectedItems.length === 0 ? (
          <p className="rounded-2xl bg-spa-white px-4 py-8 text-center text-sm text-spa-muted shadow-sm">
            Không có lịch hẹn trong ngày này.
          </p>
        ) : (
          selectedItems.map((booking) => <BookingCard key={booking.id} booking={booking} />)
        )}
      </div>
      <div className="hidden overflow-x-auto lg:block">
        <div className="grid min-w-[880px] grid-cols-7 gap-2">
          {days.map((day) => {
            const items = bookingsOn(day);
            const selected = day === selectedDate;
            return (
              <div
                key={day}
                className={`min-h-48 rounded-2xl bg-spa-white p-2 shadow-sm ${
                  selected ? "ring-2 ring-[#C9A46C]" : day === today ? "ring-1 ring-[#C9A46C]/60" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(day)}
                  className="w-full px-1 text-left text-xs font-medium text-spa-dark"
                >
                  {formatDateWithWeekday(day)}
                </button>
                <div className="mt-2 space-y-2">
                  {items.length === 0 ? (
                    <p className="px-1 py-6 text-center text-xs text-spa-muted">Không có lịch</p>
                  ) : (
                    items.map((booking) => <BookingCard key={booking.id} booking={booking} />)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
