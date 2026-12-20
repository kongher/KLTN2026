import ImageUpload from "../../components/ImageUpload";
import AdminHomeSettingsShell, {
  AdminSettingsField,
  homeSettingsInputClass,
} from "../../components/admin/AdminHomeSettingsShell";
import { useHomeSettingsForm } from "../../hooks/useHomeSettingsForm";
import type { GalleryItem } from "../../types/home";

export default function AdminHomeContactSettings() {
  const { form, patch, saving, message, error, handleSubmit } = useHomeSettingsForm();
  const inputClass = homeSettingsInputClass;

  return (
    <AdminHomeSettingsShell
      eyebrow="Cài đặt trang chủ"
      title="Thông tin liên hệ"
      description="Tên spa, hotline, địa chỉ, mạng xã hội và gallery không gian hiển thị trên trang chủ."
      saving={saving}
      message={message}
      error={error}
      onSubmit={(event) => void handleSubmit(event)}
    >
      <section className="rounded-2xl bg-spa-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-spa-dark">Thông tin spa & liên hệ</h3>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <AdminSettingsField label="Tên spa">
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) => patch("name", e.target.value)}
              required
            />
          </AdminSettingsField>
          <AdminSettingsField label="Điện thoại">
            <input className={inputClass} value={form.phone} onChange={(e) => patch("phone", e.target.value)} />
          </AdminSettingsField>
          <AdminSettingsField label="Email">
            <input className={inputClass} value={form.email} onChange={(e) => patch("email", e.target.value)} />
          </AdminSettingsField>
          <AdminSettingsField label="Địa chỉ">
            <input className={inputClass} value={form.address} onChange={(e) => patch("address", e.target.value)} />
          </AdminSettingsField>
          <AdminSettingsField label="Giờ mở cửa (T2-T7)">
            <input
              className={inputClass}
              value={form.hoursWeekday}
              onChange={(e) => patch("hoursWeekday", e.target.value)}
            />
          </AdminSettingsField>
          <AdminSettingsField label="Giờ cuối tuần">
            <input
              className={inputClass}
              value={form.hoursWeekend}
              onChange={(e) => patch("hoursWeekend", e.target.value)}
            />
          </AdminSettingsField>
          <AdminSettingsField label="Facebook">
            <input className={inputClass} value={form.facebook} onChange={(e) => patch("facebook", e.target.value)} />
          </AdminSettingsField>
          <AdminSettingsField label="Instagram">
            <input
              className={inputClass}
              value={form.instagram}
              onChange={(e) => patch("instagram", e.target.value)}
            />
          </AdminSettingsField>
          <AdminSettingsField label="Zalo OA">
            <input className={inputClass} value={form.zalo} onChange={(e) => patch("zalo", e.target.value)} />
          </AdminSettingsField>
          <AdminSettingsField label="Liên kết bản đồ Google">
            <input className={inputClass} value={form.mapSrc} onChange={(e) => patch("mapSrc", e.target.value)} />
          </AdminSettingsField>
        </div>
      </section>

      <section className="rounded-2xl bg-spa-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-spa-dark">Gallery không gian</h3>
          {form.gallery.length === 0 ? (
            <button
              type="button"
              onClick={() =>
                patch("gallery", [{ src: "", alt: "", caption: "", note: "" } satisfies GalleryItem])
              }
              className="text-sm text-spa-primary hover:underline"
            >
              Thêm ảnh đầu tiên
            </button>
          ) : null}
          {form.gallery.length > 0 && form.gallery.length < 8 ? (
            <button
              type="button"
              onClick={() =>
                patch("gallery", [
                  ...form.gallery,
                  { src: "", alt: "", caption: "Không gian mới", note: "" } satisfies GalleryItem,
                ])
              }
              className="text-sm text-spa-primary hover:underline"
            >
              Thêm ảnh
            </button>
          ) : null}
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          {form.gallery.map((item, index) => (
            <div key={index} className="rounded-xl border border-black/5 p-4">
              <ImageUpload
                label={`Ảnh ${index + 1}`}
                value={item.src}
                folder="spa-home"
                onChange={(url) => {
                  const next = [...form.gallery];
                  next[index] = { ...item, src: url };
                  patch("gallery", next);
                }}
              />
              <div className="mt-3 grid gap-3">
                <AdminSettingsField label="Tiêu đề">
                  <input
                    className={inputClass}
                    value={item.caption}
                    onChange={(e) => {
                      const next = [...form.gallery];
                      next[index] = { ...item, caption: e.target.value, alt: e.target.value };
                      patch("gallery", next);
                    }}
                  />
                </AdminSettingsField>
                <AdminSettingsField label="Mô tả ngắn">
                  <input
                    className={inputClass}
                    value={item.note}
                    onChange={(e) => {
                      const next = [...form.gallery];
                      next[index] = { ...item, note: e.target.value };
                      patch("gallery", next);
                    }}
                  />
                </AdminSettingsField>
              </div>
              <button
                type="button"
                className="mt-3 text-sm text-rose-700 hover:underline"
                onClick={() => patch("gallery", form.gallery.filter((_, i) => i !== index))}
              >
                Xóa ảnh này
              </button>
            </div>
          ))}
        </div>
      </section>
    </AdminHomeSettingsShell>
  );
}