import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ChangeEmailDialog from "../../components/ChangeEmailDialog";
import ImageUpload from "../../components/ImageUpload";
import {
  createCustomer,
  fetchCustomer,
  requestCustomerEmailChange,
  updateCustomer,
} from "../../services/customerService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { generateTempPassword } from "../../utils/generateTempPassword";

export default function CustomerForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE" | "OTHER">("");
  const [address, setAddress] = useState("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetchCustomer(id)
      .then((customer) => {
        setName(customer.name);
        setEmail(customer.email);
        setPhone(customer.phone || "");
        setDateOfBirth(customer.dateOfBirth || "");
        setGender((customer.gender as "" | "MALE" | "FEMALE" | "OTHER") || "");
        setAddress(customer.address || "");
        setAvatar(customer.avatar || "");
      })
      .catch((err) => setError(getErrorMessage(err, "Không tải được khách hàng")));
  }, [id]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (isEdit && id) {
        await updateCustomer(id, {
          name,
          phone,
          dateOfBirth,
          gender,
          address,
          avatar,
        });
        navigate(`/admin/customers/${id}`);
        return;
      }

      if (gender !== "MALE" && gender !== "FEMALE" && gender !== "OTHER") {
        setError("Vui lòng chọn giới tính");
        return;
      }

      await createCustomer({
        name,
        email,
        phone,
        password,
        dateOfBirth,
        gender,
        address,
        avatar,
      });
      navigate("/admin/customers");
    } catch (err) {
      setError(getErrorMessage(err, "Không lưu được khách hàng"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-2xl bg-spa-white p-6 shadow-sm">
      <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Quản lý khách hàng</p>
      <h2 className="mt-1 text-2xl font-semibold text-spa-dark">
        {isEdit ? "Sửa thông tin khách hàng" : "Thêm khách hàng mới"}
      </h2>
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
                placeholder="4–72 ký tự — khách hàng đổi ở lần đăng nhập đầu"
              />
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
          Địa chỉ
          <input
            className="mt-1 w-full rounded-xl border px-3 py-2"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            maxLength={255}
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
            disabled={saving}
            className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-60"
          >
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
          <Link to={id ? `/admin/customers/${id}` : "/admin/customers"} className="rounded-full border px-5 py-2.5">
            Hủy
          </Link>
        </div>
      </form>
      {isEdit && id ? (
        <ChangeEmailDialog
          open={emailDialogOpen}
          currentEmail={email}
          mode="admin"
          onClose={() => setEmailDialogOpen(false)}
          onRequest={async (nextEmail) => {
            await requestCustomerEmailChange(id, nextEmail);
          }}
        />
      ) : null}
    </section>
  );
}
