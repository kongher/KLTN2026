import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { getPostLoginPath } from "../contexts/authPaths";
import { useAuth } from "../contexts/useAuth";
import { getErrorMessage } from "../utils/getErrorMessage";

type ChangeEmailDialogProps = {
  open: boolean;
  currentEmail: string;
  mode: "owner" | "admin";
  pendingNewEmail?: string | null;
  initialStep?: "email" | "otp";
  onClose: () => void;
  onRequest: (newEmail: string) => Promise<void>;
  onVerify?: (otp: string) => Promise<void>;
  onResend?: () => Promise<void>;
};

export default function ChangeEmailDialog(props: ChangeEmailDialogProps) {
  if (!props.open) return null;
  return <ChangeEmailDialogContent key={props.initialStep || "email"} {...props} />;
}

function ChangeEmailDialogContent({
  currentEmail,
  mode,
  pendingNewEmail,
  initialStep = "email",
  onClose,
  onRequest,
  onVerify,
  onResend,
}: ChangeEmailDialogProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState<"email" | "otp" | "sent">(initialStep === "otp" ? "otp" : "email");
  const [newEmail, setNewEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  function closeAndLeave() {
    onClose();
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === "number" && historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate(user ? getPostLoginPath(user) : "/home");
  }

  const targetEmail = newEmail.trim() || pendingNewEmail || "";

  async function submitEmail(event: FormEvent) {
    event.preventDefault();
    setError("");
    setWorking(true);
    try {
      await onRequest(newEmail.trim());
      setStep(mode === "owner" ? "otp" : "sent");
    } catch (err) {
      setError(getErrorMessage(err, "Không gửi được yêu cầu đổi email"));
    } finally {
      setWorking(false);
    }
  }

  async function submitOtp(event: FormEvent) {
    event.preventDefault();
    if (!onVerify) return;
    setError("");
    setWorking(true);
    try {
      await onVerify(otp.trim());
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Không xác minh được email"));
    } finally {
      setWorking(false);
    }
  }

  async function resend() {
    if (!onResend) return;
    setError("");
    setWorking(true);
    try {
      await onResend();
    } catch (err) {
      setError(getErrorMessage(err, "Không gửi lại được mã"));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-email-title"
        className="relative w-full max-w-md rounded-2xl bg-spa-white p-6 shadow-lg"
      >
        <button
          type="button"
          onClick={closeAndLeave}
          aria-label="Đóng"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-spa-muted transition hover:bg-spa-bg hover:text-spa-dark active:scale-95 active:bg-spa-primary/15"
        >
          <span className="text-xl leading-none">×</span>
        </button>
        {step === "email" ? (
          <form onSubmit={(event) => void submitEmail(event)}>
            <h3 id="change-email-title" className="pr-8 text-xl font-semibold text-spa-dark">
              Thay đổi email
            </h3>
            <p className="mt-2 text-sm leading-6 text-spa-muted">
              Nhập địa chỉ email mới mà bạn muốn sử dụng cho tài khoản.
            </p>
            <p className="mt-4 text-sm text-spa-muted">Email hiện tại</p>
            <p className="mt-1 font-medium text-spa-dark">{currentEmail}</p>
            <label className="mt-4 block text-sm">
              Email mới
              <input
                type="email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                required
                autoFocus
                className="mt-1 w-full rounded-xl border px-3 py-2"
              />
            </label>
            {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={working}
                className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-60"
              >
                {working ? "Đang kiểm tra..." : "Tiếp tục"}
              </button>
              <button type="button" onClick={onClose} className="rounded-full border px-5 py-2.5">
                Đóng
              </button>
            </div>
          </form>
        ) : null}

        {step === "otp" ? (
          <form onSubmit={(event) => void submitOtp(event)}>
            <h3 id="change-email-title" className="pr-8 text-xl font-semibold text-spa-dark">
              Xác minh email
            </h3>
            <p className="mt-3 text-sm leading-6 text-spa-muted">
              Mã OTP đã được gửi đến {targetEmail}.
            </p>
            <label className="mt-4 block text-sm">
              Mã OTP
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                autoFocus
                className="mt-1 w-full rounded-xl border px-3 py-2 tracking-[0.3em]"
              />
            </label>
            {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={working || otp.length !== 6}
                className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-60"
              >
                {working ? "Đang xác minh..." : "Xác nhận"}
              </button>
              <button
                type="button"
                disabled={working}
                onClick={() => void resend()}
                className="rounded-full border px-5 py-2.5 disabled:opacity-60"
              >
                Gửi lại mã
              </button>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep("email");
                }}
                className="rounded-full border px-5 py-2.5"
              >
                Đổi email khác
              </button>
            </div>
          </form>
        ) : null}

        {step === "sent" ? (
          <div>
            <h3 id="change-email-title" className="pr-8 text-xl font-semibold text-spa-dark">
              Đã gửi yêu cầu đổi email
            </h3>
            <p className="mt-3 text-sm leading-6 text-spa-muted">
              Mã xác minh đã được gửi đến <span className="font-medium text-spa-dark">{targetEmail}</span>.
              Email hiện tại vẫn là <span className="font-medium text-spa-dark">{currentEmail}</span> cho đến
              khi nhân viên nhập mã OTP trong hồ sơ cá nhân.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark"
            >
              Đóng
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
