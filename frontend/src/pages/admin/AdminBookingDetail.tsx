import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Avatar from "../../components/Avatar";
import CancelBookingDialog from "../../components/CancelBookingDialog";
import CancelReasonNote from "../../components/CancelReasonNote";
import { cancelAdminBooking, fetchAdminBooking } from "../../services/bookingService";
import { fetchBookingPayments } from "../../services/paymentService";
import type { PaymentDetails } from "../../types/payment";
import type { Booking, BookingStatus } from "../../types/booking";
import { formatDuration, formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BOOKING_PAYMENT_STATUS_LABEL, BOOKING_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "../../utils/statusLabels";

function formatTime(value: string) {
  return value.slice(0, 5);
}

function statusClass(status: BookingStatus) {
  if (status === "PENDING") return "bg-amber-50 text-amber-800";
  if (status === "CONFIRMED") return "bg-spa-primary/10 text-spa-primary";
  if (status === "IN_PROGRESS") return "bg-sky-100 text-sky-800";
  if (status === "COMPLETED") return "bg-green-100 text-green-700";
  if (status === "NO_SHOW") return "bg-rose-50 text-rose-700";
  if (status === "CANCELLED") return "bg-black/5 text-spa-muted";
  return "bg-rose-50 text-rose-700";
}

export default function AdminBookingDetail() {
  const { id } = useParams();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [payments, setPayments] = useState<PaymentDetails["payments"]>([]);

  useEffect(() => {
    if (!id) return;
    const bookingId = id;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const data = await fetchAdminBooking(bookingId);
        const paymentData = await fetchBookingPayments(bookingId).catch(() => null);
        if (!cancelled) {
          setBooking(data);
          setPayments(paymentData?.payments || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, "Không tải được lịch hẹn"));
          setBooking(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleCancel(cancelReason: string) {
    if (!booking) return;
    setCancelling(true);
    setMessage("");
    try {
      const updated = await cancelAdminBooking(booking.id, cancelReason);
      setBooking(updated);
      setMessage("Đã hủy lịch hẹn");
      setError("");
      setConfirmCancel(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  }

  const canCancel =
    booking?.status === "PENDING_PAYMENT" ||
    booking?.status === "PENDING" ||
    booking?.status === "CONFIRMED" ||
    booking?.status === "IN_PROGRESS";

  if (loading) {
    return <p className="text-spa-muted">Đang tải chi tiết lịch hẹn...</p>;
  }

  if (error && !booking) {
    return (
      <div>
        <p className="text-rose-700">{error}</p>
        <Link to="/admin/bookings" className="mt-4 inline-block text-spa-primary">
          Quay lại danh sách
        </Link>
      </div>
    );
  }

  if (!booking) {
    return <p className="text-spa-muted">Không tìm thấy lịch hẹn.</p>;
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Chi tiết</p>
          <h2 className="mt-1 text-2xl font-semibold text-spa-dark">
            {booking.service?.name || "Lịch hẹn"}
          </h2>
          <p className="mt-2 text-sm text-spa-muted">
            Nhân viên {booking.staff?.name || "phụ trách"} xác nhận và hoàn thành ca. Bạn có thể hủy lịch
            khi cần và phải ghi lý do.
          </p>
        </div>
        <Link to="/admin/bookings" className="rounded-full border px-5 py-2.5 text-sm">
          Quay lại
        </Link>
      </div>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {message ? <p className="text-sm text-spa-primary">{message}</p> : null}

      <div className="rounded-2xl bg-spa-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className={`rounded-full px-3 py-1 text-sm ${statusClass(booking.status)}`}>
            {BOOKING_STATUS_LABEL[booking.status]}
          </span>
          <p className="text-lg font-semibold text-spa-dark">{formatPrice(booking.totalPrice)}</p>
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Mã lịch</dt>
            <dd className="mt-1 font-mono text-sm text-spa-dark">{booking.bookingCode}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Ngày</dt>
            <dd className="mt-1 text-spa-dark">{booking.bookingDate}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Giờ</dt>
            <dd className="mt-1 text-spa-dark">
              {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
              {booking.service?.duration
                ? ` (${formatDuration(booking.service.duration)})`
                : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Dịch vụ</dt>
            <dd className="mt-1 text-spa-dark">{booking.service?.name || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Ghi chú</dt>
            <dd className="mt-1 text-spa-dark">{booking.note || "—"}</dd>
          </div>
          {(booking.status === "CANCELLED" && booking.cancelReason) ||
          (booking.status === "REJECTED" && booking.rejectReason) ? (
            <div className="sm:col-span-2">
              <CancelReasonNote booking={booking} />
            </div>
          ) : null}
        </dl>

        <div className="mt-6 grid gap-4 border-t border-black/5 pt-6 sm:grid-cols-2">
          <div className="flex items-center gap-3">
            <Avatar name={booking.customer?.name || "Khách"} className="h-11 w-11" />
            <div>
              <p className="text-xs uppercase tracking-wide text-spa-muted">Khách hàng</p>
              <p className="font-medium text-spa-dark">{booking.customer?.name || "—"}</p>
              <p className="text-sm text-spa-muted">
                {[booking.customer?.phone, booking.customer?.email].filter(Boolean).join(" · ") || "—"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Avatar
              name={booking.staff?.name || "NV"}
              src={booking.staff?.avatar}
              className="h-11 w-11"
            />
            <div>
              <p className="text-xs uppercase tracking-wide text-spa-muted">Nhân viên phụ trách</p>
              <p className="font-medium text-spa-dark">{booking.staff?.name || "—"}</p>
              <p className="text-sm text-spa-muted">
                {booking.staff?.specialization || "Chuyên viên spa"}
              </p>
            </div>
          </div>
        </div>

        <dl className="mt-6 grid gap-2 rounded-xl bg-spa-bg/60 px-4 py-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-spa-muted">Đã thanh toán</dt>
            <dd className="font-medium">{formatPrice(booking.paidAmount ?? 0)}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Còn nợ</dt>
            <dd className="font-medium">{formatPrice(booking.remainingAmount ?? 0)}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Trạng thái thanh toán</dt>
            <dd className="font-medium">
              {booking.paymentStatus ? BOOKING_PAYMENT_STATUS_LABEL[booking.paymentStatus] : "—"}
            </dd>
          </div>
        </dl>

        {payments.length > 0 ? (
          <div className="mt-4 space-y-2">
            {payments.map((payment) => (
              <div key={payment.id} className="rounded-xl border border-black/5 px-3 py-2 text-sm">
                <p className="font-medium text-spa-dark">
                  {formatPrice(payment.amount)} · {PAYMENT_METHOD_LABEL[payment.method] || payment.method}
                </p>
                <p className="text-xs text-spa-muted">
                  {payment.recordedBy?.name || "Hệ thống"} · {new Date(payment.createdAt).toLocaleString("vi-VN")} · {payment.status}
                </p>
              </div>
            ))}
            <Link to="/admin/payments" className="inline-block text-sm text-spa-primary hover:underline">
              Xem và điều chỉnh giao dịch
            </Link>
          </div>
        ) : null}

        {canCancel ? (
          <div className="mt-6 border-t border-black/5 pt-6">
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setConfirmCancel(true)}
              className="rounded-full border border-rose-200 px-5 py-2.5 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              Hủy lịch
            </button>
          </div>
        ) : null}
      </div>

      <CancelBookingDialog
        open={confirmCancel}
        description={`Bạn chắc chắn muốn hủy lịch "${booking.service?.name || "dịch vụ"}" ngày ${booking.bookingDate}?`}
        role="ADMIN"
        loading={cancelling}
        onConfirm={(cancelReason) => void handleCancel(cancelReason)}
        onCancel={() => setConfirmCancel(false)}
      />
    </section>
  );
}
