import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import AuthCard from "../../components/AuthCard";
import {
  forgotPasswordRequest,
  type PasswordResetOtpPending,
} from "../../services/authService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import VerifyPasswordResetOtp from "./VerifyPasswordResetOtp";

type Step = "email" | "otp";

export default function ForgotPassword() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pending, setPending] = useState<PasswordResetOtpPending | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const result = await forgotPasswordRequest(email);
      setPending(result.data);
      setStep("otp");
    } catch (err) {
      setError(getErrorMessage(err, "Không gửi được mã OTP"));
    } finally {
      setSubmitting(false);
    }
  }

  if (step === "otp" && pending) {
    return (
      <VerifyPasswordResetOtp
        email={email.trim().toLowerCase()}
        maskedEmail={pending.email}
        pending={pending}
        onSessionUpdate={setPending}
        onBack={() => {
          setStep("email");
          setPending(null);
          setError("");
        }}
        onExpired={() => {
          setStep("email");
          setPending(null);
          setError("Mã OTP đã hết hạn. Vui lòng gửi lại mã.");
        }}
      />
    );
  }

  return (
    <AuthCard
      title="Quên mật khẩu"
      subtitle="Nhập email đăng ký để nhận mã OTP đặt lại mật khẩu."
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        {error ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}
        <label className="block text-sm">
          Email
          <input
            type="email"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-rose-500"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-rose-700 py-2.5 font-medium text-white hover:bg-rose-800 disabled:opacity-60"
        >
          {submitting ? "Đang gửi mã..." : "Gửi mã OTP"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm">
        <Link to="/login" className="text-rose-700 hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </AuthCard>
  );
}