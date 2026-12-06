import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  adjustAdminPayment,
  fetchAdminPayments,
  type AdminPaymentRow,
} from "../../services/paymentService";
import { fetchStaffList } from "../../services/staffService";
import type { StaffMember } from "../../types/staff";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BOOKING_PAYMENT_STATUS_LABEL, BOOKING_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "../../utils/statusLabels";
import type { BookingStatus } from "../../types/booking";

const TX_STATUS: Record<string, string> = {
  SUCCESS: "Thành công",
  PENDING: "Đang chờ",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
};

export default function AdminPayments() {
  const [rows, setRows] = useState<AdminPaymentRow[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [staffId, setStaffId] = useState("");
  const [bookingPaymentStatus, setBookingPaymentStatus] = useState("");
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

  useEffect(() => {
    setLoading(true);
    fetchAdminPayments({
      search,
      status: status || undefined,
      method: method || undefined,
      staffId: staffId || undefined,
      bookingPaymentStatus: bookingPaymentStatus || undefined,
      limit: 30,
    })
      .then((result) => {
        setRows(result.data);
        setError("");
      })
      .catch((err) => setError(getErrorMessage(err, "Không tải được giao dịch")))
      .finally(() => setLoading(false));
  }, [search, status, method, staffId, bookingPaymentStatus, message]);

  const paidTotal = rows.reduce((sum, row) => (row.status === "SUCCESS" ? sum + row.amount : sum), 0);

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
          Theo dõi tiền đã thu theo nhân viên. Lịch hoàn thành nhưng chưa thanh toán nằm ở{" "}
          <Link to="/admin/bookings" className="text-spa-primary hover:underline">
            danh sách lịch hẹn
          </Link>
          .
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm"
          placeholder="Tìm mã lịch BK..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm" value={staffId} onChange={(event) => setStaffId(event.target.value)}>
          <option value="">Mọi nhân viên</option>
          {staff.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        <select className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm" value={method} onChange={(event) => setMethod(event.target.value)}>
          <option value="">Mọi phương thức</option>
          <option value="CASH">Tiền mặt</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
          <option value="VNPAY">VNPay</option>
          <option value="OTHER">Phương thức khác</option>
        </select>
        <select className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Mọi giao dịch</option>
          <option value="SUCCESS">Thành công</option>
          <option value="PENDING">Đang chờ</option>
          <option value="FAILED">Thất bại</option>
        </select>
        <select className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm" value={bookingPaymentStatus} onChange={(event) => setBookingPaymentStatus(event.target.value)}>
          <option value="">Mọi trạng thái thanh toán của lịch</option>
          <option value="UNPAID">Lịch chưa thanh toán</option>
          <option value="PARTIALLY_PAID">Lịch thanh toán một phần</option>
          <option value="PAID">Lịch đã thanh toán đủ</option>
          <option value="REFUNDED">Lịch đã hoàn tiền</option>
        </select>
      </div>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {message ? <p className="text-sm text-spa-primary">{message}</p> : null}
      {loading ? <p className="text-spa-muted">Đang tải...</p> : null}

      <p className="text-sm text-spa-muted">
        Tổng thu trên trang này: <span className="font-semibold text-spa-primary">{formatPrice(paidTotal)}</span>
      </p>

      <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-spa-muted">
            <tr>
              <th className="px-4 py-3">Mã lịch</th>
              <th className="px-4 py-3">Nhân viên</th>
              <th className="px-4 py-3">Số tiền</th>
              <th className="px-4 py-3">Phương thức</th>
              <th className="px-4 py-3">Người ghi</th>
              <th className="px-4 py-3">Thời gian</th>
              <th className="px-4 py-3">Lịch</th>
              <th className="px-4 py-3">Thanh toán lịch</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Fragment key={row.id}>
                <tr className="border-b border-black/5">
                  <td className="px-4 py-3 font-mono text-xs">{row.bookingCode}</td>
                  <td className="px-4 py-3">{row.staffName || "—"}</td>
                  <td className="px-4 py-3">{formatPrice(row.amount)}</td>
                  <td className="px-4 py-3">{PAYMENT_METHOD_LABEL[row.method] || row.method}</td>
                  <td className="px-4 py-3">{row.recordedBy?.name || "Hệ thống"}</td>
                  <td className="px-4 py-3">{new Date(row.createdAt).toLocaleString("vi-VN")}</td>
                  <td className="px-4 py-3">{BOOKING_STATUS_LABEL[row.bookingStatus as BookingStatus] || row.bookingStatus}</td>
                  <td className="px-4 py-3">{BOOKING_PAYMENT_STATUS_LABEL[row.bookingPaymentStatus]}</td>
                  <td className="px-4 py-3">
                    <button type="button" className="text-spa-primary" onClick={() => setOpenId(openId === row.id ? null : row.id)}>
                      {openId === row.id ? "Ẩn" : "Chi tiết"}
                    </button>
                  </td>
                </tr>
                {openId === row.id ? (
                  <tr className="border-b border-black/5 bg-spa-bg/50">
                    <td colSpan={9} className="px-4 py-3 text-sm">
                      <p>Đã thu {formatPrice(row.bookingPaid)} · Còn nợ {formatPrice(row.bookingRemaining)} · Tổng lịch {formatPrice(row.bookingTotal)}</p>
                      <p className="mt-1 text-spa-muted">
                        Giao dịch {TX_STATUS[row.status] || row.status}
                        {row.bankVerified ? " · Đã kiểm tra tiền vào tài khoản" : ""}
                        {row.note ? ` · ${row.note}` : ""}
                      </p>
                      {row.status === "SUCCESS" && row.method !== "VNPAY" ? (
                        <button type="button" className="mt-2 text-spa-primary hover:underline" onClick={() => openAdjust(row)}>
                          Điều chỉnh giao dịch
                        </button>
                      ) : (
                        <p className="mt-2 text-xs text-spa-muted">Giao dịch VNPay hoặc chưa thành công không chỉnh tay.</p>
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
