import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthCard from "../../components/AuthCard";
import { useAuth } from "../../contexts/AuthContext";
import type { RegisterOtpPending } from "../../services/authService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import VerifyEmailOtp from "./VerifyEmailOtp";

type Step = "form" | "otp";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE" | "OTHER">("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pending, setPending] = useState<RegisterOtpPending | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp");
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

    setSubmitting(true);
    try {
      const session = await register({ name, email, phone, password, dateOfBirth, gender });
      setPending(session);
      setStep("otp");
    } catch (err) {
      setError(getErrorMessage(err, "Đăng ký thất bại"));
    } finally {
      setSubmitting(false);
    }
  }

  function leaveRegister() {
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === "number" && historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate("/login", { replace: true });
  }

  if (step === "otp" && pending) {
    return (
      <VerifyEmailOtp
        email={email.trim().toLowerCase()}
        maskedEmail={pending.email}
        pending={pending}
        onSessionUpdate={setPending}
        onBack={() => {
          setStep("form");
          setPending(null);
          setError("");
        }}
        onExpired={() => {
          setStep("form");
          setPending(null);
          setError("Mã OTP đã hết hạn. Vui lòng đăng ký lại.");
        }}
      />
    );
  }

  return (
    <AuthCard title="Đăng ký">
      <button
        type="button"
        aria-label="Đóng"
        onClick={leaveRegister}
        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-xl leading-none text-stone-500 hover:bg-stone-100 hover:text-stone-800"
      >
        ×
      </button>
      <form
        autoComplete="off"
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4"
      >
        {error ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}
        <label className="block text-sm">
          Họ tên
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-[#C9A46C]"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            required
          />
        </label>
        <label className="block text-sm">
          Email
          <input
            type="email"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-[#C9A46C]"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="off"
            placeholder="Nhập email"
            required
          />
        </label>
        <label className="block text-sm">
          Số điện thoại
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-[#C9A46C]"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="off"
            placeholder="0901234567"
            required
          />
        </label>
        <label className="block text-sm">
          Ngày sinh
          <input
            type="date"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-[#C9A46C]"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            required
          />
        </label>
        <label className="block text-sm">
          Giới tính
          <select
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-[#C9A46C]"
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
        <label className="block text-sm">
          Mật khẩu
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-[#C9A46C]"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Hãy nhập mật khẩu"
            required
          />
        </label>
        <label className="block text-sm">
          Xác nhận mật khẩu
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-[#C9A46C]"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#C9A46C] py-2.5 font-medium text-white hover:bg-[#b8935b] disabled:opacity-60"
        >
          {submitting ? "Đang gửi mã OTP..." : "Đăng ký"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-stone-600">
        Đã có tài khoản?{" "}
        <Link to="/login" className="text-[#C9A46C] hover:underline">
          Đăng nhập
        </Link>
      </p>
    </AuthCard>
  );
}