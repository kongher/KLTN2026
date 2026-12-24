import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CancelBookingDialog from "../../components/CancelBookingDialog";
import ReviewBookingModal from "../../components/ReviewBookingModal";
import CustomerBookingDetailModal from "../../components/customer/CustomerBookingDetailModal";
import { fetchReview } from "../../services/reviewService";
import type { ServiceReview } from "../../types/review";
import { cancelBooking, fetchBooking, fetchBookings } from "../../services/bookingService";
import type { Booking, BookingStatus } from "../../types/booking";
import type { Pagination } from "../../types/service";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { BOOKING_STATUS_LABEL, formatDateVi, formatTimeHm } from "../../utils/statusLabels";

function statusClass(status: BookingStatus) {
  if (status === "PENDING") return "bg-amber-50 text-amber-800";
  if (status === "CONFIRMED") return "bg-spa-primary/10 text-spa-primary";
  if (status === "COMPLETED") return "bg-spa-dark/10 text-spa-dark";
  if (status === "CANCELLED") return "bg-black/5 text-spa-muted";
  return "bg-rose-50 text-rose-700";
}

function ReviewBadge({
  booking,
  onReview,
}: {
  booking: Booking;
  onReview: () => void;
}) {
  if (booking.status !== "COMPLETED") {
    return <span className="text-spa-muted">—</span>;
  }
  if (booking.hasReview) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#C9A46C]/15 px-2.5 py-1 text-xs font-medium text-[#8a6b3c]">
        <span aria-hidden>⭐</span> Đã đánh giá
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onReview}
      className="text-xs font-medium text-[#C9A46C] hover:underline"
    >
      Đánh giá
    </button>
  );
}

function BookingRowActions({
  booking,
  onDetail,
  onCancel,
}: {
  booking: Booking;
  onDetail: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onDetail}
        className="text-sm font-medium text-spa-primary hover:underline"
      >
        Chi tiết
      </button>
      {booking.status === "PENDING" ? (
        <button type="button" onClick={onCancel} className="text-sm text-rose-700 hover:underline">
          Hủy
        </button>
      ) : null}
    </div>
  );
}

