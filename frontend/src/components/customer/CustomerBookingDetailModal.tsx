import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "../Avatar";
import CancelReasonNote from "../CancelReasonNote";
import { fetchService } from "../../services/catalogService";
import { fetchReview } from "../../services/reviewService";
import type { Booking, BookingStatus } from "../../types/booking";
import type { ServiceReview } from "../../types/review";
import { formatDuration, formatPrice } from "../../utils/format";
import { BOOKING_STATUS_LABEL, formatDateVi, formatTimeHm } from "../../utils/statusLabels";
import { getErrorMessage } from "../../utils/getErrorMessage";

function statusClass(status: BookingStatus) {
  if (status === "PENDING") return "bg-amber-50 text-amber-800";
  if (status === "CONFIRMED") return "bg-spa-primary/10 text-spa-primary";
  if (status === "COMPLETED") return "bg-spa-dark/10 text-spa-dark";
  if (status === "CANCELLED") return "bg-black/5 text-spa-muted";
  return "bg-rose-50 text-rose-700";
}

type CustomerBookingDetailModalProps = {
  booking: Booking;
  onClose: () => void;
  onRequestCancel: (booking: Booking) => void;
  onRequestReview: (booking: Booking, existingReview: ServiceReview | null) => void;
};

export default function CustomerBookingDetailModal({
  booking,
  onClose,
  onRequestCancel,
  onRequestReview,
}: CustomerBookingDetailModalProps) {
  const navigate = useNavigate();
  const [review, setReview] = useState<ServiceReview | null>(null);
  const [reviewLoading, setReviewLoading] = useState(
    booking.status === "COMPLETED" && Boolean(booking.hasReview && booking.reviewId)
  );
  const [reviewError, setReviewError] = useState("");
  const [serviceActive, setServiceActive] = useState<boolean | null>(() => {
    const canRebook = booking.status === "COMPLETED" || booking.status === "CANCELLED";
    if (!canRebook) return null;
    if (booking.service?.status) return booking.service.status === "ACTIVE";
    if (!booking.serviceId) return false;
    return null;
  });

  const canRebookStatus =
    booking.status === "COMPLETED" || booking.status === "CANCELLED";
  const reviewId =
    booking.status === "COMPLETED" && booking.hasReview && booking.reviewId ? booking.reviewId : "";
  const knownServiceActive =
    canRebookStatus && booking.service?.status ? booking.service.status === "ACTIVE" : null;
  const [trackedBookingId, setTrackedBookingId] = useState(booking.id);

  if (booking.id !== trackedBookingId) {
    setTrackedBookingId(booking.id);
    setReview(null);
    setReviewError("");
    setReviewLoading(Boolean(reviewId));
    setServiceActive(knownServiceActive ?? (canRebookStatus && !booking.serviceId ? false : null));
  }

  useEffect(() => {
    if (!reviewId) return;
    let cancelled = false;
    void fetchReview(reviewId)
      .then((data) => {
        if (!cancelled) setReview(data);
      })
      .catch((err) => {
        if (!cancelled) setReviewError(getErrorMessage(err, "Không tải được đánh giá"));
      })
      .finally(() => {
        if (!cancelled) setReviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reviewId]);

  useEffect(() => {
    if (!canRebookStatus || knownServiceActive !== null || !booking.serviceId) return;
    let cancelled = false;
    void fetchService(booking.serviceId)
      .then((service) => {
        if (!cancelled) setServiceActive(service.status === "ACTIVE");
      })
      .catch(() => {
        if (!cancelled) setServiceActive(false);
      });
    return () => {
      cancelled = true;
    };
  }, [booking.serviceId, canRebookStatus, knownServiceActive]);

  function openReviewEditor() {
    onRequestReview(booking, review);
  }

  function handleRebook() {
    if (!booking.serviceId || serviceActive !== true) return;
    onClose();
    const params = new URLSearchParams({ serviceId: booking.serviceId });
    if (booking.staffId) {
      params.set("staffId", booking.staffId);
    }
    navigate(`/customer/bookings/new?${params.toString()}`);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-detail-title"
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-spa-white shadow-xl sm:max-w-lg sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-black/5 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.2em] text-spa-accent">Chi tiết lịch hẹn</p>
            <h2 id="booking-detail-title" className="mt-1 text-lg font-semibold text-spa-dark">
              {booking.service?.name || "Dịch vụ"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full border border-black/10 px-3 py-1.5 text-sm text-spa-muted hover:bg-spa-bg"
          >
            Đóng
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass(booking.status)}`}>
              {BOOKING_STATUS_LABEL[booking.status]}
            </span>
            <span className="text-sm text-spa-muted">{formatPrice(booking.totalPrice)}</span>
          </div>

          <section className="rounded-xl bg-spa-bg/80 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-spa-muted">Thời gian</p>
            <p className="mt-1 font-medium text-spa-dark">
              {formatDateVi(booking.bookingDate)} · {formatTimeHm(booking.startTime)} –{" "}
              {formatTimeHm(booking.endTime)}
            </p>
            {booking.service ? (
              <p className="mt-1 text-sm text-spa-muted">{formatDuration(booking.service.duration)}</p>
            ) : null}
          </section>

          <section>
            <p className="text-xs font-medium uppercase tracking-wide text-spa-muted">Mã & hệ thống</p>
            <dl className="mt-2 grid gap-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-spa-muted">Mã lịch</dt>
                <dd className="font-mono text-spa-dark">{booking.bookingCode}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-spa-muted">Tạo lúc</dt>
                <dd className="text-right text-spa-dark">
                  {new Date(booking.createdAt).toLocaleString("vi-VN")}
                </dd>
              </div>
            </dl>
          </section>

          <section>
            <p className="text-xs font-medium uppercase tracking-wide text-spa-muted">Nhân viên</p>
            <div className="mt-2 flex items-center gap-3 rounded-xl border border-black/5 p-3">
              <Avatar
                name={booking.staff?.name || "NV"}
                src={booking.staff?.avatar}
                className="h-11 w-11"
              />
              <div>
                <p className="font-medium text-spa-dark">{booking.staff?.name || "—"}</p>
                <p className="text-sm text-spa-muted">
                  {booking.staff?.specialization || "Chuyên viên spa"}
                </p>
                {booking.staff?.phone ? (
                  <p className="text-sm text-spa-muted">{booking.staff.phone}</p>
                ) : null}
              </div>
            </div>
          </section>

          <CancelReasonNote booking={booking} />

          {booking.note ? (
            <section>
              <p className="text-xs font-medium uppercase tracking-wide text-spa-muted">Ghi chú</p>
              <p className="mt-2 rounded-xl border border-black/5 bg-spa-white px-4 py-3 text-sm leading-relaxed text-spa-dark">
                {booking.note}
              </p>
            </section>
          ) : null}

          {booking.status === "COMPLETED" ? (
            <section>
              <p className="text-xs font-medium uppercase tracking-wide text-spa-muted">Đánh giá</p>
              {reviewLoading ? (
                <p className="mt-2 text-sm text-spa-muted">Đang tải đánh giá...</p>
              ) : null}
              {reviewError ? <p className="mt-2 text-sm text-rose-700">{reviewError}</p> : null}
              {!reviewLoading && booking.hasReview && review ? (
                <div className="mt-2 rounded-xl border border-[#C9A46C]/25 bg-[#C9A46C]/5 p-4">
                  <p className="text-spa-dark">
                    {"⭐".repeat(review.rating)}
                    <span className="ml-2 text-sm text-spa-muted">{review.rating}/5</span>
                  </p>
                  {review.comment ? (
                    <p className="mt-2 text-sm leading-relaxed text-spa-dark">“{review.comment}”</p>
                  ) : (
                    <p className="mt-2 text-sm text-spa-muted">Không có nhận xét thêm.</p>
                  )}
                </div>
              ) : null}
              {!reviewLoading && !booking.hasReview ? (
                <p className="mt-2 text-sm text-spa-muted">Bạn chưa đánh giá buổi liệu trình này.</p>
              ) : null}
            </section>
          ) : null}

          {booking.status === "PENDING" ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Lịch đang chờ xác nhận. Bạn có thể hủy trước khi spa duyệt.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-black/5 px-5 py-4">
          {booking.status === "PENDING" ? (
            <button
              type="button"
              onClick={() => onRequestCancel(booking)}
              className="rounded-full border border-rose-200 px-4 py-2 text-sm text-rose-700 hover:bg-rose-50"
            >
              Hủy lịch
            </button>
          ) : null}
          {canRebookStatus && serviceActive === true ? (
            <button
              type="button"
              onClick={handleRebook}
              className="rounded-full bg-spa-primary px-4 py-2 text-sm font-medium text-white hover:bg-spa-dark"
            >
              Đặt lại dịch vụ
            </button>
          ) : null}
          {canRebookStatus && serviceActive === false ? (
            <p className="text-sm text-spa-muted">Dịch vụ này hiện không còn đặt lịch được.</p>
          ) : null}
          {booking.status === "COMPLETED" ? (
            <button
              type="button"
              onClick={() => openReviewEditor()}
              className="rounded-full border border-[#C9A46C]/40 bg-[#C9A46C]/15 px-4 py-2 text-sm font-medium text-[#8a6b3c] hover:bg-[#C9A46C]/25"
            >
              {booking.hasReview ? "Chỉnh sửa đánh giá" : "Đánh giá dịch vụ"}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}