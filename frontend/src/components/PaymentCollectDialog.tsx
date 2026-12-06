import { useEffect, useId, useState } from "react";
import { formatPrice } from "../utils/format";

export type ManualPayMethod = "CASH" | "BANK_TRANSFER" | "OTHER";

type PaymentCollectDialogProps = {
  open: boolean;
  total: number;
  remaining: number;
  loading?: boolean;
  error?: string;
  onConfirm: (payload: {
    amount: number;
    method: ManualPayMethod;
    idempotencyKey: string;
    bankTransferConfirmed: boolean;
  }) => void;
  onCancel: () => void;
};

function newKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `pay${Date.now()}${Math.random().toString(16).slice(2, 10)}`;
}

export default function PaymentCollectDialog({
  open,
  total,
  remaining,
  loading = false,
  error = "",
  onConfirm,
  onCancel,
}: PaymentCollectDialogProps) {
  const amountId = useId();
  const [amountInput, setAmountInput] = useState("");
  const [method, setMethod] = useState<ManualPayMethod>("CASH");
  const [bankChecked, setBankChecked] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!open) return;
    setAmountInput(String(Math.round(remaining)));
    setMethod("CASH");
    setBankChecked(false);
    setIdempotencyKey(newKey());
    setLocalError("");
  }, [open, remaining]);

  if (!open) return null;

  const amount = Math.round(Number(amountInput));
  const nextRemaining = Number.isFinite(amount) ? Math.max(0, Math.round(remaining) - amount) : remaining;

  function submit() {
    if (!Number.isFinite(amount) || amount <= 0) {
      setLocalError("Nhập số tiền khách thanh toán lần này.");
      return;
    }
    if (amount > Math.round(remaining)) {
      setLocalError("Số tiền vượt quá số còn phải trả.");
      return;
    }
    if (method === "BANK_TRANSFER" && !bankChecked) {
      setLocalError("Vui lòng xác nhận đã kiểm tra tiền vào tài khoản Spa.");
      return;
    }
    setLocalError("");
    onConfirm({
      amount,
      method,
      idempotencyKey,
      bankTransferConfirmed: method === "BANK_TRANSFER" && bankChecked,
    });
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-spa-dark/40 p-4">
      <div className="w-full max-w-md rounded-3xl bg-spa-white p-6 shadow-xl">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Thanh toán</p>
        <h3 className="mt-1 text-xl font-semibold text-spa-dark">Xác nhận thanh toán</h3>
        <p className="mt-2 text-sm text-spa-muted">
          Ghi nhận số tiền đã nhận. Khách không bắt buộc thanh toán ngay khi dịch vụ hoàn thành.
        </p>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-spa-muted">Tổng tiền phải thanh toán</dt>
            <dd className="font-medium text-spa-dark">{formatPrice(total)}</dd>
          </div>
          <div>
            <label htmlFor={amountId} className="text-spa-muted">
              Số tiền khách thanh toán lần này
            </label>
            <input
              id={amountId}
              inputMode="numeric"
              value={amountInput}
              onChange={(event) => setAmountInput(event.target.value.replace(/[^\d]/g, ""))}
              className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 text-spa-dark"
            />
          </div>
          <div>
            <p className="text-spa-muted">Phương thức thanh toán</p>
            <div className="mt-2 flex flex-wrap gap-2">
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
                  onClick={() => setMethod(value)}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    method === value
                      ? "bg-spa-primary text-white"
                      : "border border-black/10 text-spa-dark"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {method === "BANK_TRANSFER" ? (
            <label className="flex items-start gap-2 rounded-xl bg-spa-bg px-3 py-2 text-spa-dark">
              <input
                type="checkbox"
                checked={bankChecked}
                onChange={(event) => setBankChecked(event.target.checked)}
                className="mt-1"
              />
              <span>Tôi đã kiểm tra tiền đã vào tài khoản Spa.</span>
            </label>
          ) : null}
          <div className="flex items-center justify-between border-t border-black/5 pt-3">
            <dt className="text-spa-muted">Số tiền còn lại</dt>
            <dd className="font-semibold text-spa-dark">{formatPrice(nextRemaining)}</dd>
          </div>
        </dl>

        {localError || error ? (
          <p className="mt-3 text-sm text-rose-700">{localError || error}</p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-full border px-4 py-2 text-sm"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={submit}
            className="rounded-full bg-spa-primary px-4 py-2 text-sm text-white hover:bg-spa-dark disabled:opacity-50"
          >
            {loading ? "Đang ghi nhận..." : "Xác nhận thanh toán"}
          </button>
        </div>
      </div>
    </div>
  );
}
