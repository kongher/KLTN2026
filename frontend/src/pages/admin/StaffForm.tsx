import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ChangeEmailDialog from "../../components/ChangeEmailDialog";
import ImageUpload from "../../components/ImageUpload";
import { createStaff, fetchStaff, requestStaffEmailChange, updateStaff } from "../../services/staffService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { generateTempPassword } from "../../utils/generateTempPassword";

export default function StaffForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE" | "OTHER">("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);

  useEffect(() => {
    if (!saved || !id) return;
    const timer = window.setTimeout(() => {
      navigate(`/admin/staff/${id}`);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [saved, id, navigate]);

  useEffect(() => {
    if (!id) return;
    fetchStaff(id)
      .then((staff) => {
        setName(staff.name);
        setEmail(staff.email);
        setPhone(staff.phone);
        setSpecialization(staff.specialization || "");
        setDateOfBirth(staff.dateOfBirth || "");
        setGender(staff.gender || "");
        setAvatar(staff.avatar || "");
      })
      .catch((err) => setError(getErrorMessage(err, "Không tải được nhân viên")));
  }, [id]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      if (isEdit && id) {
        await updateStaff(id, {
          name,
          phone,
          specialization,
          dateOfBirth,
          gender,
          avatar,
        });
        setSaved(true);
        return;
      } else {
        await createStaff({
          name,
          email,
          phone,
          password,
          specialization,
          dateOfBirth,
          gender,
          avatar,
        });
        navigate("/admin/staff");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Không lưu được nhân viên"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-2xl bg-spa-white p-6 shadow-sm">
      <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Quản lý nhân viên</p>
      <h2 className="mt-1 text-2xl font-semibold text-spa-dark">
        {isEdit ? "Sửa thông tin nhân viên" : "Thêm nhân viên mới"}
      </h2>
      {isEdit ? (
        <p className="mt-2 text-sm text-spa-muted">
        </p>
      ) : null}
      <form onSubmit={(event) => void handleSubmit(event)} className="mt-6 space-y-4">
        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
        <label className="block text-sm">
          Họ tên
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        {isEdit ? (
          <div className="text-sm">
            <span>Email</span>
            <div className="mt-1 flex gap-2">
              <input
                readOnly
                className="min-w-0 flex-1 rounded-xl border bg-spa-bg px-3 py-2"
                value={email}
              />
              <button
                type="button"
                onClick={() => setEmailDialogOpen(true)}
                className="shrink-0 rounded-xl border px-4 py-2 font-medium text-spa-primary"
              >
                Thay đổi
              </button>
            </div>
            <p className="mt-1 text-xs text-spa-muted">
              Email mới chỉ có hiệu lực sau khi nhân viên xác minh mã OTP.{" "}
              <Link to={`/admin/accounts/${id}/edit`} className="text-spa-primary">
                Sửa tài khoản
              </Link>
            </p>
          </div>
        ) : (
          <>
            <label className="block text-sm">
              Email đăng nhập
              <input
                type="email"
                className="mt-1 w-full rounded-xl border px-3 py-2"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <div className="block text-sm">
              <span className="flex flex-wrap items-center justify-between gap-2">
                Mật khẩu tạm
                <button
                  type="button"
                  onClick={() => setPassword(generateTempPassword())}
                  className="text-xs font-medium text-spa-primary hover:underline"
                >
                  Tạo mật khẩu tạm
                </button>
              </span>
              <input
                type="text"
                className="mt-1 w-full rounded-xl border px-3 py-2 font-mono"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={4}
                maxLength={72}
                autoComplete="new-password"
                placeholder="4–72 ký tự — nhân viên đổi ở lần đăng nhập đầu"
              />
              <p className="mt-1 text-xs text-spa-muted">
              </p>
            </div>
          </>
        )}
        <label className="block text-sm">
          Số điện thoại
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          Ngày sinh
          <input
            type="date"
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            required={!isEdit}
          />
        </label>
        <label className="block text-sm">
          Giới tính
          <select
            className="mt-1 w-full rounded-xl border bg-spa-white px-3 py-2"
            value={gender}
            onChange={(event) => setGender(event.target.value as "" | "MALE" | "FEMALE" | "OTHER")}
            required={!isEdit}
          >
            <option value="">Chọn giới tính</option>
            <option value="MALE">Nam</option>
            <option value="FEMALE">Nữ</option>
            <option value="OTHER">Khác</option>
          </select>
        </label>
        <label className="block text-sm">
          Chuyên môn
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={specialization}
            onChange={(event) => setSpecialization(event.target.value)}
            placeholder="Chăm sóc da mặt, massage..."
          />
        </label>
        <ImageUpload
          label="Ảnh đại diện"
          value={avatar}
          onChange={setAvatar}
          folder="spa-management/avatars"
        />
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || saved}
            className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-60"
          >
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
          <Link to={id ? `/admin/staff/${id}` : "/admin/staff"} className="rounded-full border px-5 py-2.5">
            Hủy
          </Link>
        </div>
      </form>
      {isEdit ? (
        <ChangeEmailDialog
          open={emailDialogOpen}
          currentEmail={email}
          mode="admin"
          onClose={() => setEmailDialogOpen(false)}
          onRequest={async (nextEmail) => {
            await requestStaffEmailChange(id!, nextEmail);
          }}
        />
      ) : null}
      {saved ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-save-success-title"
            className="w-full max-w-sm rounded-2xl bg-white px-6 py-7 text-center shadow-lg"
          >
            <p id="staff-save-success-title" className="text-base font-medium text-stone-900">
              Bạn đã sửa thông tin nhân viên thành công.
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
