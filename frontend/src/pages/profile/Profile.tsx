import { useEffect, useState, type FormEvent } from "react";
import Avatar from "../../components/Avatar";
import ChangeEmailDialog from "../../components/ChangeEmailDialog";
import ImageUpload from "../../components/ImageUpload";
import { useAuth } from "../../contexts/useAuth";
import {
  changePasswordRequest,
  fetchMe,
  fetchMyEmailChangeRequest,
  requestMyEmailChangeRequest,
  resendMyEmailChangeRequest,
  updateProfileRequest,
  verifyMyEmailChangeRequest,
} from "../../services/authService";
import type { ProfileUser } from "../../types/auth";
import type { EmailChangeRequest } from "../../types/staff";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { formatDateVi, GENDER_LABEL } from "../../utils/statusLabels";

function genderText(value: ProfileUser["gender"]) {
  if (!value) return "—";
  return GENDER_LABEL[value] || value;
}

function dateOfBirthText(value: string | null | undefined) {
  if (!value) return "—";
  return formatDateVi(value);
}

type ViewMode = "view" | "edit" | "password";

export default function Profile() {
  const { setUser } = useAuth();
  const [mode, setMode] = useState<ViewMode>("view");
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatar, setAvatar] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE" | "OTHER">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<EmailChangeRequest | null>(null);

  function syncForm(data: ProfileUser) {
    setProfile(data);
    setName(data.name);
    setPhone(data.phone);
    setAvatar(data.avatar || "");
    setDateOfBirth(data.dateOfBirth || "");
    setGender(data.gender || "");
    setUser(data);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await fetchMe();
        if (cancelled) return;
        setProfile(data);
        setName(data.name);
        setPhone(data.phone);
        setAvatar(data.avatar || "");
        setDateOfBirth(data.dateOfBirth || "");
        setGender(data.gender || "");
        setUser(data);
        if (data.role === "CUSTOMER") {
          const pending = await fetchMyEmailChangeRequest();
          if (!cancelled) setPendingEmail(pending);
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [setUser]);

  function openEdit() {
    if (!profile) return;
    syncForm(profile);
    setError("");
    setMessage("");
    setMode("edit");
  }

  function openPasswordForm() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setMessage("");
    setMode("password");
  }

  function backToView() {
    if (profile) syncForm(profile);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setMode("view");
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (profile?.role === "CUSTOMER") {
      if (!dateOfBirth) {
        setError("Vui lòng nhập ngày sinh");
        return;
      }
      if (!gender) {
        setError("Vui lòng chọn giới tính");
        return;
      }
    }

    setSaving(true);

    try {
      const updated = await updateProfileRequest({
        name,
        phone,
        avatar,
        ...(profile?.role === "CUSTOMER" && gender
          ? { dateOfBirth, gender }
          : {}),
      });
      syncForm(updated);
      setMessage("Đã cập nhật hồ sơ");
      setMode("view");
    } catch (err) {
      setError(getErrorMessage(err, "Cập nhật thất bại"));
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (newPassword !== confirmPassword) {
      setError("Xác nhận mật khẩu không khớp.");
      return;
    }

    setSaving(true);

    try {
      await changePasswordRequest(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Đã đổi mật khẩu");
      setMode("view");
    } catch (err) {
      setError(getErrorMessage(err, "Đổi mật khẩu thất bại"));
    } finally {
      setSaving(false);
    }
  }

  if (!profile && !error) {
    return <p className="text-spa-muted">Đang tải hồ sơ...</p>;
  }

  if (mode === "password") {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-black/5 bg-spa-white p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-semibold text-spa-dark">Đổi mật khẩu</h2>
        <p className="mt-1 text-sm text-spa-muted">Nhập mật khẩu hiện tại và mật khẩu mới.</p>
        <form onSubmit={(event) => void handleChangePassword(event)} className="mt-4 space-y-4">
          {error ? <p className="text-sm text-rose-700">{error}</p> : null}
          <label className="block text-sm text-spa-dark">
            Mật khẩu hiện tại
            <input
              type="password"
              className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          <label className="block text-sm text-spa-dark">
            Mật khẩu mới
            <input
              type="password"
              className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              autoComplete="new-password"
            />
          </label>
          <label className="block text-sm text-spa-dark">
            Nhập lại mật khẩu mới
            <input
              type="password"
              className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              autoComplete="new-password"
            />
          </label>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-60"
            >
              {saving ? "Đang lưu..." : "Đổi mật khẩu"}
            </button>
            <button
              type="button"
              onClick={backToView}
              className="rounded-full border border-black/10 px-5 py-2.5"
            >
              Quay lại
            </button>
          </div>
        </form>
      </section>
    );
  }

  if (mode === "edit") {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-black/5 bg-spa-white p-5 shadow-sm sm:p-6">
        <div className="mb-4">
          <h2 className="text-xl font-semibold text-spa-dark">Chỉnh sửa thông tin cá nhân</h2>
          {profile?.role === "CUSTOMER" ? null : (
            <p className="text-sm text-spa-muted">Cập nhật họ tên, số điện thoại và avatar.</p>
          )}
        </div>

        <div className="flex flex-row items-start gap-4 border-b border-black/5 pb-5 sm:gap-6">
          <div className="shrink-0">
            <ImageUpload
              label="Ảnh đại diện"
              hideLabel
              variant="profile"
              value={avatar}
              onChange={setAvatar}
              folder="spa-management/avatars"
            />
          </div>
          <div className="min-w-0 flex-1 sm:pt-1">
            <p className="truncate text-lg font-semibold text-spa-dark">{name || "—"}</p>
            <p className="mt-0.5 truncate text-sm text-spa-muted">{profile?.email || "—"}</p>
          </div>
        </div>

        <form onSubmit={(event) => void handleSave(event)} className="mt-5 space-y-4">
          {error ? <p className="text-sm text-rose-700">{error}</p> : null}
          <label className="block text-sm text-spa-dark">
            Họ tên
            <input
              className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className="text-sm text-spa-dark">
            <span>Email</span>
            {profile?.role === "CUSTOMER" && pendingEmail ? (
              <p className="mt-1 text-xs text-spa-muted">
                Đang chờ xác minh {pendingEmail.newEmail}. Email hiện tại được giữ đến khi nhập đúng mã OTP.
              </p>
            ) : null}
            <div className="mt-1 flex gap-2">
              <input
                className="min-w-0 flex-1 rounded-xl border border-black/10 bg-spa-bg/80 px-3 py-2 text-spa-muted"
                value={profile?.email || ""}
                disabled
                readOnly
              />
              {profile?.role === "CUSTOMER" ? (
                <button
                  type="button"
                  onClick={() => setEmailDialogOpen(true)}
                  className="shrink-0 rounded-xl border px-4 py-2 font-medium text-spa-primary"
                >
                  Thay đổi
                </button>
              ) : null}
            </div>
          </div>
          <label className="block text-sm text-spa-dark">
            Số điện thoại
            <input
              className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          {profile?.role === "CUSTOMER" ? (
            <>
              <label className="block text-sm text-spa-dark">
                Ngày sinh
                <input
                  type="date"
                  className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                  required
                />
              </label>
              <label className="block text-sm text-spa-dark">
                Giới tính
                <select
                  className="mt-1 w-full rounded-xl border border-black/10 bg-spa-white px-3 py-2"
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
            </>
          ) : null}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-spa-primary px-5 py-2.5 font-medium text-white hover:bg-spa-dark disabled:opacity-60"
            >
              {saving ? "Đang lưu..." : "Lưu hồ sơ"}
            </button>
            <button type="button" onClick={backToView} className="rounded-full border px-5 py-2.5">
              Hủy
            </button>
          </div>
        </form>
        {profile?.role === "CUSTOMER" ? (
          <ChangeEmailDialog
            open={emailDialogOpen}
            currentEmail={profile.email}
            mode="owner"
            pendingNewEmail={pendingEmail?.newEmail}
            onClose={() => setEmailDialogOpen(false)}
            onRequest={async (nextEmail) => {
              setPendingEmail(await requestMyEmailChangeRequest(nextEmail));
            }}
            onVerify={async (otp) => {
              const updated = await verifyMyEmailChangeRequest(otp);
              syncForm(updated);
              setPendingEmail(null);
              setMessage("Đã cập nhật email");
            }}
            onResend={async () => {
              setPendingEmail(await resendMyEmailChangeRequest());
            }}
          />
        ) : null}
      </section>
    );
  }

  if (!profile) {
    return (
      <section className="mx-auto max-w-xl rounded-2xl bg-spa-white p-6 shadow-sm">
        <p className="text-sm text-rose-700">{error || "Không tải được hồ sơ."}</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-black/5 bg-spa-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <Avatar name={profile.name} src={profile.avatar} className="h-16 w-16 text-lg" />
        <div>
          <h2 className="text-xl font-semibold text-spa-dark">Hồ sơ của tôi</h2>
          <p className="text-sm text-spa-muted">Thông tin cá nhân</p>
        </div>
      </div>

      {message ? <p className="mb-4 text-sm text-spa-primary">{message}</p> : null}
      {error ? <p className="mb-4 text-sm text-rose-700">{error}</p> : null}

      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-spa-muted">Họ tên</dt>
          <dd className="mt-0.5 font-medium text-spa-dark">{profile.name}</dd>
        </div>
        <div>
          <dt className="text-spa-muted">Email</dt>
          <dd className="mt-0.5 font-medium text-spa-dark">{profile.email}</dd>
          {profile.role === "CUSTOMER" && pendingEmail ? (
            <dd className="mt-1 text-xs text-spa-muted">
              Đang chờ xác minh {pendingEmail.newEmail}.{" "}
              <button
                type="button"
                onClick={() => setEmailDialogOpen(true)}
                className="font-medium text-spa-primary"
              >
                Nhập mã OTP
              </button>
            </dd>
          ) : null}
        </div>
        <div>
          <dt className="text-spa-muted">Số điện thoại</dt>
          <dd className="mt-0.5 font-medium text-spa-dark">{profile.phone || "—"}</dd>
        </div>
        {profile.role === "CUSTOMER" ? (
          <>
            <div>
              <dt className="text-spa-muted">Ngày sinh</dt>
              <dd className="mt-0.5 font-medium text-spa-dark">{dateOfBirthText(profile.dateOfBirth)}</dd>
            </div>
            <div>
              <dt className="text-spa-muted">Giới tính</dt>
              <dd className="mt-0.5 font-medium text-spa-dark">{genderText(profile.gender)}</dd>
            </div>
          </>
        ) : null}
      </dl>

      <div className="mt-6 space-y-3 border-t border-black/5 pt-4">
        <button
          type="button"
          onClick={openEdit}
          className="w-full rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark"
        >
          Chỉnh sửa thông tin cá nhân
        </button>
        <button
          type="button"
          onClick={openPasswordForm}
          className="w-full rounded-full border border-black/10 px-5 py-2.5 text-sm font-medium text-spa-dark hover:bg-spa-bg"
        >
          Đổi mật khẩu
        </button>
      </div>
      {profile.role === "CUSTOMER" ? (
        <ChangeEmailDialog
          open={emailDialogOpen}
          currentEmail={profile.email}
          mode="owner"
          initialStep="otp"
          pendingNewEmail={pendingEmail?.newEmail}
          onClose={() => setEmailDialogOpen(false)}
          onRequest={async (nextEmail) => {
            setPendingEmail(await requestMyEmailChangeRequest(nextEmail));
          }}
          onVerify={async (otp) => {
            const updated = await verifyMyEmailChangeRequest(otp);
            syncForm(updated);
            setPendingEmail(null);
            setMessage("Đã cập nhật email");
          }}
          onResend={async () => {
            setPendingEmail(await resendMyEmailChangeRequest());
          }}
        />
      ) : null}
    </section>
  );
}