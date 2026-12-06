import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthCard from "../../components/AuthCard";
import { resetPasswordRequest } from "../../services/authService";
import { getErrorMessage } from "../../utils/getErrorMessage";

type ResetLocationState = {
  resetToken?: string;
};

export default function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state as ResetLocationState | null) ?? {};
  const token = state.resetToken ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(
    token ? "" : "Phiên đặt lại mật khẩu không hợp lệ. Vui lòng xác thực OTP lại."
  );
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("Phiên đặt lại mật khẩu không hợp lệ. Vui lòng xác thực OTP lại.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp");
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordRequest(token, newPassword);
      setSuccessMessage("Bạn đã đặt lại mật khẩu thành công");
      window.setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1000);
    } catch (err) {
      setError(getErrorMessage(err, "Đặt lại mật khẩu thất bại"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title="Đặt lại mật khẩu" subtitle="Nhập mật khẩu mới cho tài khoản của bạn.">
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        {successMessage ? (
          <p className="rounded-lg bg-teal-50 px-3 py-2 text-center text-sm font-medium text-teal-800">
            {successMessage}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}
        <label className="block text-sm">
          Mật khẩu mới
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-rose-500"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            disabled={!token || Boolean(successMessage)}
          />
        </label>
        <label className="block text-sm">
          Xác nhận mật khẩu
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-rose-500"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            disabled={!token || Boolean(successMessage)}
          />
        </label>
        <button
          type="submit"
          disabled={submitting || !token || Boolean(successMessage)}
          className="w-full rounded-lg bg-rose-700 py-2.5 font-medium text-white hover:bg-rose-800 disabled:opacity-60"
        >
          {successMessage ? "Đã lưu" : submitting ? "Đang lưu..." : "Đặt lại mật khẩu"}
        </button>
      </form>
      {!token ? (
        <p className="mt-4 text-center text-sm">
          <Link to="/forgot-password" className="text-rose-700 hover:underline">
            Quay lại quên mật khẩu
          </Link>
        </p>
      ) : null}
      <p className="mt-5 text-center text-sm">
        <Link to="/login" className="text-rose-700 hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </AuthCard>
  );
}