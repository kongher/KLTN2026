import type { Booking } from "../types/booking";

const ROLE_LABEL = {
  CUSTOMER: "Khách hàng",
  STAFF: "Nhân viên",
  ADMIN: "Quản trị viên",
} as const;

export default function CancelReasonNote({ booking }: { booking: Booking }) {
  const isCancelled = booking.status === "CANCELLED" && Boolean(booking.cancelReason);
  const isRejected = booking.status === "REJECTED" && Boolean(booking.rejectReason);
  if (!isCancelled && !isRejected) return null;

  const reason = isCancelled ? booking.cancelReason : booking.rejectReason;
  const role = isCancelled ? booking.cancelledByRole : booking.rejectedByRole;
  const actor = isCancelled ? booking.cancelledBy : booking.rejectedBy;
  const roleLabel = role ? ROLE_LABEL[role] : "";
  const actorLine = [actor?.name, roleLabel].filter(Boolean).join(" · ");

  return (
    <div className="rounded-xl border border-rose-100 bg-rose-50/70 px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-rose-800">
        {isCancelled ? "Lý do hủy" : "Lý do từ chối"}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-spa-dark">{reason}</p>
      {actorLine ? (
        <p className="mt-2 text-xs text-spa-muted">
          {isCancelled ? "Người hủy" : "Người từ chối"}: {actorLine}
        </p>
      ) : null}
    </div>
  );
}
