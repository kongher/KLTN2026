import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchBookingPayments } from "../../services/paymentService";
import type { PaymentDetails } from "../../types/payment";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BOOKING_PAYMENT_STATUS_LABEL } from "../../utils/statusLabels";

export default function VnpayReturn() {
  const [params] = useSearchParams();
  const bookingId = params.get("bookingId");
  const urlError = params.get("error");
  const [details, setDetails] = useState<PaymentDetails | null>(null);
  const [error, setError] = useState(urlError ? decodeURIComponent(urlError) : "");
  const [loading, setLoading] = useState(Boolean(bookingId));

  useEffect(() => {
    if (!bookingId) {
      setLoading(false);
      if (!urlError) setError("Thiếu mã lịch hẹn.");
      return;
    }

    fetchBookingPayments(bookingId)
      .then(setDetails)
      .catch((err) => setError(getErrorMessage(err, "Không tải được kết quả thanh toán")))
      .finally(() => setLoading(false));
  }, [bookingId, urlError]);

  const lastTxn = details?.lastSuccessTransaction || details?.latestTransaction;
  const summary = details?.summary;

  let headline = "Đang xác nhận thanh toán";
  let tone = "border-amber-200 bg-amber-50 text-amber-900";

  if (summary?.paymentStatus === "PAID" || summary?.paymentStatus === "PARTIALLY_PAID") {
    headline =
      summary.paymentStatus === "PAID"
        ? "Thanh toán thành công"
        : "Đặt cọc thành công";
    tone = "border-emerald-200 bg-emerald-50 text-emerald-900";
  } else if (lastTxn?.responseCode && lastTxn.responseCode !== "00") {
    headline = "Thanh toán thất bại hoặc đã hủy";
    tone = "border-rose-200 bg-rose-50 text-rose-900";
  } else if (error) {
    headline = "Không xác nhận được thanh toán";
    tone = "border-rose-200 bg-rose-50 text-rose-900";
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-spa-bg px-4 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-black/5 bg-spa-white p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.2em] text-spa-accent">VNPay</p>
        <h1 className="mt-2 text-2xl font-semibold text-spa-dark">Kết quả thanh toán</h1>

        {loading ? (
          <p className="mt-6 text-spa-muted">Đang lấy trạng thái từ hệ thống...</p>
        ) : (
          <>
            <p className={`mt-4 rounded-xl border px-3 py-2 text-sm ${tone}`}>{headline}</p>
            {error ? <p className="mt-2 text-sm text-rose-700">{error}</p> : null}

            {summary ? (
              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-spa-muted">Mã lịch</dt>
                  <dd className="font-medium">{summary.bookingCode}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-spa-muted">Trạng thái</dt>
                  <dd className="font-medium">
                    {BOOKING_PAYMENT_STATUS_LABEL[summary.paymentStatus]}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-spa-muted">Đã thanh toán</dt>
                  <dd className="font-medium text-spa-primary">{formatPrice(summary.paidAmount)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-spa-muted">Còn lại</dt>
                  <dd className="font-medium">{formatPrice(summary.remainingAmount)}</dd>
                </div>
                {lastTxn ? (
                  <>
                    <div className="flex justify-between gap-4">
                      <dt className="text-spa-muted">Mã giao dịch</dt>
                      <dd className="font-mono text-xs">{lastTxn.transactionRef}</dd>
                    </div>
                    {lastTxn.transactionNo ? (
                      <div className="flex justify-between gap-4">
                        <dt className="text-spa-muted">VNPay No</dt>
                        <dd className="font-mono text-xs">{lastTxn.transactionNo}</dd>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </dl>
            ) : null}

            <div className="mt-8 flex flex-wrap gap-3">
              {bookingId ? (
                <Link
                  to={`/customer/bookings/${bookingId}`}
                  className="rounded-full bg-spa-primary px-5 py-2.5 text-white"
                >
                  Xem lịch hẹn
                </Link>
              ) : null}
              <Link to="/customer/bookings" className="rounded-full border px-5 py-2.5">
                Danh sách lịch
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}