export default function MyBookings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const reviewBookingId = searchParams.get("reviewBookingId");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [status, setStatus] = useState<"ALL" | BookingStatus>("ALL");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(() =>
    searchParams.get("booked") === "1" ? "Đặt lịch thành công." : ""
  );
  const [loading, setLoading] = useState(true);
  const [pendingCancel, setPendingCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [editingReview, setEditingReview] = useState<ServiceReview | null>(null);
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);

  async function load() {
    setLoading(true);
    try {
      const result = await fetchBookings({ status, page, limit: 10 });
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
    let cancelled = false;
    async function loadPage() {
      try {
        const result = await fetchBookings({ status, page, limit: 10 });
        if (cancelled) return;
        setBookings(result.data);
        setPagination(result.pagination);
        setError("");
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch hẹn"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPage();
    return () => {
      cancelled = true;
    };
  }, [status, page]);

  useEffect(() => {
    if (searchParams.get("booked") !== "1") return;
    const next = new URLSearchParams(searchParams);
    next.delete("booked");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!reviewBookingId) return;
    void fetchBooking(reviewBookingId)
      .then((booking) => {
        if (booking.status === "COMPLETED") {
          setReviewBooking(booking);
          setEditingReview(null);
        }
      })
      .catch(() => {
        setError("Không tìm thấy lịch để đánh giá");
      })
      .finally(() => {
        const next = new URLSearchParams(searchParams);
        next.delete("reviewBookingId");
        setSearchParams(next, { replace: true });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewBookingId]);

  async function handleCancel(cancelReason: string) {
    if (!pendingCancel) return;
    setCancelling(true);
    try {
      await cancelBooking(pendingCancel.id, cancelReason);
      setMessage("Đã hủy lịch hẹn");
      setPendingCancel(null);
      setDetailBooking(null);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  }

  function openReview(booking: Booking, existingReview: ServiceReview | null = null) {
    setDetailBooking(null);
    setReviewBooking(booking);
    if (existingReview) {
      setEditingReview(existingReview);
      return;
    }
    setEditingReview(null);
    if (booking.hasReview && booking.reviewId) {
      void fetchReview(booking.reviewId).then((review) => {
        setEditingReview(review);
      });
    }
  }

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Lịch hẹn</p>
          <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Lịch của tôi</h2>
        </div>
        <Link
          to="/customer/bookings/new"
          className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark"
        >
          Đặt lịch mới
        </Link>
      </div>

      <div className="mb-4">
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as "ALL" | BookingStatus);
            setPage(1);
            setLoading(true);
          }}
          className="rounded-xl border border-black/10 bg-spa-white px-3 py-2"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ duyệt</option>
          <option value="CONFIRMED">Đã xác nhận</option>
          <option value="IN_PROGRESS">Đang thực hiện</option>
          <option value="COMPLETED">Hoàn thành</option>
          <option value="NO_SHOW">Khách không đến</option>
          <option value="CANCELLED">Đã hủy</option>
          <option value="REJECTED">Từ chối</option>
        </select>
      </div>

      {error ? <p className="mb-3 text-sm text-rose-700">{error}</p> : null}
      {message ? <p className="mb-3 text-sm text-spa-primary">{message}</p> : null}
      {loading ? <p className="mb-3 text-sm text-spa-muted">Đang tải...</p> : null}

      <div className="hidden overflow-x-auto rounded-2xl bg-spa-white shadow-sm md:block">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-black/5 text-xs uppercase tracking-wide text-spa-muted">
            <tr>
              <th className="px-5 py-3.5 font-medium">Dịch vụ</th>
              <th className="px-5 py-3.5 font-medium">Thời gian</th>
              <th className="px-5 py-3.5 font-medium">Giá</th>
              <th className="px-5 py-3.5 font-medium">Trạng thái</th>
              <th className="px-5 py-3.5 font-medium">Đánh giá</th>
              <th className="px-5 py-3.5 font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr key={booking.id} className="border-t border-black/5">
                <td className="max-w-[220px] px-5 py-4 font-medium text-spa-dark">
                  {booking.service?.name || "—"}
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-spa-dark">
                  <span className="block font-medium">{formatDateVi(booking.bookingDate)}</span>
                  <span className="text-spa-muted">
                    {formatTimeHm(booking.startTime)} – {formatTimeHm(booking.endTime)}
                  </span>
                </td>
                <td className="whitespace-nowrap px-5 py-4 text-spa-dark">
                  {formatPrice(booking.totalPrice)}
                </td>
                <td className="px-5 py-4">
                  <span
                    className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${statusClass(booking.status)}`}
                  >
                    {BOOKING_STATUS_LABEL[booking.status]}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <ReviewBadge booking={booking} onReview={() => openReview(booking)} />
                </td>
                <td className="px-5 py-4">
                  <BookingRowActions
                    booking={booking}
                    onDetail={() => setDetailBooking(booking)}
                    onCancel={() => setPendingCancel(booking)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {bookings.map((booking) => (
          <li
            key={booking.id}
            className="rounded-2xl border border-black/5 bg-spa-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-spa-dark">{booking.service?.name || "—"}</p>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(booking.status)}`}
              >
                {BOOKING_STATUS_LABEL[booking.status]}
              </span>
            </div>
            <p className="mt-2 text-sm text-spa-dark">
              {formatDateVi(booking.bookingDate)} · {formatTimeHm(booking.startTime)} –{" "}
              {formatTimeHm(booking.endTime)}
            </p>
            <p className="mt-1 text-sm font-medium text-spa-primary">{formatPrice(booking.totalPrice)}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3">
              <ReviewBadge booking={booking} onReview={() => openReview(booking)} />
              <BookingRowActions
                booking={booking}
                onDetail={() => setDetailBooking(booking)}
                onCancel={() => setPendingCancel(booking)}
              />
            </div>
          </li>
        ))}
      </ul>

      {!loading && bookings.length === 0 ? (
        <div className="rounded-2xl bg-spa-white px-4 py-10 text-center shadow-sm">
          <p className="text-spa-muted">Chưa có lịch hẹn nào.</p>
          <Link
            to="/customer/bookings/new"
            className="mt-4 inline-flex rounded-full bg-spa-primary px-5 py-2.5 text-white"
          >
            Đặt lịch ngay
          </Link>
        </div>
      ) : null}

      {pagination && pagination.totalPages > 1 ? (
        <div className="mt-4 flex justify-center gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1); }}>
            Trước
          </button>
          <span>
            {pagination.page}/{pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => { setLoading(true); setPage((value) => value + 1); }}
          >
            Sau
          </button>
        </div>
      ) : null}

      {detailBooking ? (
        <CustomerBookingDetailModal
          booking={detailBooking}
          onClose={() => setDetailBooking(null)}
          onRequestCancel={(booking) => {
            setDetailBooking(null);
            setPendingCancel(booking);
          }}
          onRequestReview={(booking, existingReview) => openReview(booking, existingReview)}
        />
      ) : null}

      {reviewBooking ? (
        <ReviewBookingModal
          booking={reviewBooking}
          existingReview={editingReview}
          onClose={() => {
            setReviewBooking(null);
            setEditingReview(null);
          }}
          onSaved={() => void load()}
        />
      ) : null}

      <CancelBookingDialog
        open={Boolean(pendingCancel)}
        description={
          pendingCancel
            ? `Bạn chắc chắn muốn hủy lịch "${pendingCancel.service?.name || "dịch vụ"}" ngày ${formatDateVi(pendingCancel.bookingDate)}?`
            : ""
        }
        role="CUSTOMER"
        loading={cancelling}
        onConfirm={(cancelReason) => void handleCancel(cancelReason)}
        onCancel={() => setPendingCancel(null)}
      />
    </section>
  );
}