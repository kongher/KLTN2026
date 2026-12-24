import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatsPeriodFilter from "../../components/StatsPeriodFilter";
import {
  adjustAdminPayment,
  fetchAdminPayments,
  fetchBookingPayments,
  type AdminPaymentRow,
} from "../../services/paymentService";
import {
  downloadAdminReport,
  fetchAdminRevenue,
  type AdminRevenue,
  type StatsPreset,
} from "../../services/statsService";
import { fetchStaffList } from "../../services/staffService";
import type { BookingPaymentStatus, BookingStatus } from "../../types/booking";
import type { PaymentDetails } from "../../types/payment";
import type { Pagination } from "../../types/service";
import type { StaffMember } from "../../types/staff";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BOOKING_PAYMENT_STATUS_LABEL, BOOKING_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "../../utils/statusLabels";

const TX_STATUS: Record<string, string> = {
  SUCCESS: "Thành công",
  PENDING: "Đang chờ",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
};

function statusClass(status: BookingStatus) {
  if (status === "COMPLETED") return "bg-green-100 text-green-700";
  if (status === "IN_PROGRESS") return "bg-sky-100 text-sky-800";
  if (status === "CONFIRMED") return "bg-spa-primary/10 text-spa-primary";
  if (status === "PENDING" || status === "PENDING_PAYMENT") return "bg-amber-50 text-amber-800";
  if (status === "CANCELLED" || status === "NO_SHOW" || status === "REJECTED") return "bg-rose-50 text-rose-700";
  return "bg-black/5 text-spa-muted";
}

