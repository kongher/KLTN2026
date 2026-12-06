import { useEffect, useId, useRef, useState } from "react";

const REJECT_REASONS = ["Kín lịch khung giờ", "Bận đột xuất", "Không thể nhận ca", "Lý do khác"];

type RejectBookingDialogProps = {
  open: boolean;
  description: string;
  loading?: boolean;
  onConfirm: (rejectReason: string) => void;
  onCancel: () => void;
};

export default function RejectBookingDialog({
  open,
  description,
  loading = false,
  onConfirm,
  onCancel,
}: RejectBookingDialogProps) {
  const reasonId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");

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

  function handleConfirm() {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Vui lòng chọn hoặc nhập lý do từ chối lịch");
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
        aria-labelledby="reject-booking-title"
        className="w-full max-w-md rounded-2xl bg-spa-white p-6 shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="reject-booking-title" className="text-lg font-semibold text-spa-dark">
          Từ chối lịch hẹn?
        </h3>
        <p className="mt-3 text-sm leading-6 text-spa-muted">{description}</p>

        <div className="mt-5">
          <p className="text-sm font-medium text-spa-dark">
            Lý do từ chối
            <span className="ml-1 font-normal text-spa-muted">(bắt buộc)</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {REJECT_REASONS.map((chip) => {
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
            Lý do từ chối chi tiết
          </label>
          <textarea
            ref={textareaRef}
            id={reasonId}
            rows={3}
            value={reason}
            disabled={loading}
            maxLength={500}
            placeholder="Chọn hoặc nhập lý do từ chối"
            onChange={(event) => {
              const value = event.target.value;
              setReason(value);
              setError("");
              setSelected(REJECT_REASONS.includes(value) ? value : "");
            }}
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
            {loading ? "Đang xử lý..." : "Từ chối"}
          </button>
        </div>
      </div>
    </div>
  );
}
