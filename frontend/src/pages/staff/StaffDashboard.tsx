import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { fetchStaffBookings } from "../../services/bookingService";
import { fetchSchedules } from "../../services/scheduleService";
import { fetchStaffStats } from "../../services/statsService";
import type { StaffSchedule } from "../../types/schedule";
import { formatPrice } from "../../utils/format";
import { formatTimeHm } from "../../utils/statusLabels";
import { spaToday } from "../../utils/spaDate";

function formatSpaDate(iso: string) {
  const date = new Date(`${iso}T12:00:00+07:00`);
  const weekday = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
  }).format(date);
  const [year, month, day] = iso.split("-");
  const label = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${label}, ${day}/${month}/${year}`;
}

function shiftSummary(rows: StaffSchedule[]) {
  const working = rows.filter((row) => row.status !== "OFF");
  if (working.length === 0) {
    return rows.length > 0 ? "Hôm nay nghỉ" : "Không có ca hôm nay";
  }
  const times = working
    .map((row) => `${formatTimeHm(row.startTime)} - ${formatTimeHm(row.endTime)}`)
    .join(", ");
  return { title: "Có ca làm việc", detail: times };
}

export default function StaffDashboard() {
  const { user } = useAuth();
  const today = spaToday();
  const [bookingTotal, setBookingTotal] = useState<number | null>(null);
  const [shift, setShift] = useState<{ title: string; detail?: string } | null>(null);
  const [revenue, setRevenue] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchStaffBookings({ limit: 1 })
      .then((result) => {
        if (!cancelled) setBookingTotal(result.pagination.total);
      })
      .catch(() => {
        if (!cancelled) setBookingTotal(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchSchedules({ from: today, to: today, limit: 20 })
      .then((result) => {
        if (cancelled) return;
        const summary = shiftSummary(result.data);
        setShift(typeof summary === "string" ? { title: summary } : summary);
      })
      .catch(() => {
        if (!cancelled) setShift({ title: "Không có ca hôm nay" });
      });
    return () => {
      cancelled = true;
    };
  }, [today]);

  useEffect(() => {
    let cancelled = false;
    void fetchStaffStats({ preset: "allTime" })
      .then((data) => {
        if (!cancelled) setRevenue(data.cards.revenue);
      })
      .catch(() => {
        if (!cancelled) setRevenue(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <h2 className="text-2xl font-semibold text-spa-dark sm:text-3xl">Xin chào, {user?.name || "nhân viên"}</h2>
      <p className="mt-2 text-sm text-spa-muted">{formatSpaDate(today)}</p>
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <ShortcutCard
          to="/staff/bookings"
          title="Lịch hẹn của tôi"
          value={bookingTotal == null ? "…" : String(bookingTotal)}
          detail="Tổng số lịch hẹn hiện có"
          icon={<CalendarIcon />}
        />
        <ShortcutCard
          to="/staff/schedule"
          title="Lịch làm việc"
          value={shift?.title || "…"}
          detail={shift?.detail || "Ca trong ngày hôm nay"}
          icon={<ShiftIcon />}
        />
        <ShortcutCard
          to="/staff/stats"
          title="Thống kê & Hiệu suất"
          value={revenue == null ? "…" : formatPrice(revenue)}
          detail="Tổng doanh thu đã thu"
          icon={<ChartIcon />}
        />
      </div>
    </div>
  );
}

function ShortcutCard({
  to,
  title,
  value,
  detail,
  icon,
}: {
  to: string;
  title: string;
  value: string;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="group relative flex h-full flex-col rounded-[18px] border border-transparent bg-white p-5 shadow-[0_8px_24px_rgba(63,81,64,0.06)] transition duration-200 hover:-translate-y-0.5 hover:border-[#5D6D58]"
    >
      <ArrowIcon />
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F4F3EF] text-[#5D6D58]">{icon}</span>
      <span className="mt-4 text-base font-semibold text-spa-dark">{title}</span>
      <span className="mt-3 text-2xl font-semibold tracking-tight text-spa-dark">{value}</span>
      <span className="mt-1 text-sm text-spa-muted">{detail}</span>
    </Link>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="absolute right-4 top-4 h-4 w-4 text-spa-muted transition duration-200 group-hover:translate-x-0.5 group-hover:text-[#5D6D58]">
      <path d="M5 10h10M11 6l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <rect x="3.5" y="5" width="17" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ShiftIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 8v4.5l3 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path d="M4 19h16M7 16V10M12 16V6M17 16v-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
