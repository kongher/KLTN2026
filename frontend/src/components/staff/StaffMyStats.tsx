import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import StatsPeriodFilter from "../StatsPeriodFilter";
import { fetchStaffBookings } from "../../services/bookingService";
import {
  fetchStaffStats,
  type ServiceStat,
  type StaffStats,
  type StatsPreset,
} from "../../services/statsService";
import type { Booking } from "../../types/booking";
import type { Pagination } from "../../types/service";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BOOKING_PAYMENT_STATUS_LABEL, BOOKING_STATUS_LABEL } from "../../utils/statusLabels";

const STAFF_PERIOD_OPTIONS: { id: StatsPreset; label: string }[] = [
  { id: "today", label: "Hôm nay" },
  { id: "yesterday", label: "Hôm qua" },
  { id: "last7", label: "7 ngày" },
  { id: "thisMonth", label: "Tháng này" },
  { id: "lastMonth", label: "Tháng trước" },
  { id: "allTime", label: "Từ trước đến nay" },
  { id: "custom", label: "Tùy chọn" },
];

export default function StaffMyStats() {
  const [preset, setPreset] = useState<StatsPreset>("thisMonth");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [stats, setStats] = useState<StaffStats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"revenue" | "count">("revenue");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<Booking[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [panel, setPanel] = useState<"services" | "history" | null>(null);

  const ready = preset !== "custom" || (Boolean(from) && Boolean(to) && from <= to);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void fetchStaffStats({
      preset,
      from: preset === "custom" ? from : undefined,
      to: preset === "custom" ? to : undefined,
    })
      .then((data) => {
        if (!cancelled) {
          setStats(data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được thống kê"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [preset, from, to, ready]);

  useEffect(() => {
    if (panel !== "history" || !stats) return;
    let cancelled = false;
    void fetchStaffBookings({
      status: "COMPLETED",
      from: stats.range.from,
      to: stats.range.to,
      search: search || undefined,
      page,
      limit: 8,
    })
      .then((result) => {
        if (!cancelled) {
          setHistory(result.data);
          setPagination(result.pagination);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch sử dịch vụ"));
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [panel, stats, search, page]);

  const services = useMemo(() => {
    const rows = [...(stats?.services || [])];
    rows.sort((a, b) => (sort === "count" ? b.count - a.count : b.revenue - a.revenue));
    return rows;
  }, [stats, sort]);

  const cards = stats?.cards;

  return (
    <section className="mt-6 space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Hiệu suất</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Thống kê của tôi</h2>
        {stats ? (
          <p className="mt-1 text-sm text-spa-muted">
            {stats.range.from.split("-").reverse().join("/")} – {stats.range.to.split("-").reverse().join("/")}
          </p>
        ) : null}
      </div>

      <StatsPeriodFilter
        preset={preset}
        from={from}
        to={to}
        options={STAFF_PERIOD_OPTIONS}
        variant="dropdown"
        onChange={(next) => {
          setPreset(next.preset);
          setFrom(next.from);
          setTo(next.to);
          setPage(1);
          setLoading(true);
        }}
      />

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {preset === "custom" && !ready ? <p className="text-sm text-spa-muted">Chọn ngày bắt đầu và ngày kết thúc.</p> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Dịch vụ hoàn thành" value={loading || !cards ? "…" : String(cards.completedServices)} />
        <StatCard
          label="Doanh thu phụ trách"
          value={loading || !cards ? "…" : formatPrice(cards.revenue)}
        />
        <StatCard
          label="Đánh giá trung bình"
          value={
            loading || !cards
              ? "…"
              : cards.averageRating == null
                ? "—"
                : `${cards.averageRating}/5`
          }
          hint={cards ? `Từ ${cards.reviewCount} đánh giá` : ""}
        />
        <StatCard label="Lịch hẹn hoàn thành" value={loading || !cards ? "…" : String(cards.completedBookings)}/>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <PanelButton
          label="Dịch vụ đã thực hiện"
          hint="Số lần, doanh thu và tỷ trọng"
          active={panel === "services"}
          onClick={() => setPanel("services")}
        />
        <PanelButton
          label="Lịch sử dịch vụ"
          hint="Từng lịch đã hoàn thành"
          active={panel === "history"}
          onClick={() => {
            setPanel("history");
            setHistoryLoading(true);
          }}
        />
      </div>

      {panel === "services" ? (
      <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h3 className="font-semibold text-spa-dark">Dịch vụ đã thực hiện</h3>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as "revenue" | "count")}
            className="rounded-xl border border-black/10 px-3 py-1.5 text-sm"
          >
            <option value="revenue">Sắp theo doanh thu</option>
            <option value="count">Sắp theo số lần</option>
          </select>
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-y text-xs uppercase text-spa-muted">
            <tr>
              <th className="px-4 py-3">Dịch vụ</th>
              <th className="px-4 py-3">Số lần</th>
              <th className="px-4 py-3">Doanh thu</th>
              <th className="px-4 py-3">Tỷ trọng</th>
            </tr>
          </thead>
          <tbody>
            {services.map((row: ServiceStat) => (
              <tr key={row.serviceId} className="border-b border-black/5">
                <td className="px-4 py-3">{row.name}</td>
                <td className="px-4 py-3">{row.count}</td>
                <td className="px-4 py-3">{formatPrice(row.revenue)}</td>
                <td className="px-4 py-3">{row.share}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && services.length === 0 ? <p className="px-4 py-6 text-center text-spa-muted">Chưa có dịch vụ hoàn thành.</p> : null}
      </div>
      ) : null}

      {panel === "history" ? (
      <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <h3 className="font-semibold text-spa-dark">Lịch sử dịch vụ</h3>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch(searchInput.trim());
              setPage(1);
              setHistoryLoading(true);
            }}
          >
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Mã lịch hoặc khách hàng"
              className="rounded-xl border border-black/10 px-3 py-1.5 text-sm"
            />
            <button type="submit" className="rounded-full bg-spa-primary px-3 py-1.5 text-sm text-white">
              Tìm
            </button>
          </form>
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-y text-xs uppercase text-spa-muted">
            <tr>
              <th className="px-4 py-3">Mã lịch</th>
              <th className="px-4 py-3">Khách hàng</th>
              <th className="px-4 py-3">Dịch vụ</th>
              <th className="px-4 py-3">Ngày</th>
              <th className="px-4 py-3">Giá</th>
              <th className="px-4 py-3">Lịch hẹn</th>
              <th className="px-4 py-3">Thanh toán</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {history.map((booking) => (
              <tr key={booking.id} className="border-b border-black/5">
                <td className="px-4 py-3 font-mono text-xs">{booking.bookingCode}</td>
                <td className="px-4 py-3">{booking.customer?.name || "—"}</td>
                <td className="px-4 py-3">{booking.service?.name || "—"}</td>
                <td className="px-4 py-3">{booking.bookingDate}</td>
                <td className="px-4 py-3">{formatPrice(booking.totalPrice)}</td>
                <td className="px-4 py-3">{BOOKING_STATUS_LABEL[booking.status]}</td>
                <td className="px-4 py-3">
                  {booking.paymentStatus ? BOOKING_PAYMENT_STATUS_LABEL[booking.paymentStatus] : "—"}
                </td>
                <td className="px-4 py-3">
                  <Link to={`/staff/bookings/${booking.id}`} className="text-spa-primary hover:underline">
                    Chi tiết
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {historyLoading ? <p className="px-4 py-6 text-center text-spa-muted">Đang tải...</p> : null}
        {stats && !historyLoading && history.length === 0 ? <p className="px-4 py-6 text-center text-spa-muted">Không có lịch hoàn thành trong khoảng này.</p> : null}
        {pagination && pagination.totalPages > 1 ? (
          <div className="flex items-center justify-center gap-3 px-4 py-3 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => { setHistoryLoading(true); setPage((value) => value - 1); }} className="rounded-full border px-3 py-1 disabled:opacity-40">
              Trước
            </button>
            <span>
              {pagination.page}/{pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => { setHistoryLoading(true); setPage((value) => value + 1); }}
              className="rounded-full border px-3 py-1 disabled:opacity-40"
            >
              Sau
            </button>
          </div>
        ) : null}
      </div>
      ) : null}
    </section>
  );
}

function PanelButton({
  label,
  hint,
  active,
  onClick,
}: {
  label: string;
  hint: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-[18px] border bg-white px-5 py-4 text-left shadow-[0_8px_24px_rgba(63,81,64,0.06)] transition duration-200 hover:-translate-y-0.5 hover:border-[#5D6D58] ${
        active ? "border-[#5D6D58]" : "border-transparent"
      }`}
    >
      <span className="block text-base font-semibold text-spa-dark">{label}</span>
      <span className="mt-1 block text-sm text-spa-muted">{hint}</span>
    </button>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-2xl border border-[#C9A46C]/25 bg-spa-white px-4 py-3 shadow-sm">
      <p className="text-xs uppercase tracking-[0.12em] text-[#8a6b3c]">{label}</p>
      <p className="mt-1 text-xl font-semibold text-spa-dark">{value}</p>
      {hint ? <p className="mt-1 text-xs text-spa-muted">{hint}</p> : null}
    </article>
  );
}
