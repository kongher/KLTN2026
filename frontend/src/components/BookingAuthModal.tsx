import { useEffect, useState, type FormEvent, type InputHTMLAttributes } from "react";
import OtpInput from "./OtpInput";
import RegisterSuccessPopup from "./RegisterSuccessPopup";
import { useAuth } from "../contexts/AuthContext";
import { resendEmailOtpRequest, type RegisterOtpPending } from "../services/authService";
import { getErrorMessage } from "../utils/getErrorMessage";

type Mode = "login" | "register" | "otp";

type BookingAuthModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

function secondsLeft(expiresAt: string) {
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

const fieldClass =
  "mt-1 w-full rounded-xl border border-black/10 px-3 py-2 outline-none placeholder:text-black/30 focus:border-spa-primary";

function EmptyField(props: InputHTMLAttributes<HTMLInputElement>) {
  const [ready, setReady] = useState(false);

  return (
    <input
      {...props}
      readOnly={!ready}
      autoComplete="off"
      onFocus={(event) => {
        setReady(true);
        props.onFocus?.(event);
      }}
    />
  );
}

export default function BookingAuthModal({ open, onClose, onSuccess }: BookingAuthModalProps) {
  const { login, register, verifyEmailOtp, logout } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [formKey, setFormKey] = useState(0);
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE" | "OTHER">("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [pending, setPending] = useState<RegisterOtpPending | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [resendIn, setResendIn] = useState(0);

  function clearFields() {
    setIdentifier("");
    setLoginPassword("");
    setName("");
    setEmail("");
    setPhone("");
    setDateOfBirth("");
    setGender("");
    setRegisterPassword("");
    setConfirmPassword("");
    setOtp("");
    setError("");
    setFormKey((value) => value + 1);
  }

  function showMode(next: "login" | "register") {
    clearFields();
    setMode(next);
  }

  useEffect(() => {
    if (!open) return;
    setMode("login");
    setPending(null);
    setIdentifier("");
    setLoginPassword("");
    setName("");
    setEmail("");
    setPhone("");
    setDateOfBirth("");
    setGender("");
    setRegisterPassword("");
    setConfirmPassword("");
    setOtp("");
    setError("");
    setRegisterSuccess(false);
    setFormKey((value) => value + 1);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !registerSuccess) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, registerSuccess]);

  useEffect(() => {
    if (!pending) return;
    const tick = () => {
      setRemaining(secondsLeft(pending.expiresAt));
      setResendIn(
        Math.max(0, Math.floor((new Date(pending.resendAvailableAt).getTime() - Date.now()) / 1000))
      );
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  if (!open) return null;

  function resetError() {
    setError("");
  }

  async function finishAsCustomer() {
    onSuccess();
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    resetError();
    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), loginPassword);
      if (user.role !== "CUSTOMER") {
        await logout();
        setError("Chỉ tài khoản khách hàng mới hoàn tất được đặt lịch.");
        return;
      }
      await finishAsCustomer();
    } catch (err) {
      setError(getErrorMessage(err, "Đăng nhập thất bại"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    resetError();
    if (registerPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp");
      return;
    }
    const normalizedPhone = phone.replace(/[\s.-]/g, "");
    if (!/^(0|\+84)(3|5|7|8|9)\d{8}$/.test(normalizedPhone)) {
      setError("Số điện thoại chưa đúng định dạng Việt Nam");
      return;
    }
    if (!dateOfBirth) {
      setError("Vui lòng nhập ngày sinh");
      return;
    }
    if (!gender) {
      setError("Vui lòng chọn giới tính");
      return;
    }
    if (
      registerPassword.length < 8 ||
      registerPassword.length > 72 ||
      !/[A-Za-z]/.test(registerPassword) ||
      !/\d/.test(registerPassword)
    ) {
      setError("Mật khẩu cần 8–72 ký tự, gồm chữ và số");
      return;
    }

    setSubmitting(true);
    try {
      const session = await register({
        name: name.trim(),
        email: email.trim(),
        phone: normalizedPhone,
        password: registerPassword,
        dateOfBirth,
        gender,
      });
      setPending(session);
      setOtp("");
      setMode("otp");
    } catch (err) {
      setError(getErrorMessage(err, "Đăng ký thất bại"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(event: FormEvent) {
    event.preventDefault();
    resetError();
    if (!pending || otp.length !== 6) {
      setError("Vui lòng nhập đủ 6 chữ số OTP.");
      return;
    }
    if (remaining <= 0) {
      setError("Mã OTP đã hết hạn. Vui lòng đăng ký lại.");
      return;
    }

    setSubmitting(true);
    try {
      const user = await verifyEmailOtp({ email: email.trim().toLowerCase(), otp });
      if (user.role !== "CUSTOMER") {
        await logout();
        setError("Chỉ tài khoản khách hàng mới hoàn tất được đặt lịch.");
        return;
      }
      setRegisterSuccess(true);
      await new Promise((resolve) => window.setTimeout(resolve, 2000));
      await finishAsCustomer();
    } catch (err) {
      setError(getErrorMessage(err, "Xác thực thất bại"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!email || resendIn > 0) return;
    resetError();
    try {
      const next = await resendEmailOtpRequest(email.trim().toLowerCase());
      setPending(next);
      setOtp("");
    } catch (err) {
      setError(getErrorMessage(err, "Không thể gửi lại mã OTP"));
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-spa-dark/45 px-4 py-8 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-auth-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-spa-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-spa-accent">Lumina Spa</p>
            <h3 id="booking-auth-title" className="mt-2 text-xl font-semibold leading-snug text-spa-dark">
              Vui lòng đăng nhập hoặc đăng ký tài khoản để hoàn tất đặt lịch
            </h3>
            <p className="mt-2 text-sm leading-6 text-spa-muted">
              Dịch vụ và khung giờ bạn đã chọn được giữ nguyên.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-2 py-1 text-sm text-spa-muted hover:bg-spa-primary/10 hover:text-spa-dark"
            aria-label="Đóng"
          >
            Đóng
          </button>
        </div>

        {mode !== "otp" ? (
          <div className="mt-5 flex gap-4 border-b border-black/5 text-sm">
            <button
              type="button"
              onClick={() => showMode("login")}
              className={`pb-2 ${
                mode === "login"
                  ? "border-b-2 border-spa-primary font-medium text-spa-dark"
                  : "text-spa-muted"
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => showMode("register")}
              className={`pb-2 ${
                mode === "register"
                  ? "border-b-2 border-spa-primary font-medium text-spa-dark"
                  : "text-spa-muted"
              }`}
            >
              Đăng ký
            </button>
          </div>
        ) : null}

        {error ? (
          <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        {mode === "login" ? (
          <form
            key={`login-${formKey}`}
            autoComplete="off"
            onSubmit={(event) => void handleLogin(event)}
            className="mt-4 space-y-3"
          >
            <label className="block text-sm text-spa-dark">
              Email hoặc số điện thoại
              <EmptyField
                className={fieldClass}
                name="lumina-booking-login-id"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder="nhap.email@example.com"
                required
              />
            </label>
            <label className="block text-sm text-spa-dark">
              Mật khẩu
              <EmptyField
                type="password"
                className={fieldClass}
                name="lumina-booking-login-secret"
                value={loginPassword}
                onChange={(event) => setLoginPassword(event.target.value)}
                placeholder="Nhập mật khẩu"
                required
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-spa-primary py-2.5 text-sm font-medium text-white hover:bg-spa-dark disabled:opacity-60"
            >
              {submitting ? "Đang đăng nhập..." : "Đăng nhập và hoàn tất"}
            </button>
          </form>
        ) : null}

        {mode === "register" ? (
          <form
            key={`register-${formKey}`}
            autoComplete="off"
            onSubmit={(event) => void handleRegister(event)}
            className="mt-4 space-y-3"
          >
            <label className="block text-sm text-spa-dark">
              Họ tên
              <EmptyField
                className={fieldClass}
                name="lumina-booking-signup-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nguyễn Văn A"
                required
              />
            </label>
            <label className="block text-sm text-spa-dark">
              Email
              <EmptyField
                type="email"
                className={fieldClass}
                name="lumina-booking-signup-mail"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nhap.email@example.com"
                required
              />
            </label>
            <label className="block text-sm text-spa-dark">
              Số điện thoại
              <EmptyField
                className={fieldClass}
                name="lumina-booking-signup-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="0901234567"
                required
              />
            </label>
            <label className="block text-sm text-spa-dark">
              Ngày sinh
              <input
                type="date"
                className={fieldClass}
                name="lumina-booking-signup-dob"
                value={dateOfBirth}
                onChange={(event) => setDateOfBirth(event.target.value)}
                max={new Date().toISOString().slice(0, 10)}
                autoComplete="off"
                required
              />
            </label>
            <label className="block text-sm text-spa-dark">
              Giới tính
              <select
                className={fieldClass}
                name="lumina-booking-signup-gender"
                value={gender}
                onChange={(event) => setGender(event.target.value as "" | "MALE" | "FEMALE" | "OTHER")}
                required
              >
                <option value="">Chọn giới tính</option>
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
                <option value="OTHER">Khác</option>
              </select>
            </label>
            <label className="block text-sm text-spa-dark">
              Mật khẩu
              <EmptyField
                type="password"
                className={fieldClass}
                name="lumina-booking-signup-secret"
                value={registerPassword}
                onChange={(event) => setRegisterPassword(event.target.value)}
                placeholder="Ít nhất 8 ký tự, gồm chữ và số"
                required
              />
            </label>
            <label className="block text-sm text-spa-dark">
              Xác nhận mật khẩu
              <EmptyField
                type="password"
                className={fieldClass}
                name="lumina-booking-signup-secret-confirm"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Nhập lại mật khẩu"
                required
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-spa-accent py-2.5 text-sm font-medium text-spa-dark hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? "Đang gửi mã OTP..." : "Đăng ký"}
            </button>
          </form>
        ) : null}

        {mode === "otp" && pending ? (
          <form onSubmit={(event) => void handleVerify(event)} className="mt-5 space-y-4">
            <p className="text-sm text-spa-muted">
              Mã gồm 6 chữ số đã được gửi tới {pending.email}.
            </p>
            <p className="text-center text-sm text-spa-muted">
              {remaining > 0 ? (
                <>
                  Mã hết hạn sau:{" "}
                  <span className="font-semibold text-spa-accent">{formatCountdown(remaining)}</span>
                </>
              ) : (
                <span className="text-rose-700">Mã OTP đã hết hạn.</span>
              )}
            </p>
            <OtpInput value={otp} onChange={setOtp} disabled={submitting || remaining <= 0} />
            <button
              type="submit"
              disabled={submitting || remaining <= 0 || otp.length !== 6}
              className="w-full rounded-full bg-spa-primary py-2.5 text-sm font-medium text-white hover:bg-spa-dark disabled:opacity-60"
            >
              {submitting ? "Đang xác thực..." : "Xác nhận và hoàn tất đặt lịch"}
            </button>
            <div className="flex flex-col gap-2 text-center text-sm">
              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={resendIn > 0 || remaining <= 0}
                className="text-spa-primary hover:underline disabled:text-spa-muted"
              >
                {resendIn > 0 ? `Gửi lại mã sau ${resendIn}s` : "Gửi lại mã OTP"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPending(null);
                  setRegisterPassword("");
                  setConfirmPassword("");
                  setOtp("");
                  setError("");
                  setFormKey((value) => value + 1);
                  setMode("register");
                }}
                className="text-spa-muted hover:underline"
              >
                Quay lại đăng ký
              </button>
            </div>
          </form>
        ) : null}
      </div>
      <RegisterSuccessPopup open={registerSuccess} />
    </div>
  );
}
