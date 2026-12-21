import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import AuthCard from "../../components/AuthCard";
import { useAuth } from "../../contexts/AuthContext";
import { setInitialPasswordRequest } from "../../services/authService";
import { getErrorMessage } from "../../utils/getErrorMessage";

function isStrongPassword(value: string) {
  if (value.length < 8 || value.length > 72) return false;
  return /[A-Za-z]/.test(value) && /\d/.test(value);
}

export default function StaffFirstPasswordChange() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (!isStrongPassword(newPassword)) {
      setError("Mật khẩu mới phải từ 8–72 ký tự, có ít nhất một chữ và một số.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Xác nhận mật khẩu không khớp.");
      return;
    }

    setSubmitting(true);
    try {
      await setInitialPasswordRequest(newPassword);
      await refreshUser();
      navigate(user?.role === "CUSTOMER" ? "/customer/dashboard" : "/staff/dashboard", {
        replace: true,
      });
    } catch (err) {
      setError(getErrorMessage(err, "Không đổi được mật khẩu"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title="Đổi mật khẩu lần đầu"
      subtitle={`Xin chào ${user?.name || "bạn"}. Hãy đặt mật khẩu mới để tiếp tục sử dụng hệ thống.`}
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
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
            autoComplete="new-password"
            required
          />
        </label>
        <label className="block text-sm">
          Nhập lại mật khẩu mới
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 outline-none focus:border-rose-500"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <p className="text-xs text-stone-500">
          Mật khẩu mới tối thiểu 8 ký tự, gồm chữ và số.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-rose-700 py-2.5 font-medium text-white hover:bg-rose-800 disabled:opacity-60"
        >
          {submitting ? "Đang lưu..." : "Lưu mật khẩu mới"}
        </button>
      </form>
      <button
        type="button"
        onClick={() => void handleLogout()}
        className="mt-4 w-full text-center text-sm text-stone-600 hover:text-rose-700"
      >
        Đăng xuất
      </button>
    </AuthCard>
  );
}