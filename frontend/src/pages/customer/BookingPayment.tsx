import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchBooking } from "../../services/bookingService";
import {
  confirmPayAtSpa,
  createVnpayPayment,
  fetchBookingPayments,
} from "../../services/paymentService";
import type { Booking } from "../../types/booking";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BOOKING_PAYMENT_STATUS_LABEL, formatTimeHm } from "../../utils/statusLabels";

export default function BookingPayment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [method, setMethod] = useState<"PAY_AT_SPA" | "VNPAY">("PAY_AT_SPA");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([fetchBooking(id), fetchBookingPayments(id)])
      .then(([bookingData, paymentData]) => {
        setBooking(bookingData);
        if (paymentData.summary.paymentStatus === "PAID") {
          navigate(`/customer/bookings/${id}`, { replace: true });
        }
      })
      .catch((err) => setError(getErrorMessage(err, "Không tải được thông tin thanh toán")))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const total = useMemo(() => booking?.totalPrice ?? 0, [booking]);

  async function handleContinue() {
    if (!id) return;
    setSubmitting(true);
    setError("");
    try {
      if (method === "PAY_AT_SPA") {
        await confirmPayAtSpa(id);
        navigate("/customer/bookings?booked=1", { replace: true });
        return;
      }
      const result = await createVnpayPayment(id, "FULL");
      window.location.href = result.paymentUrl;
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          method === "PAY_AT_SPA" ? "Không xác nhận được lịch hẹn" : "Không tạo được thanh toán VNPay"
        )
      );
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="text-spa-muted">Đang tải...</p>;
  }

  if (!booking) {
    return (
      <p className="text-rose-700">{error || "Không tìm thấy lịch hẹn."}</p>
    );
  }

  const primaryLabel = submitting
    ? method === "PAY_AT_SPA"
      ? "Đang xác nhận..."
      : "Đang chuyển VNPay..."
    : method === "PAY_AT_SPA"
      ? "Xác nhận đặt lịch"
      : `Thanh toán ${formatPrice(total)}`;

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Thanh toán</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Thanh toán lịch hẹn</h2>
        <p className="mt-1 text-sm text-spa-muted">
          Mã lịch: <span className="font-medium text-spa-dark">{booking.bookingCode}</span>
        </p>
      </div>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      ) : null}

      <div className="rounded-2xl bg-spa-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-spa-dark">Thông tin đặt lịch</h3>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-spa-muted">Dịch vụ</dt>
            <dd className="font-medium">{booking.service?.name}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Nhân viên</dt>
            <dd className="font-medium">{booking.staff?.name}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Ngày</dt>
            <dd className="font-medium">{booking.bookingDate}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Giờ</dt>
            <dd className="font-medium">
              {formatTimeHm(booking.startTime)} – {formatTimeHm(booking.endTime)}
            </dd>
          </div>
          <div>
            <dt className="text-spa-muted">Tổng tiền</dt>
            <dd className="font-semibold text-spa-primary">{formatPrice(total)}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Trạng thái thanh toán</dt>
            <dd className="font-medium">
              {booking.paymentStatus
                ? BOOKING_PAYMENT_STATUS_LABEL[booking.paymentStatus]
                : "—"}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-2xl border border-spa-primary/20 bg-spa-bg/50 p-6">
        <h3 className="text-lg font-semibold text-spa-dark">Phương thức thanh toán</h3>
        <div className="mt-4 space-y-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-black/5 bg-white px-4 py-3">
            <input
              type="radio"
              name="paymentMethod"
              checked={method === "PAY_AT_SPA"}
              onChange={() => setMethod("PAY_AT_SPA")}
            />
            <span>
              <span className="block font-medium text-spa-dark">Thanh toán trực tiếp tại spa</span>
              <span className="text-sm text-spa-muted">
                Thanh toán tại quầy sau khi hoàn thành dịch vụ (tiền mặt, chuyển khoản, quẹt thẻ).
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-black/5 bg-white px-4 py-3">
            <input
              type="radio"
              name="paymentMethod"
              checked={method === "VNPAY"}
              onChange={() => setMethod("VNPAY")}
            />
            <span>
              <span className="block font-medium text-spa-dark">Thanh toán qua VNPay</span>
              <span className="text-sm text-spa-muted">
                Thanh toán trực tuyến toàn bộ {formatPrice(total)} ngay qua cổng VNPay.
              </span>
            </span>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleContinue()}
            className="rounded-full bg-spa-primary px-6 py-2.5 font-medium text-white hover:bg-spa-dark disabled:opacity-60"
          >
            {primaryLabel}
          </button>
          <Link to={`/customer/bookings/${booking.id}`} className="rounded-full border px-6 py-2.5">
            Xem lịch hẹn
          </Link>
        </div>
      </div>
    </section>
  );
}