import ImageUpload from "../../components/ImageUpload";
import AdminHomeSettingsShell, {
  AdminSettingsField,
  homeSettingsInputClass,
} from "../../components/admin/AdminHomeSettingsShell";
import { useHomeSettingsForm } from "../../hooks/useHomeSettingsForm";
import type { GalleryItem } from "../../types/home";

export default function AdminHomeAboutSettings() {
  const { form, patch, saving, message, error, handleSubmit, applyLayoutTemplate } =
    useHomeSettingsForm();
  const inputClass = homeSettingsInputClass;

  return (
    <AdminHomeSettingsShell
      eyebrow="Cài đặt trang chủ"
      title="Về chúng tôi"
      description='Nội dung hiển thị dưới danh sách dịch vụ. Khách bấm "Giới thiệu" trên header sẽ cuộn tới phần này.'
      saving={saving}
      message={message}
      error={error}
      onSubmit={(event) => void handleSubmit(event)}
      footerExtra={
        <button type="button" onClick={applyLayoutTemplate} className="rounded-full border px-5 py-2.5">
          Tạo khung bố cục (trống)
        </button>
      }
    >
      <section className="rounded-2xl bg-spa-white p-6 shadow-sm">
        <div className="grid gap-4">
          <AdminSettingsField label="Tiêu đề">
            <input
              className={inputClass}
              value={form.aboutTitle}
              onChange={(e) => patch("aboutTitle", e.target.value)}
            />
          </AdminSettingsField>
          <AdminSettingsField label="Mô tả">
            <textarea
              rows={3}
              className={inputClass}
              value={form.aboutDescription}
              onChange={(e) => patch("aboutDescription", e.target.value)}
            />
          </AdminSettingsField>
        </div>
        {form.aboutPoints.length === 0 ? (
          <button
            type="button"
            onClick={() =>
              patch("aboutPoints", [
                { title: "", text: "" },
                { title: "", text: "" },
                { title: "", text: "" },
              ])
            }
            className="mt-4 text-sm text-spa-primary hover:underline"
          >
            Thêm 3 ô thế mạnh
          </button>
        ) : null}
        <div className="mt-6 space-y-4">
          {form.aboutPoints.map((point, index) => (
            <div key={index} className="grid gap-3 rounded-xl border border-black/5 p-4 md:grid-cols-2">
              <AdminSettingsField label={`Thế mạnh ${index + 1} - tiêu đề`}>
                <input
                  className={inputClass}
                  value={point.title}
                  onChange={(e) => {
                    const next = [...form.aboutPoints];
                    next[index] = { ...point, title: e.target.value };
                    patch("aboutPoints", next);
                  }}
                />
              </AdminSettingsField>
              <AdminSettingsField label="Nội dung">
                <input
                  className={inputClass}
                  value={point.text}
                  onChange={(e) => {
                    const next = [...form.aboutPoints];
                    next[index] = { ...point, text: e.target.value };
                    patch("aboutPoints", next);
                  }}
                />
              </AdminSettingsField>
            </div>
          ))}
        </div>
        {form.aboutStats.length === 0 ? (
          <button
            type="button"
            onClick={() =>
              patch("aboutStats", [
                { value: "", label: "" },
                { value: "", label: "" },
                { value: "", label: "" },
                { value: "", label: "" },
              ])
            }
            className="mt-4 text-sm text-spa-primary hover:underline"
          >
            Thêm 4 chỉ số
          </button>
        ) : null}
        <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {form.aboutStats.map((stat, index) => (
            <div key={index} className="rounded-xl border border-black/5 p-4">
              <AdminSettingsField label={`Số ${index + 1}`}>
                <input
                  className={inputClass}
                  value={stat.value}
                  onChange={(e) => {
                    const next = [...form.aboutStats];
                    next[index] = { ...stat, value: e.target.value };
                    patch("aboutStats", next);
                  }}
                />
              </AdminSettingsField>
              <AdminSettingsField label="Nhãn">
                <input
                  className={inputClass}
                  value={stat.label}
                  onChange={(e) => {
                    const next = [...form.aboutStats];
                    next[index] = { ...stat, label: e.target.value };
                    patch("aboutStats", next);
                  }}
                />
              </AdminSettingsField>
            </div>
          ))}
        </div>
        <div className="mt-8 flex items-center justify-between gap-3">
          <h4 className="font-medium text-spa-dark">Ảnh giới thiệu</h4>
          {form.aboutGallery.length === 0 ? (
            <button
              type="button"
              onClick={() =>
                patch("aboutGallery", [{ src: "", alt: "", caption: "", note: "" } satisfies GalleryItem])
              }
              className="text-sm text-spa-primary hover:underline"
            >
              Thêm ảnh đầu tiên
            </button>
          ) : null}
          {form.aboutGallery.length > 0 && form.aboutGallery.length < 6 ? (
            <button
              type="button"
              onClick={() =>
                patch("aboutGallery", [
                  ...form.aboutGallery,
                  { src: "", alt: "", caption: "", note: "" } satisfies GalleryItem,
                ])
              }
              className="text-sm text-spa-primary hover:underline"
            >
              Thêm ảnh
            </button>
          ) : null}
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          {form.aboutGallery.map((item, index) => (
            <div key={index} className="rounded-xl border border-black/5 p-4">
              <ImageUpload
                label={`Ảnh ${index + 1}`}
                value={item.src}
                folder="spa-home/about"
                onChange={(url) => {
                  const next = [...form.aboutGallery];
                  next[index] = { ...item, src: url };
                  patch("aboutGallery", next);
                }}
              />
              <div className="mt-3 grid gap-3">
                <AdminSettingsField label="Tiêu đề ảnh">
                  <input
                    className={inputClass}
                    value={item.caption}
                    onChange={(e) => {
                      const next = [...form.aboutGallery];
                      next[index] = { ...item, caption: e.target.value, alt: e.target.value };
                      patch("aboutGallery", next);
                    }}
                  />
                </AdminSettingsField>
                <AdminSettingsField label="Mô tả ngắn">
                  <input
                    className={inputClass}
                    value={item.note}
                    onChange={(e) => {
                      const next = [...form.aboutGallery];
                      next[index] = { ...item, note: e.target.value };
                      patch("aboutGallery", next);
                    }}
                  />
                </AdminSettingsField>
              </div>
              <button
                type="button"
                className="mt-3 text-sm text-rose-700 hover:underline"
                onClick={() => patch("aboutGallery", form.aboutGallery.filter((_, i) => i !== index))}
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