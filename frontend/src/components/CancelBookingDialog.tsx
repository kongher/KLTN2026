import { useEffect, useId, useRef, useState } from "react";

export type CancelActorRole = "CUSTOMER" | "STAFF" | "ADMIN";

const CUSTOMER_REASONS = ["Bận việc đột xuất", "Đặt nhầm giờ", "Thay đổi kế hoạch", "Lý do khác"];
const STAFF_REASONS = ["Kín lịch khung giờ", "Khách yêu cầu hủy", "Bận đột xuất", "Lý do khác"];

type CancelBookingDialogProps = {
  open: boolean;
  title?: string;
  description: string;
  role: CancelActorRole;
  loading?: boolean;
  onConfirm: (cancelReason: string) => void;
  onCancel: () => void;
};

export default function CancelBookingDialog({
  open,
  title = "Hủy lịch hẹn?",
  description,
  role,
  loading = false,
  onConfirm,
  onCancel,
}: CancelBookingDialogProps) {
  const reasonId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const required = role !== "CUSTOMER";
  const chips = role === "CUSTOMER" ? CUSTOMER_REASONS : STAFF_REASONS;

  useEffect(() => {
    if (!open) return;
    setReason("");
    setSelected("");
    setError("");
  }, [open]);

  if (!open) return null;

  function chooseChip(chip: string) {
    setSelected(chip);
    setReason(chip);
    setError("");
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function handleReasonChange(value: string) {
    setReason(value);
    setError("");
    setSelected(chips.includes(value) ? value : "");
  }

  function handleConfirm() {
    const trimmed = reason.trim();
    if (required && !trimmed) {
      setError("Vui lòng chọn hoặc nhập lý do hủy lịch");
      return;
    }
    onConfirm(trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={loading ? undefined : onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-booking-title"
        className="w-full max-w-md rounded-2xl bg-spa-white p-6 shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="cancel-booking-title" className="text-lg font-semibold text-spa-dark">
          {title}
        </h3>
        <p className="mt-3 text-sm leading-6 text-spa-muted">{description}</p>

        <div className="mt-5">
          <p className="text-sm font-medium text-spa-dark">
            Lý do hủy
            <span className="ml-1 font-normal text-spa-muted">
              {required ? "(bắt buộc)" : "(không bắt buộc)"}
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((chip) => {
              const active = selected === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  disabled={loading}
                  onClick={() => chooseChip(chip)}
                  className={`rounded-full border px-3 py-1.5 text-sm disabled:opacity-60 ${
                    active
                      ? "border-spa-primary bg-spa-primary/10 text-spa-dark"
                      : "border-black/10 text-spa-muted hover:border-spa-primary/40 hover:text-spa-dark"
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
          <label htmlFor={reasonId} className="sr-only">
            Lý do hủy chi tiết
          </label>
          <textarea
            ref={textareaRef}
            id={reasonId}
            rows={3}
            value={reason}
            disabled={loading}
            maxLength={500}
            placeholder={required ? "Chọn hoặc nhập lý do hủy" : "Nhập lý do hủy nếu bạn muốn"}
            onChange={(event) => handleReasonChange(event.target.value)}
            className="mt-3 w-full resize-none rounded-xl border border-black/10 bg-spa-white px-3 py-2.5 text-sm text-spa-dark outline-none placeholder:text-spa-muted/80 focus:border-spa-primary"
          />
          {error ? <p className="mt-2 text-sm text-rose-700">{error}</p> : null}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-full border px-5 py-2.5 text-sm disabled:opacity-60"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleConfirm}
            className="rounded-full bg-rose-700 px-5 py-2.5 text-sm text-white hover:bg-rose-800 disabled:opacity-60"
          >
            {loading ? "Đang xử lý..." : "Xác nhận hủy"}
          </button>
        </div>
      </div>
    </div>
  );
}
