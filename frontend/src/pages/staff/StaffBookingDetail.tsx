import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Avatar from "../../components/Avatar";
import CancelBookingDialog from "../../components/CancelBookingDialog";
import RejectBookingDialog from "../../components/RejectBookingDialog";
import CancelReasonNote from "../../components/CancelReasonNote";
import ConfirmDialog from "../../components/ConfirmDialog";
import {
  cancelStaffBooking,
  completeStaffBooking,
  confirmStaffBooking,
  fetchStaffBooking,
  markStaffBookingNoShow,
  rejectStaffBooking,
  startStaffBooking,
} from "../../services/bookingService";
import { fetchReview } from "../../services/reviewService";
import type { Booking, BookingStatus } from "../../types/booking";
import type { ServiceReview } from "../../types/review";
import { formatDuration, formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import PaymentCollectDialog from "../../components/PaymentCollectDialog";
import { recordManualPayment } from "../../services/paymentService";
import { BOOKING_PAYMENT_STATUS_LABEL, BOOKING_STATUS_LABEL } from "../../utils/statusLabels";

function formatTime(value: string) {
  return value.slice(0, 5);
}

function statusClass(status: BookingStatus) {
  if (status === "PENDING_PAYMENT") return "bg-orange-50 text-orange-900";
  if (status === "PENDING") return "bg-amber-50 text-amber-800";
  if (status === "CONFIRMED") return "bg-spa-primary/10 text-spa-primary";
  if (status === "IN_PROGRESS") return "bg-sky-100 text-sky-800";
  if (status === "COMPLETED") return "bg-green-100 text-green-700";
  if (status === "NO_SHOW") return "bg-rose-50 text-rose-700";
  if (status === "CANCELLED") return "bg-black/5 text-spa-muted";
  return "bg-rose-50 text-rose-700";
}

type BookingAction = "confirm" | "reject" | "cancel" | "start" | "complete" | "noShow";

const ACTION_COPY: Record<
  BookingAction,
  { title: string; description: string; confirmLabel: string; tone: "default" | "warning" | "danger" }
> = {
  confirm: {
    title: "Xác nhận lịch hẹn?",
    description: "Khách hàng sẽ thấy trạng thái Đã xác nhận. Bạn chuẩn bị thực hiện dịch vụ theo ca này.",
    confirmLabel: "Xác nhận",
    tone: "default",
  },
  reject: {
    title: "Từ chối lịch hẹn?",
    description: "Khách hàng sẽ thấy trạng thái Từ chối. Chỉ từ chối khi bạn không thể nhận ca này.",
    confirmLabel: "Từ chối",
    tone: "danger",
  },
  cancel: {
    title: "Hủy lịch đã xác nhận?",
    description: "Lịch đã xác nhận sẽ bị hủy. Khách hàng sẽ không còn ca này.",
    confirmLabel: "Hủy lịch",
    tone: "warning",
  },
  start: {
    title: "Bắt đầu thực hiện dịch vụ?",
    description: "Lịch chuyển sang Đang thực hiện. Trạng thái thanh toán không đổi.",
    confirmLabel: "Bắt đầu",
    tone: "default",
  },
  complete: {
    title: "Hoàn thành dịch vụ?",
    description: "Đánh dấu lịch đã hoàn thành. Khách có thể thanh toán ngay hoặc thanh toán sau.",
    confirmLabel: "Hoàn thành",
    tone: "default",
  },
  noShow: {
    title: "Khách không đến?",
    description: "Lịch chuyển sang Khách không đến. Giao dịch đã ghi nhận vẫn được giữ.",
    confirmLabel: "Xác nhận vắng mặt",
    tone: "warning",
  },
};

export default function StaffBookingDetail() {
  const { id } = useParams();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<BookingAction | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [review, setReview] = useState<ServiceReview | null>(null);

  async function load() {
    if (!id) return;
    setLoading(true);
    try {
      const data = await fetchStaffBooking(id);
      setBooking(data);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được lịch hẹn"));
      setBooking(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!id) return;
    const bookingId = id;
    let cancelled = false;
    async function loadBooking() {
      try {
        const data = await fetchStaffBooking(bookingId);
        if (cancelled) return;
        setBooking(data);
        if (!data.hasReview) setReview(null);
        setError("");
      } catch (err) {
        if (cancelled) return;
        setError(getErrorMessage(err, "Không tải được lịch hẹn"));
        setBooking(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadBooking();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!booking?.hasReview || !booking.reviewId) return;
    let cancelled = false;
    void fetchReview(booking.reviewId)
      .then((data) => {
        if (!cancelled) setReview(data);
      })
      .catch(() => {
        if (!cancelled) setReview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [booking?.hasReview, booking?.reviewId]);

  async function runPendingAction(reason?: string) {
    if (!booking || !pendingAction) return;
    setBusy(true);
    setMessage("");
    try {
      const runners = {
        confirm: confirmStaffBooking,
        start: startStaffBooking,
        complete: completeStaffBooking,
        noShow: markStaffBookingNoShow,
      };
      const updated =
        pendingAction === "cancel"
          ? await cancelStaffBooking(booking.id, reason || "")
          : pendingAction === "reject"
            ? await rejectStaffBooking(booking.id, reason || "")
            : await runners[pendingAction](booking.id);
      setBooking(updated);
      setMessage(`Đã ${ACTION_COPY[pendingAction].confirmLabel.toLowerCase()} lịch hẹn`);
      setError("");
      setPendingAction(null);
    } catch (err) {
      setError(getErrorMessage(err));
      setPendingAction(null);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="text-spa-muted">Đang tải chi tiết lịch hẹn...</p>;
  }

  if (error && !booking) {
    return (
      <div>
        <p className="text-rose-700">{error}</p>
        <Link to="/staff/bookings" className="mt-4 inline-block text-spa-primary">
          Quay lại danh sách
        </Link>
      </div>
    );
  }

  if (!booking) {
    return <p className="text-spa-muted">Không tìm thấy lịch hẹn.</p>;
  }

  const canCollect =
    booking.status === "COMPLETED" &&
    (booking.remainingAmount ?? 0) > 0 &&
    booking.paymentStatus !== "REFUNDED" &&
    booking.paymentStatus !== "PARTIALLY_REFUNDED";
  const simpleAction =
    pendingAction === "confirm" ||
    pendingAction === "start" ||
    pendingAction === "complete" ||
    pendingAction === "noShow"
      ? pendingAction
      : null;

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Chi tiết</p>
          <h2 className="mt-1 text-2xl font-semibold text-spa-dark">
            {booking.service?.name || "Lịch hẹn"}
          </h2>
        </div>
        <Link to="/staff/bookings" className="rounded-full border px-5 py-2.5 text-sm">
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

        <dl className="mt-4 grid gap-2 rounded-xl bg-spa-bg/60 px-4 py-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-spa-muted">Đã thanh toán</dt>
            <dd className="font-medium">{formatPrice(booking.paidAmount ?? 0)}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Còn lại</dt>
            <dd className="font-medium">{formatPrice(booking.remainingAmount ?? 0)}</dd>
          </div>
          <div>
            <dt className="text-spa-muted">Trạng thái TT</dt>
            <dd className="font-medium">
              {booking.paymentStatus ? BOOKING_PAYMENT_STATUS_LABEL[booking.paymentStatus] : "—"}
            </dd>
          </div>
        </dl>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Mã lịch</dt>
            <dd className="mt-1 font-mono text-sm text-spa-dark">{booking.bookingCode}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Khách hàng</dt>
            <dd className="mt-1 text-spa-dark">{booking.customer?.name || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">SĐT</dt>
            <dd className="mt-1 text-spa-dark">{booking.customer?.phone || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Dịch vụ</dt>
            <dd className="mt-1 text-spa-dark">{booking.service?.name || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-spa-muted">Thời gian</dt>
            <dd className="mt-1 text-spa-dark">
              {booking.bookingDate} · {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
              {booking.service?.duration
                ? ` (${formatDuration(booking.service.duration)})`
                : ""}
            </dd>
          </div>
          <div className="sm:col-span-2">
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

        <div className="mt-6 flex items-center gap-3 border-t border-black/5 pt-6">
          <Avatar name={booking.customer?.name || "Khách"} className="h-11 w-11" />
          <div>
            <p className="font-medium text-spa-dark">{booking.customer?.name || "—"}</p>
            <p className="text-sm text-spa-muted">
              {[booking.customer?.email, booking.customer?.phone].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-black/5 pt-6">
          {canCollect ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setPayOpen(true)}
              className="rounded-full bg-green-600 px-5 py-2.5 text-white hover:bg-green-700 disabled:opacity-50"
            >
              Xác nhận thanh toán
            </button>
          ) : null}
          {booking.status === "PENDING" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("confirm")}
                className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-50"
              >
                Xác nhận
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("reject")}
                className="rounded-full border border-rose-200 px-5 py-2.5 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                Từ chối
              </button>
            </>
          ) : null}
          {booking.status === "CONFIRMED" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("start")}
                className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-50"
              >
                Bắt đầu thực hiện
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("noShow")}
                className="rounded-full border px-5 py-2.5 disabled:opacity-50"
              >
                Khách không đến
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("cancel")}
                className="rounded-full border px-5 py-2.5 disabled:opacity-50"
              >
                Hủy lịch
              </button>
            </>
          ) : null}
          {booking.status === "IN_PROGRESS" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("complete")}
                className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-50"
              >
                Hoàn thành
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("noShow")}
                className="rounded-full border px-5 py-2.5 disabled:opacity-50"
              >
                Khách không đến
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction("cancel")}
                className="rounded-full border px-5 py-2.5 disabled:opacity-50"
              >
                Hủy lịch
              </button>
            </>
          ) : null}
        </div>
      </div>

      {review ? (
        <div className="rounded-2xl border border-[#C9A46C]/25 bg-[#C9A46C]/5 p-6 shadow-sm">
          <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Đánh giá khách hàng</p>
          <p className="mt-2 text-lg font-medium text-spa-dark">
            {review.rating}/5 {"⭐".repeat(review.rating)}
          </p>
          {review.comment ? (
            <p className="mt-3 text-sm text-spa-dark">{review.comment}</p>
          ) : (
            <p className="mt-3 text-sm text-spa-muted">Không có nhận xét.</p>
          )}
          <p className="mt-2 text-xs text-spa-muted">
            {new Date(review.createdAt).toLocaleString("vi-VN")}
          </p>
        </div>
      ) : null}

      <ConfirmDialog
        open={simpleAction !== null}
        title={simpleAction ? ACTION_COPY[simpleAction].title : ""}
        description={simpleAction ? ACTION_COPY[simpleAction].description : ""}
        confirmLabel={simpleAction ? ACTION_COPY[simpleAction].confirmLabel : "Xác nhận"}
        tone={simpleAction ? ACTION_COPY[simpleAction].tone : "default"}
        loading={busy}
        onConfirm={() => void runPendingAction()}
        onCancel={() => setPendingAction(null)}
      />

      <PaymentCollectDialog
        open={payOpen}
        total={booking.totalPrice}
        remaining={booking.remainingAmount ?? booking.totalPrice}
        loading={busy}
        error={error}
        onCancel={() => setPayOpen(false)}
        onConfirm={(payload) => {
          setBusy(true);
          setMessage("");
          void recordManualPayment(booking.id, payload)
            .then(async () => {
              setMessage("Đã ghi nhận thanh toán");
              setPayOpen(false);
              setError("");
              await load();
            })
            .catch((err) => setError(getErrorMessage(err, "Không ghi nhận được thanh toán")))
            .finally(() => setBusy(false));
        }}
      />

      <RejectBookingDialog
        open={pendingAction === "reject"}
        description={ACTION_COPY.reject.description}
        loading={busy}
        onConfirm={(rejectReason) => void runPendingAction(rejectReason)}
        onCancel={() => setPendingAction(null)}
      />

      <CancelBookingDialog
        open={pendingAction === "cancel"}
        title={ACTION_COPY.cancel.title}
        description={ACTION_COPY.cancel.description}
        role="STAFF"
        loading={busy}
        onConfirm={(cancelReason) => void runPendingAction(cancelReason)}
        onCancel={() => setPendingAction(null)}
      />
    </section>
  );
}
