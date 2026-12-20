import { useRef, useState, type ChangeEvent } from "react";
import { uploadImage } from "../services/uploadService";
import { getErrorMessage } from "../utils/getErrorMessage";

type ImageUploadProps = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder?: string;
  helperText?: string;
  /** Chiều cao khung xem trước (Tailwind class, vd. h-52) */
  previewHeightClass?: string;
  /** cover = lấp đầy khung; contain = hiện trọn ảnh */
  previewFit?: "cover" | "contain";
  /** profile = avatar tròn 96px, nút gọn (dùng ở hồ sơ) */
  variant?: "default" | "profile";
  hideLabel?: boolean;
};

export default function ImageUpload({
  label,
  value,
  onChange,
  folder = "spa-management",
  helperText = "JPG, PNG, WEBP · tối đa 5MB",
  previewHeightClass = "h-40",
  previewFit = "cover",
  variant = "default",
  hideLabel = false,
}: ImageUploadProps) {
  const fitClass = previewFit === "contain" ? "object-contain" : "object-cover";
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Chỉ chấp nhận tệp ảnh");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Ảnh phải nhỏ hơn hoặc bằng 5MB");
      return;
    }

    setUploading(true);
    setError("");
    try {
      const result = await uploadImage(file, folder);
      onChange(result.url);
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được ảnh lên"));
    } finally {
      setUploading(false);
    }
  }

  const isProfile = variant === "profile";
  const previewFrameClass = isProfile
    ? "size-24 shrink-0 overflow-hidden rounded-full border border-black/10 bg-spa-bg"
    : `mt-2 flex items-center justify-center overflow-hidden rounded-xl border border-black/10 bg-spa-bg ${previewHeightClass}`;

  const primaryUploadClass =
    "rounded-full bg-spa-primary px-3 py-1 text-xs font-medium text-white hover:bg-spa-dark disabled:opacity-50";

  if (isProfile) {
    return (
      <div className="text-sm">
        <div className={previewFrameClass}>
          {value ? (
            <img src={value} alt={label} className={`size-full ${fitClass}`} />
          ) : (
            <span className="flex size-full items-center justify-center px-2 text-center text-xs text-spa-muted">
              Chưa có ảnh
            </span>
          )}
        </div>
        <div className="mt-3 flex max-w-[17rem] flex-wrap items-center gap-x-2 gap-y-1.5">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className={primaryUploadClass}
          >
            {uploading ? "Đang tải..." : value ? "Đổi ảnh" : "Tải ảnh lên"}
          </button>
          {value ? (
            <button
              type="button"
              disabled={uploading}
              onClick={() => onChange("")}
              className="rounded-full border border-black/15 px-3 py-1 text-xs font-medium disabled:opacity-50"
            >
              Xóa
            </button>
          ) : null}
          <span className="text-xs text-spa-muted">{helperText}</span>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => void handleFileChange(event)}
          />
        </div>
        {error ? <p className="mt-1 text-xs text-rose-700">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="text-sm">
      {hideLabel ? null : <p className="text-spa-muted">{label}</p>}
      <div className={previewFrameClass}>
        {value ? (
          <img src={value} alt={label} className={`max-h-full w-full ${fitClass}`} />
        ) : (
          <span className="text-spa-muted">Chưa có ảnh</span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="rounded-full bg-spa-primary px-4 py-2 text-white hover:bg-spa-dark disabled:opacity-50"
        >
          {uploading ? "Đang tải..." : value ? "Đổi ảnh" : "Tải ảnh lên"}
        </button>
        {value ? (
          <button
            type="button"
            disabled={uploading}
            onClick={() => onChange("")}
            className="rounded-full border px-4 py-2 disabled:opacity-50"
          >
            Xóa
          </button>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => void handleFileChange(event)}
        />
      </div>

      <p className="mt-1 text-xs text-spa-muted">{helperText}</p>
      {error ? <p className="mt-1 text-xs text-rose-700">{error}</p> : null}
    </div>
  );
}