export default function AdminPayments() {
  const [rows, setRows] = useState<AdminPaymentRow[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("");
  const [staffId, setStaffId] = useState("");
  const [bookingPaymentStatus, setBookingPaymentStatus] = useState("");
  const [preset, setPreset] = useState<StatsPreset>("thisMonth");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [revenue, setRevenue] = useState<AdminRevenue | null>(null);
  const [detail, setDetail] = useState<PaymentDetails | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminPaymentRow | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [editMethod, setEditMethod] = useState<"CASH" | "BANK_TRANSFER" | "OTHER">("CASH");
  const [note, setNote] = useState("");
  const [bankChecked, setBankChecked] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchStaffList({ limit: 50 })
      .then((result) => setStaff(result.data))
      .catch(() => setStaff([]));
  }, []);

  const periodReady = preset !== "custom" || (Boolean(from) && Boolean(to) && from <= to);
  const periodQuery = {
    preset,
    from: preset === "custom" ? from : undefined,
    to: preset === "custom" ? to : undefined,
    staffId: staffId || undefined,
  };

  useEffect(() => {
    if (!periodReady) return;
    let cancelled = false;
    void fetchAdminRevenue(periodQuery)
      .then((data) => {
        if (!cancelled) setRevenue(data);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được thống kê doanh thu"));
      });
    return () => {
      cancelled = true;
    };
    // periodQuery is rebuilt each render from the listed fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, from, to, staffId, periodReady, message]);

  useEffect(() => {
    if (!periodReady) return;
    let cancelled = false;
    fetchAdminPayments({
      ...periodQuery,
      search,
      method: method || undefined,
      bookingPaymentStatus: bookingPaymentStatus || undefined,
      page,
      limit: 20,
    })
      .then((result) => {
        if (cancelled) return;
        setRows(result.data);
        setPagination(result.pagination);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được giao dịch"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // periodQuery is rebuilt each render from the listed fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, method, staffId, bookingPaymentStatus, preset, from, to, page, periodReady, message]);

  useEffect(() => {
    const row = rows.find((item) => item.id === openId);
    if (!row) return;
    let cancelled = false;
    void fetchBookingPayments(row.bookingId)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [openId, rows]);

  function openAdjust(row: AdminPaymentRow) {
    setEditing(row);
    setAmountInput(String(Math.round(row.amount)));
    setEditMethod(row.method === "BANK_TRANSFER" || row.method === "OTHER" ? row.method : "CASH");
    setNote(row.note || "");
    setBankChecked(row.bankVerified);
    setConfirmed(false);
    setError("");
  }

  async function submitAdjust() {
    if (!editing || !confirmed) {
      setError("Cần xác nhận trước khi điều chỉnh giao dịch.");
      return;
    }
    const amount = Math.round(Number(amountInput));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Số tiền điều chỉnh không hợp lệ.");
      return;
    }
    if (editMethod === "BANK_TRANSFER" && !bankChecked) {
      setError("Vui lòng xác nhận đã kiểm tra tiền vào tài khoản Spa.");
      return;
    }
    setBusy(true);
    try {
      await adjustAdminPayment(editing.id, {
        amount,
        method: editMethod,
        confirm: true,
        bankTransferConfirmed: editMethod === "BANK_TRANSFER" && bankChecked,
        note,
      });
      setMessage("Đã điều chỉnh giao dịch và lưu lịch sử.");
      setEditing(null);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không điều chỉnh được giao dịch"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Thanh toán</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Giao dịch</h2>
        <p className="mt-2 text-sm text-spa-muted">
         {" "}
          <Link to="/admin/bookings" className="text-spa-primary hover:underline">
            danh sách lịch hẹn
          </Link>
        </p>
      </div>

      <StatsPeriodFilter
        preset={preset}
        from={from}
        to={to}
        variant="dropdown"
        onChange={(next) => {
          setPreset(next.preset);
          setFrom(next.from);
          setTo(next.to);
          setPage(1);
          setLoading(true);
        }}
      />
      {revenue ? (
        <p className="text-sm text-spa-muted">
          {revenue.range.from.split("-").reverse().join("/")} – {revenue.range.to.split("-").reverse().join("/")}
          {revenue.cards.partialRefundCount > 0
            ? " · Có lịch hoàn một phần nhưng hệ thống chưa lưu số tiền hoàn riêng."
            : ""}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard label="Doanh thu thực nhận" value={revenue ? formatPrice(revenue.cards.netRevenue) : "…"} hint="Đã trừ hoàn tiền toàn bộ" />
        <SummaryCard label="Đã thanh toán" value={revenue ? formatPrice(revenue.cards.grossPaid) : "…"} hint="Tổng giao dịch thành công" />
        <SummaryCard label="Chưa thanh toán" value={revenue ? formatPrice(revenue.cards.unpaidReceivable) : "…"} hint="Lịch hoàn thành còn nợ" />
        <SummaryCard
          label="Tổng giao dịch"
          value={revenue ? String(revenue.cards.successTransactions) : "…"}
          hint={revenue ? `${revenue.cards.paidBookings} lịch đã thu` : ""}
        />
      </div>

      <div className="rounded-2xl bg-spa-white p-4 shadow-sm">
        <h3 className="font-semibold text-spa-dark">Phương thức thanh toán</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {(revenue?.methods || []).map((item) => (
            <li key={item.method} className="flex items-center justify-between gap-3">
              <span>{PAYMENT_METHOD_LABEL[item.method] || item.method}</span>
              <span className="font-medium text-spa-dark">
                {formatPrice(item.amount)} · {item.count}
              </span>
            </li>
          ))}
          {!revenue || revenue.methods.length === 0 ? <li className="text-spa-muted">Chưa có giao dịch thành công.</li> : null}
        </ul>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <h3 className="font-semibold text-spa-dark">Hiệu suất nhân viên</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded-full border px-3 py-1.5 text-sm" onClick={() => void downloadAdminReport("staff", periodQuery)}>
              Xuất nhân viên
            </button>
            <button type="button" className="rounded-full border px-3 py-1.5 text-sm" onClick={() => void downloadAdminReport("methods", periodQuery)}>
              Xuất phương thức
            </button>
          </div>
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-y text-xs uppercase text-spa-muted">
            <tr>
              <th className="px-4 py-3">Nhân viên</th>
              <th className="px-4 py-3">Dịch vụ</th>
              <th className="px-4 py-3">Lịch hoàn thành</th>
              <th className="px-4 py-3">Giá trị dịch vụ</th>
              <th className="px-4 py-3">Đã thu</th>
              <th className="px-4 py-3">Đánh giá</th>
            </tr>
          </thead>
          <tbody>
            {(revenue?.staff || []).map((item) => (
              <tr key={item.staffId} className="border-b border-black/5">
                <td className="px-4 py-3">
                  <button type="button" className="font-medium text-spa-primary hover:underline" onClick={() => { setStaffId(item.staffId); setPage(1); setLoading(true); }}>
                    {item.name}
                  </button>
                </td>
                <td className="px-4 py-3">{item.completedServices}</td>
                <td className="px-4 py-3">{item.completedBookings}</td>
                <td className="px-4 py-3">{formatPrice(item.serviceValue)}</td>
                <td className="px-4 py-3">{formatPrice(item.paidAmount)}</td>
                <td className="px-4 py-3">{item.averageRating == null ? "—" : `${item.averageRating}/5 (${item.reviewCount})`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm"
          placeholder="Tìm mã lịch BK..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
            setLoading(true);
          }}
        />
        <select className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm" value={staffId} onChange={(event) => { setStaffId(event.target.value); setPage(1); setLoading(true); }}>
          <option value="">Mọi nhân viên</option>
          {staff.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        <select className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm" value={method} onChange={(event) => { setMethod(event.target.value); setPage(1); setLoading(true); }}>
          <option value="">Mọi phương thức</option>
          <option value="CASH">Tiền mặt</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
          <option value="OTHER">Phương thức khác</option>
        </select>
        <select className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm" value={bookingPaymentStatus} onChange={(event) => { setBookingPaymentStatus(event.target.value); setPage(1); setLoading(true); }}>
          <option value="">Mọi trạng thái thanh toán</option>
          <option value="PAID">Đã thanh toán đủ</option>
          <option value="UNPAID">Chưa thanh toán</option>
        </select>
        <button
          type="button"
          className="rounded-full bg-[#C9A46C] px-4 py-2 text-sm text-white"
          onClick={() =>
            void downloadAdminReport("transactions", {
              ...periodQuery,
              search: search || undefined,
              method: method || undefined,
              bookingPaymentStatus: bookingPaymentStatus || undefined,
            })
          }
        >
          Xuất Excel
        </button>
      </div>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {message ? <p className="text-sm text-spa-primary">{message}</p> : null}
      {loading ? <p className="text-spa-muted">Đang tải...</p> : null}

      <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-spa-muted">
            <tr>
              <th className="px-4 py-3">Mã lịch</th>
              <th className="px-4 py-3">Khách hàng</th>
              <th className="px-4 py-3">Nhân viên</th>
              <th className="px-4 py-3">Số tiền</th>
              <th className="px-4 py-3">Phương thức</th>
              <th className="px-4 py-3">Người ghi nhận</th>
              <th className="px-4 py-3">Thời gian</th>
              <th className="px-4 py-3">Lịch hẹn</th>
              <th className="px-4 py-3">Thanh toán</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Fragment key={row.id}>
                <tr className="border-b border-black/5">
                  <td className="px-4 py-3 font-mono text-xs">{row.bookingCode}</td>
                  <td className="px-4 py-3">{row.customerName || "—"}</td>
                  <td className="px-4 py-3">{row.staffName || "—"}</td>
                  <td className="px-4 py-3">{formatPrice(row.amount)}</td>
                  <td className="px-4 py-3">{row.method ? PAYMENT_METHOD_LABEL[row.method] || row.method : "Chưa có"}</td>
                  <td className="px-4 py-3">{row.unpaidBooking ? "Chưa có" : row.recordedBy?.name || "Hệ thống"}</td>
                  <td className="px-4 py-3">{row.createdAt ? new Date(row.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "Chưa có"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-3 py-1 text-xs ${statusClass(row.bookingStatus as BookingStatus)}`}>
                      {BOOKING_STATUS_LABEL[row.bookingStatus as BookingStatus] || row.bookingStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">{BOOKING_PAYMENT_STATUS_LABEL[row.bookingPaymentStatus as BookingPaymentStatus]}</td>
                  <td className="px-4 py-3">
                    <button type="button" className="text-spa-primary" onClick={() => {
                      setDetail(null);
                      setOpenId(openId === row.id ? null : row.id);
                    }}>
                      {openId === row.id ? "Ẩn" : "Chi tiết"}
                    </button>
                  </td>
                </tr>
                {openId === row.id ? (
                  <tr className="border-b border-black/5 bg-spa-bg/50">
                    <td colSpan={10} className="px-4 py-4 text-sm">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <p className="text-xs uppercase tracking-[0.14em] text-[#8a6b3c]">Lịch hẹn</p>
                          <p className="mt-2">{row.bookingCode} · {row.customerName || "—"}</p>
                          <p>{row.serviceName || "—"} · {row.staffName || "—"}</p>
                          <p>{row.bookingDate} · {row.startTime?.slice(0, 5)} – {row.endTime?.slice(0, 5)}</p>
                          <p className="mt-1">
                            Giá {formatPrice(row.bookingTotal)} ·{" "}
                            <span className={`rounded-full px-3 py-1 text-xs ${statusClass(row.bookingStatus as BookingStatus)}`}>
                              {BOOKING_STATUS_LABEL[row.bookingStatus as BookingStatus]}
                            </span>
                          </p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.14em] text-[#8a6b3c]">Thanh toán</p>
                          <p className="mt-2">Đã thu {formatPrice(row.bookingPaid)} · Còn nợ {formatPrice(row.bookingRemaining)}</p>
                          <p>
                            {row.method ? PAYMENT_METHOD_LABEL[row.method] || row.method : "Chưa có"}
                            {row.status ? ` · ${TX_STATUS[row.status] || row.status}` : ""}
                            {row.bankVerified ? " · Đã kiểm tra tiền vào tài khoản" : ""}
                          </p>
                          <p>Người ghi: {row.unpaidBooking ? "Chưa có" : row.recordedBy?.name || "Hệ thống"}</p>
                          {row.note ? <p>Ghi chú: {row.note}</p> : null}
                        </div>
                      </div>
                      {detail?.payments?.length ? (
                        <ul className="mt-3 space-y-1 border-t border-black/5 pt-3">
                          {detail.payments.map((payment) => (
                            <li key={payment.id}>
                              {formatPrice(payment.amount)} · {PAYMENT_METHOD_LABEL[payment.method] || payment.method} · {TX_STATUS[payment.status] || payment.status}
                              {" · "}
                              {new Date(payment.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                              {payment.recordedBy?.name ? ` · ${payment.recordedBy.name}` : ""}
                              {payment.note ? ` · ${payment.note}` : ""}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {row.unpaidBooking ? null : row.status === "SUCCESS" && row.method !== "VNPAY" ? (
                        <button type="button" className="mt-3 text-spa-primary hover:underline" onClick={() => openAdjust(row)}>
                          Điều chỉnh giao dịch
                        </button>
                      ) : (
                        <p className="mt-3 text-xs text-spa-muted">Giao dịch chưa thành công không chỉnh tay.</p>
                      )}
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 ? (
          <p className="p-4 text-center text-spa-muted">Chưa có giao dịch.</p>
        ) : null}
        {pagination && pagination.totalPages > 1 ? (
          <div className="flex items-center justify-center gap-3 px-4 py-3 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1); }} className="rounded-full border px-3 py-1 disabled:opacity-40">
              Trước
            </button>
            <span>{pagination.page}/{pagination.totalPages}</span>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => { setLoading(true); setPage((value) => value + 1); }} className="rounded-full border px-3 py-1 disabled:opacity-40">
              Sau
            </button>
          </div>
        ) : null}
      </div>

      {editing ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-spa-dark/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-spa-white p-6 shadow-xl">
            <h3 className="text-xl font-semibold text-spa-dark">Điều chỉnh giao dịch</h3>
            <p className="mt-2 text-sm text-spa-muted">
              {editing.bookingCode}. Thay đổi được lưu vào lịch sử và không xóa giao dịch cũ.
            </p>
            <label className="mt-4 block text-sm text-spa-muted">
              Số tiền
              <input
                value={amountInput}
                onChange={(event) => setAmountInput(event.target.value.replace(/[^\d]/g, ""))}
                className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 text-spa-dark"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ["CASH", "Tiền mặt"],
                  ["BANK_TRANSFER", "Chuyển khoản"],
                  ["OTHER", "Phương thức khác"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setEditMethod(value)}
                  className={`rounded-full px-3 py-1.5 text-sm ${editMethod === value ? "bg-spa-primary text-white" : "border"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {editMethod === "BANK_TRANSFER" ? (
              <label className="mt-3 flex items-start gap-2 text-sm">
                <input type="checkbox" checked={bankChecked} onChange={(event) => setBankChecked(event.target.checked)} className="mt-1" />
                Tôi đã kiểm tra tiền đã vào tài khoản Spa.
              </label>
            ) : null}
            <label className="mt-3 block text-sm text-spa-muted">
              Ghi chú
              <textarea value={note} onChange={(event) => setNote(event.target.value)} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 text-spa-dark" rows={2} />
            </label>
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1" />
              Tôi xác nhận điều chỉnh giao dịch này.
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={() => setEditing(null)}>Đóng</button>
              <button type="button" disabled={busy} className="rounded-full bg-spa-primary px-4 py-2 text-sm text-white disabled:opacity-50" onClick={() => void submitAdjust()}>
                {busy ? "Đang lưu..." : "Lưu điều chỉnh"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function SummaryCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-2xl border border-[#C9A46C]/25 bg-spa-white px-4 py-3 shadow-sm">
      <p className="text-xs uppercase tracking-[0.12em] text-[#8a6b3c]">{label}</p>
      <p className="mt-1 text-xl font-semibold text-spa-dark">{value}</p>
      {hint ? <p className="mt-1 text-xs text-spa-muted">{hint}</p> : null}
    </article>
  );
}
